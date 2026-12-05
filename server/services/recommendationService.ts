import type { CustomerRequirements } from './intentRouter.ts';
import type { RetrievedChunk } from './vectorStore.ts';
import { cleanSnippet } from './textChunking.ts';

export interface CandidateScore {
  vehicleModel: string;
  score: number;
  matchedReasons: string[];
  tradeOffs: string[];
  sources: Array<{ filename: string; pageNumber: number; sectionTitle: string }>;
}

export interface RecommendationOutput {
  recommendedModel: string | null;
  candidates: CandidateScore[];
  missingRequirements: string[];
  markdown: string;
}

function findEvidenceLine(fullText: string, keywordRegex: RegExp): string | null {
  const lines = fullText
    .split(/\n|(?<!\d)\.(?!\d)/)
    .map((l) => l.replace(/^[+\-•*]+\s+/, '').trim())
    .filter(
      (l) =>
        l.length >= 24 &&
        /^[A-Z0-9]/.test(l) &&
        !/^\d+\.\s+[A-Z]/.test(l) &&
        !/^(?:Exterior|Interior|Comfort|Safety|Technology|Engine)\b[^.:]*&[^.:]*$/i.test(l)
    );
  const hit = lines.find((l) => keywordRegex.test(l));
  if (!hit) return null;
  return cleanSnippet(hit.replace(/\.+$/, ''), 210);
}

