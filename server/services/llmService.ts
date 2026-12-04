import { GoogleGenAI } from '@google/genai';
import { config } from '../config.ts';
import type { RetrievedChunk } from './vectorStore.ts';

export interface LlmGenerationResult {
  usedExternalLlm: boolean;
  provider: string;
  content: string | null;
  error?: string;
}

const SYSTEM_PROMPT = `You are the Hyundai Automotive AI Assistant for Cyepro Solutions.
You MUST follow strict evidence-grounding rules:
1. Answer ONLY using facts explicitly stated in the provided Hyundai brochure excerpts.
2. NEVER fabricate or guess engine displacement, horsepower, torque, mileage, safety ratings, airbag counts, dimensions, prices, variant names, features, or warranty terms.
3. For any specification or comparison field not present in the excerpts, write: "Not specified in uploaded brochures".
4. Always include a "### Sources" section listing the brochure filename and page numbers used.
5. Keep formatting clean, crisp, and structured with Markdown headings, bullet points, or comparison tables.`;

function buildContextPrompt(query: string, chunks: RetrievedChunk[], extraInstruction?: string): string {
  const excerpts = chunks
    .map(
      (c, i) =>
        `[Excerpt ${i + 1}] Document: ${c.sourceFilename} | Model: ${c.vehicleModel} | Page: ${c.pageNumber} | Section: ${c.sectionTitle}\n${c.content}`
    )
    .join('\n\n---\n\n');

  return `${extraInstruction ? `Task instructions:\n${extraInstruction}\n\n` : ''}User question: ${query}\n\nRetrieved Hyundai Brochure Excerpts:\n${excerpts}`;
}

export async function generateWithConfiguredLlm(params: {
  query: string;
  chunks: RetrievedChunk[];
  extraInstruction?: string;
}): Promise<LlmGenerationResult> {
  if (params.chunks.length === 0) {
    return { usedExternalLlm: false, provider: 'retrieval_only', content: null };
  }

  const prompt = buildContextPrompt(params.query, params.chunks, params.extraInstruction);
  const preferred = config.llmProvider;

  // 1. Ollama provider
  if (preferred === 'ollama') {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(`${config.ollamaBaseUrl.replace(/\/$/, '')}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: config.ollamaModel,
          stream: false,
          options: { temperature: 0.1 },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
        }),
      });
      clearTimeout(timeout);
      if (response.ok) {
        const data = (await response.json()) as { message?: { content?: string } };
        if (data.message?.content?.trim()) {
          return {
            usedExternalLlm: true,
            provider: `ollama:${config.ollamaModel}`,
            content: data.message.content.trim(),
          };
        }
      }
      return {
        usedExternalLlm: false,
        provider: 'retrieval_only',
        content: null,
        error: `Ollama service at ${config.ollamaBaseUrl} returned status ${response.status}. Falling back to retrieval-grounded synthesis.`,
      };
    } catch {
      return {
        usedExternalLlm: false,
        provider: 'retrieval_only',
        content: null,
        error: `Ollama service at ${config.ollamaBaseUrl} is unavailable. Returning clearly labeled retrieval-grounded synthesis.`,
      };
    }
  }

  // 2. OpenAI-compatible provider
  if (preferred === 'openai' && config.openaiApiKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(`${config.openaiBaseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.openaiApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: config.openaiModel,
          temperature: 0.1,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
        }),
      });
      clearTimeout(timeout);
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            usedExternalLlm: true,
            provider: `openai:${config.openaiModel}`,
            content: text,
          };
        }
      }
      return {
        usedExternalLlm: false,
        provider: 'retrieval_only',
        content: null,
        error: `OpenAI-compatible API returned status ${response.status}. Using retrieval-grounded synthesis.`,
      };
    } catch {
      return {
        usedExternalLlm: false,
        provider: 'retrieval_only',
        content: null,
        error: 'OpenAI-compatible endpoint unreachable. Using retrieval-grounded synthesis.',
      };
    }
  }

  // 3. Gemini API provider (server-side only when explicitly enabled or key provided)
  if ((preferred === 'gemini' || preferred === 'auto') && config.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 0.1,
        },
      });
      if (response.text?.trim()) {
        return {
          usedExternalLlm: true,
          provider: 'gemini:gemini-2.5-flash',
          content: response.text.trim(),
        };
      }
    } catch (err) {
      return {
        usedExternalLlm: false,
        provider: 'retrieval_only',
        content: null,
        error: err instanceof Error ? err.message : 'Gemini synthesis failed; using retrieval-grounded synthesis.',
      };
    }
  }

  return {
    usedExternalLlm: false,
    provider: 'retrieval_only',
    content: null,
  };
}
