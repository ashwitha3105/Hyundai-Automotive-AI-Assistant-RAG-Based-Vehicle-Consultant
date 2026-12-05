import { getDb } from '../db.ts';
import {
  buildVariantComparison,
  buildVehicleComparison,
  type ComparisonSpecRow,
} from './comparisonService.ts';
import { routeAutomotiveIntent, type AutomotiveIntent } from './intentRouter.ts';
import { generateWithConfiguredLlm } from './llmService.ts';
import {
  evaluateVehicleRecommendation,
  type CandidateScore,
} from './recommendationService.ts';
import { querySimilarChunks, type RetrievedChunk } from './vectorStore.ts';
import { cleanSnippet } from './textChunking.ts';

export interface SourceCitation {
  documentId: number;
  filename: string;
  vehicleModel: string;
  pageNumber: number;
  sectionTitle: string;
  excerpt: string;
  score: number;
}

export interface RagResponse {
  answer: string;
  intent: AutomotiveIntent;
  providerUsed: string;
  isRetrievalOnly: boolean;
  notice?: string;
  sources: SourceCitation[];
  comparisonData?: {
    vehicleA: string;
    vehicleB: string;
    rows: ComparisonSpecRow[];
  };
  recommendationData?: {
    recommendedModel: string | null;
    candidates: CandidateScore[];
    missingRequirements: string[];
  };
}

function toSourceCitations(chunks: RetrievedChunk[]): SourceCitation[] {
  const seen = new Set<string>();
  const citations: SourceCitation[] = [];
  for (const c of chunks) {
    const key = `${c.documentId}:${c.pageNumber}`;
    if (seen.has(key)) continue;
    seen.add(key);
    citations.push({
      documentId: c.documentId,
      filename: c.sourceFilename,
      vehicleModel: c.vehicleModel,
      pageNumber: c.pageNumber,
      sectionTitle: c.sectionTitle,
      excerpt: c.content.slice(0, 320),
      score: c.score,
    });
  }
  return citations;
}

function categorizeFeatureLines(chunks: RetrievedChunk[]): Record<string, string[]> {
  const categories: Record<string, string[]> = {
    Exterior: [],
    Interior: [],
    Comfort: [],
    Safety: [],
    Technology: [],
    'Engine and Performance': [],
  };

  const matchers: Array<{ cat: string; regex: RegExp }> = [
    { cat: 'Safety', regex: /\b(safety|airbag|adas|abs|ebd|esc|vsm|isofix|tpms|hill-start|disc\s*brake|surround\s*view|blind-spot|collision|ncap)\b/i },
    { cat: 'Technology', regex: /\b(technology|infotainment|touchscreen|bluelink|bose|sound\s*system|digital\s*instrument|wireless\s*smartphone|digital\s*key|carplay|android\s*auto)\b/i },
    { cat: 'Engine and Performance', regex: /\b(engine|turbo|gdi|crdi|kappa|mpfi|ps\b|bhp|nm\b|torque|transmission|dct|ivt|amt|manual|automatic|traction\s*mode)\b/i },
    { cat: 'Comfort', regex: /\b(comfort|ventilated|sunroof|panoramic|climate|dual-zone|ac\s*vent|armrest|cruise|sunshade|power\s*driver|memory)\b/i },
    { cat: 'Interior', regex: /\b(interior|upholstery|leatherette|dashboard|6-seater|7-seater|5-seater|captain\s*seat|bench\s*seat|boot\s*space)\b/i },
    { cat: 'Exterior', regex: /\b(exterior|headlamp|drl|tail\s*lamp|alloy\s*wheel|r\d{2}\s*alloy|grille|roof\s*rail|skid\s*plate|spoiler|ground\s*clearance|dimensions)\b/i },
  ];

  for (const chunk of chunks) {
    const lines = chunk.content
      .split(/\n|(?<!\d)(?<=[.;])\s+/)
      .map((l) => l.replace(/^[+\-•*]+\s+/, '').trim())
      .filter(
        (l) =>
          l.length >= 28 &&
          /\s/.test(l) &&
          /^[A-Z0-9]/.test(l) &&
          !/^\d+\.\s+[A-Z]/.test(l) &&
          !/^(?:Exterior|Interior|Comfort|Safety|Technology|Engine)\b[^.:]*&[^.:]*$/i.test(l)
      );

    for (const line of lines) {
      for (const { cat, regex } of matchers) {
        if (regex.test(line)) {
          const formatted = `${cleanSnippet(line, 230)} *(Page ${chunk.pageNumber})*`;
          if (!categories[cat].includes(formatted) && categories[cat].length < 8) {
            categories[cat].push(formatted);
          }
          break;
        }
      }
    }
  }

  return categories;
}