export function evaluateVehicleRecommendation(params: {
  requirements: CustomerRequirements;
  chunksByModel: Map<string, RetrievedChunk[]>;
}): RecommendationOutput {
  const candidates: CandidateScore[] = [];

  const missingRequirements: string[] = [];
  if (!params.requirements.budget) missingRequirements.push('target budget');
  if (!params.requirements.familySize) missingRequirements.push('passenger / family size');
  if (!params.requirements.usage) missingRequirements.push('primary driving usage (city vs highway)');

  for (const [model, chunks] of params.chunksByModel.entries()) {
    if (chunks.length === 0) continue;

    const fullText = chunks.map((c) => c.content).join('\n');
    const matchedReasons: string[] = [];
    const tradeOffs: string[] = [];
    let score = 0;

    // Evaluate against explicit brochure evidence
    if (params.requirements.familySize && params.requirements.familySize >= 6) {
      if (/\b(6-seater|7-seater|3rd\s*row|three\s*row|captain\s*seats)\b/i.test(fullText)) {
        score += 30;
        matchedReasons.push('Brochure confirms 6-seater / 7-seater three-row configuration suitable for larger families.');
      } else if (/\b5-seater\b/i.test(fullText)) {
        tradeOffs.push('Brochure lists a 5-seater layout rather than 6/7-seat capacity.');
      }
    }

    if (params.requirements.priorities.includes('Safety') || params.requirements.familySize) {
      const safetyLine = findEvidenceLine(fullText, /\b(airbag|adas|esc|abs|isofix|ncap|tpms)\b/i);
      if (safetyLine) {
        score += 20;
        matchedReasons.push(`Safety evidence in brochure: ${safetyLine}.`);
      } else {
        tradeOffs.push('Limited detailed safety specifications extracted in retrieved excerpts.');
      }
    }

    if (params.requirements.priorities.includes('Comfort & Space') || params.requirements.familySize) {
      const comfortLine = findEvidenceLine(fullText, /\b(ventilated|sunroof|rear\s*ac|boot\s*space|wheelbase|legroom|armrest)\b/i);
      if (comfortLine) {
        score += 18;
        matchedReasons.push(`Comfort & cabin space: ${comfortLine}.`);
      }
    }

    if (params.requirements.priorities.includes('Technology')) {
      const techLine = findEvidenceLine(fullText, /\b(bluelink|touchscreen|infotainment|bose|digital\s*cluster|wireless)\b/i);
      if (techLine) {
        score += 15;
        matchedReasons.push(`Technology suite: ${techLine}.`);
      }
    }

    if (params.requirements.priorities.includes('Fuel Efficiency') || params.requirements.usage?.includes('City')) {
      const effLine = findEvidenceLine(fullText, /\b(cng|mileage|kmpl|ivt|kappa|petrol|compact|turning)\b/i);
      if (effLine) {
        score += 15;
        matchedReasons.push(`Efficiency & urban usability: ${effLine}.`);
      }
    }

    if (params.requirements.priorities.includes('Performance') || params.requirements.usage?.includes('Highway')) {
      const perfLine = findEvidenceLine(fullText, /\b(turbo|gdi|crdi|dct|torque|bhp|ps)\b/i);
      if (perfLine) {
        score += 15;
        matchedReasons.push(`Performance capability: ${perfLine}.`);
      }
    }

    if (params.requirements.priorities.includes('Luggage & Practicality')) {
      const bootLine = findEvidenceLine(fullText, /\b(boot|luggage|litres|60:40|split)\b/i);
      if (bootLine) {
        score += 15;
        matchedReasons.push(`Luggage practicality: ${bootLine}.`);
      }
    }

    // Base retrieval relevance score
    const avgRelevance = chunks.reduce((acc, c) => acc + c.score, 0) / chunks.length;
    score += Math.round(avgRelevance * 20);

    if (matchedReasons.length === 0) {
      matchedReasons.push(`Retrieved ${chunks.length} relevant brochure excerpt(s) for ${model}.`);
    }

    if (!/\bprice|ex-showroom|₹|lakh\b/i.test(fullText) && params.requirements.budget) {
      tradeOffs.push('Pricing is not specified in the uploaded brochure, so exact budget fit cannot be verified from PDF text alone.');
    }

    const seenSources = new Set<string>();
    const sources: CandidateScore['sources'] = [];
    for (const c of chunks) {
      const key = `${c.sourceFilename}:${c.pageNumber}`;
      if (!seenSources.has(key)) {
        seenSources.add(key);
        sources.push({
          filename: c.sourceFilename,
          pageNumber: c.pageNumber,
          sectionTitle: c.sectionTitle,
        });
      }
    }

    candidates.push({
      vehicleModel: model,
      score,
      matchedReasons,
      tradeOffs,
      sources,
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  if (candidates.length === 0) {
    return {
      recommendedModel: null,
      candidates: [],
      missingRequirements,
      markdown:
        'The uploaded brochures do not provide sufficient information to answer this accurately. Please upload the relevant Hyundai vehicle brochures in the Documents section first.',
    };
  }

  const top = candidates[0];
  const lines: string[] = [
    '## Recommendation',
    '',
    `Recommended vehicle: **${top.vehicleModel}**`,
    '',
    '### Why it matches your requirements',
    ...top.matchedReasons.map((r) => `- ${r}`),
  ];

  if (top.tradeOffs.length > 0 || candidates.length > 1) {
    lines.push('', '### Important trade-offs & limitations');
    for (const t of top.tradeOffs) {
      lines.push(`- ${t}`);
    }
    if (candidates.length > 1) {
      const runnerUp = candidates[1];
      lines.push(
        `- Alternative considered: **${runnerUp.vehicleModel}** — ${runnerUp.matchedReasons[0] || 'Also present in uploaded brochures.'}`
      );
    }
  }

  if (missingRequirements.length > 0) {
    lines.push(
      '',
      '### Follow-up questions to refine this recommendation',
      `To tailor this recommendation further based on your uploaded brochures, could you share your **${missingRequirements.join(', ')}**?`
    );
  }

  lines.push('', '### Sources');
  for (const s of top.sources) {
    lines.push(`- **${s.filename}** — Page ${s.pageNumber} · ${s.sectionTitle}`);
  }

  return {
    recommendedModel: top.vehicleModel,
    candidates,
    missingRequirements,
    markdown: lines.join('\n'),
  };
}