function buildFeatureSynthesis(modelLabel: string, chunks: RetrievedChunk[], intent: AutomotiveIntent): string {
  const cats = categorizeFeatureLines(chunks);
  const lines: string[] = [`## ${modelLabel} – Features`, ''];

  const focusMap: Partial<Record<AutomotiveIntent, string[]>> = {
    safety_query: ['Safety'],
    comfort_query: ['Comfort', 'Interior'],
    technology_query: ['Technology'],
    performance_query: ['Engine and Performance'],
  };

  const targetCategories = focusMap[intent] || Object.keys(cats);
  let totalMatched = 0;

  for (const cat of targetCategories) {
    const items = cats[cat] || [];
    if (items.length > 0) {
      totalMatched += items.length;
      lines.push(`### ${cat}`);
      for (const item of items) {
        lines.push(`- ${item}`);
      }
      lines.push('');
    }
  }

  if (totalMatched === 0) {
    lines.push('### Retrieved Brochure Details');
    for (const chunk of chunks.slice(0, 5)) {
      lines.push(`- **${chunk.sectionTitle} (Page ${chunk.pageNumber}):** ${chunk.content.slice(0, 260)}`);
    }
    lines.push('');
  }

  lines.push('### Sources');
  const seen = new Set<string>();
  for (const c of chunks) {
    const key = `${c.sourceFilename}:${c.pageNumber}`;
    if (!seen.has(key)) {
      seen.add(key);
      lines.push(`- **${c.sourceFilename}** — Page ${c.pageNumber} · ${c.sectionTitle}`);
    }
  }

  return lines.join('\n');
}

function getIndexedModelsForUser(userId: number): string[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT DISTINCT vehicle_model FROM documents WHERE user_id = ? AND processing_status = 'Indexed'"
    )
    .all(userId) as Array<{ vehicle_model: string }>;
  return rows.map((r) => r.vehicle_model);
}

export async function runRagPipeline(params: {
  userId: number;
  query: string;
  vehicleFilter?: string;
}): Promise<RagResponse> {
  const routed = routeAutomotiveIntent(params.query);
  const indexedModels = getIndexedModelsForUser(params.userId);

  if (routed.intent === 'unsupported_or_unrelated') {
    return {
      answer:
        'I am the Hyundai Automotive AI Assistant. I can only answer questions about Hyundai vehicles, features, specifications, variant comparisons, and buyer recommendations based on your uploaded Hyundai brochures.',
      intent: routed.intent,
      providerUsed: 'intent_router',
      isRetrievalOnly: true,
      sources: [],
    };
  }

  if (indexedModels.length === 0) {
    return {
      answer:
        'The uploaded brochures do not provide sufficient information to answer this accurately. No indexed Hyundai PDF brochures were found in your workspace—please upload Hyundai PDF brochures or load the sample brochures on the Brochures page.',
      intent: routed.intent,
      providerUsed: 'retrieval_only',
      isRetrievalOnly: true,
      sources: [],
    };
  }

  // CASE 2: Vehicle comparison
  if (routed.intent === 'vehicle_comparison') {
    const modelsToCompare =
      routed.models.length >= 2
        ? routed.models.slice(0, 2)
        : indexedModels.slice(0, 2);

    if (modelsToCompare.length < 2) {
      return {
        answer:
          'To compare two Hyundai vehicles, please specify both models and ensure brochures for both vehicles are uploaded and indexed.',
        intent: routed.intent,
        providerUsed: 'retrieval_only',
        isRetrievalOnly: true,
        sources: [],
      };
    }

    const [modelA, modelB] = modelsToCompare;
    const chunksA = querySimilarChunks({
      userId: params.userId,
      query: `${modelA} engine transmission dimensions safety comfort technology seating performance`,
      vehicleModels: [modelA],
      topK: 8,
      minScore: 0.06,
    });
    const chunksB = querySimilarChunks({
      userId: params.userId,
      query: `${modelB} engine transmission dimensions safety comfort technology seating performance`,
      vehicleModels: [modelB],
      topK: 8,
      minScore: 0.06,
    });

    const combinedChunks = [...chunksA, ...chunksB];
    if (combinedChunks.length === 0) {
      return {
        answer: 'The uploaded brochures do not provide sufficient information to answer this accurately.',
        intent: routed.intent,
        providerUsed: 'retrieval_only',
        isRetrievalOnly: true,
        sources: [],
      };
    }

    const comparison = buildVehicleComparison({
      vehicleA: modelA,
      vehicleB: modelB,
      chunksA,
      chunksB,
    });

    const llmRes = await generateWithConfiguredLlm({
      query: params.query,
      chunks: combinedChunks,
      extraInstruction: `Compare ${modelA} and ${modelB} using a markdown comparison table covering Engine, Transmission, Dimensions, Safety, Comfort, Technology, Seating, and Performance. Mark missing items as "Not specified in uploaded brochures".`,
    });

    return {
      answer: llmRes.content || comparison.markdown,
      intent: routed.intent,
      providerUsed: llmRes.provider,
      isRetrievalOnly: !llmRes.usedExternalLlm,
      notice: llmRes.error,
      sources: toSourceCitations(combinedChunks),
      comparisonData: {
        vehicleA: comparison.vehicleA,
        vehicleB: comparison.vehicleB,
        rows: comparison.rows,
      },
    };
  }

  // CASE 3: Variant comparison
  if (routed.intent === 'variant_comparison') {
    const targetModels =
      routed.models.length > 0
        ? routed.models
        : params.vehicleFilter && params.vehicleFilter !== 'All'
          ? [params.vehicleFilter]
          : undefined;

    const chunks = querySimilarChunks({
      userId: params.userId,
      query: `${params.query} variants trims executive prestige platinum signature sx asta sportz`,
      vehicleModels: targetModels,
      topK: 10,
      minScore: 0.06,
    });

    if (chunks.length === 0) {
      return {
        answer: 'The uploaded brochures do not provide sufficient information to answer this accurately.',
        intent: routed.intent,
        providerUsed: 'retrieval_only',
        isRetrievalOnly: true,
        sources: [],
      };
    }

    const targetLabel = targetModels?.[0] || chunks[0].vehicleModel;
    const variantMarkdown = buildVariantComparison({
      vehicleModel: targetLabel,
      chunks,
    });

    const llmRes = await generateWithConfiguredLlm({
      query: params.query,
      chunks,
      extraInstruction:
        'Identify the specific variants/trims explicitly mentioned in the retrieved brochure excerpts and compare their features in a table without assuming unmentioned variant availability.',
    });

    return {
      answer: llmRes.content || variantMarkdown,
      intent: routed.intent,
      providerUsed: llmRes.provider,
      isRetrievalOnly: !llmRes.usedExternalLlm,
      notice: llmRes.error,
      sources: toSourceCitations(chunks),
    };
  }

  // CASE 4 & 5: Recommendation
  if (routed.intent === 'recommendation') {
    const candidateModels = routed.models.length > 0 ? routed.models : indexedModels;
    const chunksByModel = new Map<string, RetrievedChunk[]>();
    const allChunks: RetrievedChunk[] = [];

    for (const model of candidateModels) {
      const modelChunks = querySimilarChunks({
        userId: params.userId,
        query: `${params.query} ${model} seating safety comfort boot engine mileage`,
        vehicleModels: [model],
        topK: 6,
        minScore: 0.06,
      });
      if (modelChunks.length > 0) {
        chunksByModel.set(model, modelChunks);
        allChunks.push(...modelChunks);
      }
    }

    if (allChunks.length === 0) {
      return {
        answer: 'The uploaded brochures do not provide sufficient information to answer this accurately.',
        intent: routed.intent,
        providerUsed: 'retrieval_only',
        isRetrievalOnly: true,
        sources: [],
      };
    }

    const rec = evaluateVehicleRecommendation({
      requirements: routed.requirements,
      chunksByModel,
    });

    const llmRes = await generateWithConfiguredLlm({
      query: params.query,
      chunks: allChunks.slice(0, 10),
      extraInstruction: `Provide an evidence-based vehicle recommendation using only the brochure excerpts. Include "## Recommendation", "### Why it matches your requirements", "### Important trade-offs", and ask concise follow-up questions if budget, family size, or driving usage was not provided.`,
    });

    return {
      answer: llmRes.content || rec.markdown,
      intent: routed.intent,
      providerUsed: llmRes.provider,
      isRetrievalOnly: !llmRes.usedExternalLlm,
      notice: llmRes.error,
      sources: toSourceCitations(allChunks),
      recommendationData: {
        recommendedModel: rec.recommendedModel,
        candidates: rec.candidates,
        missingRequirements: rec.missingRequirements,
      },
    };
  }

  // CASE 1 & Feature/Spec/Safety/Comfort/Technology/Performance Queries
  const filterModels =
    routed.models.length > 0
      ? routed.models
      : params.vehicleFilter && params.vehicleFilter !== 'All'
        ? [params.vehicleFilter]
        : undefined;

  const chunks = querySimilarChunks({
    userId: params.userId,
    query: `${params.query} exterior interior comfort safety technology engine performance`,
    vehicleModels: filterModels,
    topK: filterModels ? 12 : 8,
    minScore: filterModels ? 0.06 : undefined,
  });

  if (chunks.length === 0) {
    return {
      answer: 'The uploaded brochures do not provide sufficient information to answer this accurately.',
      intent: routed.intent,
      providerUsed: 'retrieval_only',
      isRetrievalOnly: true,
      sources: [],
    };
  }

  const modelLabel = filterModels?.[0] || chunks[0].vehicleModel;
  const fallbackMarkdown = buildFeatureSynthesis(modelLabel, chunks, routed.intent);

  const llmRes = await generateWithConfiguredLlm({
    query: params.query,
    chunks,
    extraInstruction:
      'Organize brochure-supported facts into clear sections (Exterior, Interior, Comfort, Safety, Technology, Engine and Performance) and cite brochure name and page numbers.',
  });

  return {
    answer: llmRes.content || fallbackMarkdown,
    intent: routed.intent,
    providerUsed: llmRes.provider,
    isRetrievalOnly: !llmRes.usedExternalLlm,
    notice: llmRes.error,
    sources: toSourceCitations(chunks),
  };
}
