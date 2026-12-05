import type { RetrievedChunk } from './vectorStore.ts';
import { cleanSnippet } from './textChunking.ts';

export interface ComparisonSpecRow {
  category: string;
  vehicleAValue: string;
  vehicleBValue: string;
  differs: boolean;
}

export interface ComparisonResult {
  vehicleA: string;
  vehicleB: string;
  rows: ComparisonSpecRow[];
  markdown: string;
  sources: Array<{ filename: string; vehicleModel: string; pageNumber: number; sectionTitle: string }>;
}

const SPEC_EXTRACTORS: Array<{ category: string; keywords: RegExp }> = [
  {
    category: 'Engine',
    keywords: /\b(engine|turbo|gdi|crdi|mpfi|kappa|cc|litre|l\s+petrol|l\s+diesel|powertrain|cylinder)\b/i,
  },
  {
    category: 'Transmission',
    keywords: /\b(transmission|gearbox|dct|ivt|amt|manual|automatic|6-speed|7-speed|5-speed)\b/i,
  },
  {
    category: 'Performance',
    keywords: /\b(ps|bhp|kw|nm|torque|power|max\.?\s*power|max\.?\s*torque|mileage|kmpl|drive\s*mode)\b/i,
  },
  {
    category: 'Dimensions',
    keywords: /\b(length|width|height|wheelbase|ground\s*clearance|boot\s*space|mm|litres|fuel\s*tank)\b/i,
  },
  {
    category: 'Seating',
    keywords: /\b(seater|6-seater|7-seater|5-seater|captain\s*seat|bench|seating|row|fold)\b/i,
  },
  {
    category: 'Safety',
    keywords: /\b(airbag|adas|abs|ebd|esc|vsm|hill|isofix|tpms|camera|360|blind\s*spot|brake|ncap)\b/i,
  },
  {
    category: 'Comfort',
    keywords: /\b(ventilated|sunroof|panoramic|climate|dual\s*zone|ac\s*vent|wireless\s*charger|armrest|seat|lumbar|cruise)\b/i,
  },
  {
    category: 'Technology',
    keywords: /\b(infotainment|touchscreen|bluelink|bose|speaker|digital\s*cluster|carplay|android\s*auto|ota|alexa)\b/i,
  },
];

function extractSpecEvidence(chunks: RetrievedChunk[], pattern: RegExp): string {
  if (chunks.length === 0) return 'Not specified in uploaded brochures';

  const snippets: string[] = [];
  for (const chunk of chunks) {
    const lines = chunk.content
      .split(/\n|(?<!\d)(?<=[.;])\s+/)
      .map((l) => l.replace(/^[+\-•*]+\s+/, '').trim())
      .filter(
        (l) =>
          l.length >= 16 &&
          /^[A-Z0-9]/.test(l) &&
          !/^\d+\.\s+[A-Z]/.test(l) &&
          !/^(?:Exterior|Interior|Comfort|Safety|Technology|Engine)\b[^.:]*&[^.:]*$/i.test(l)
      );

    for (const line of lines) {
      if (pattern.test(line)) {
        const clean = cleanSnippet(line.replace(/\|/g, '/'), 210);
        if (!snippets.some((s) => s.toLowerCase() === clean.toLowerCase())) {
          snippets.push(clean);
        }
      }
      if (snippets.length >= 2) break;
    }
    if (snippets.length >= 2) break;
  }

  return snippets.length > 0 ? snippets.join('; ') : 'Not specified in uploaded brochures';
}

export function buildVehicleComparison(params: {
  vehicleA: string;
  vehicleB: string;
  chunksA: RetrievedChunk[];
  chunksB: RetrievedChunk[];
}): ComparisonResult {
  const rows: ComparisonSpecRow[] = SPEC_EXTRACTORS.map(({ category, keywords }) => {
    const valA = extractSpecEvidence(params.chunksA, keywords);
    const valB = extractSpecEvidence(params.chunksB, keywords);
    return {
      category,
      vehicleAValue: valA,
      vehicleBValue: valB,
      differs: valA.toLowerCase() !== valB.toLowerCase(),
    };
  });

  const tableLines = [
    `## ${params.vehicleA} vs ${params.vehicleB}`,
    '',
    `| Specification | ${params.vehicleA} | ${params.vehicleB} |`,
    '|---|---|---|',
    ...rows.map((r) => `| **${r.category}** | ${r.vehicleAValue} | ${r.vehicleBValue} |`),
  ];

  const allChunks = [...params.chunksA, ...params.chunksB];
  const uniqueSources: ComparisonResult['sources'] = [];
  const seen = new Set<string>();
  for (const c of allChunks) {
    const key = `${c.sourceFilename}:${c.pageNumber}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueSources.push({
        filename: c.sourceFilename,
        vehicleModel: c.vehicleModel,
        pageNumber: c.pageNumber,
        sectionTitle: c.sectionTitle,
      });
    }
  }

  if (params.chunksA.length === 0 || params.chunksB.length === 0) {
    const missingModels = [
      ...(params.chunksA.length === 0 ? [params.vehicleA] : []),
      ...(params.chunksB.length === 0 ? [params.vehicleB] : []),
    ];
    tableLines.push(
      '',
      `> Note: No indexed brochure excerpts were found for **${missingModels.join(' and ')}**. Unavailable values are marked as *"Not specified in uploaded brochures"*.`
    );
  }

  if (uniqueSources.length > 0) {
    tableLines.push('', '### Sources');
    for (const s of uniqueSources) {
      tableLines.push(`- **${s.filename}** (${s.vehicleModel}) — Page ${s.pageNumber} · ${s.sectionTitle}`);
    }
  }

  return {
    vehicleA: params.vehicleA,
    vehicleB: params.vehicleB,
    rows,
    markdown: tableLines.join('\n'),
    sources: uniqueSources,
  };
}

export function buildVariantComparison(params: {
  vehicleModel: string;
  chunks: RetrievedChunk[];
}): string {
  if (params.chunks.length === 0) {
    return 'The uploaded brochures do not provide sufficient information to answer this accurately.';
  }

  const variantRegex = /\b(Executive|Prestige|Platinum|Signature|Knight|Adventure|SX\(O\)|SX|S\(O\)|EX|Era|Magna|Sportz|Asta\(O\)|Asta|N6|N8|N10)\b/g;
  const variantEvidence = new Map<string, string[]>();

  for (const chunk of params.chunks) {
    const lines = chunk.content.split(/\n|(?<=[.;])\s+/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      const matches = line.match(variantRegex);
      if (matches) {
        for (const variantName of Array.from(new Set(matches))) {
          const list = variantEvidence.get(variantName) || [];
          const entry = `${cleanSnippet(line, 190)} (Page ${chunk.pageNumber})`;
          if (!list.includes(entry) && list.length < 5) {
            list.push(entry);
            variantEvidence.set(variantName, list);
          }
        }
      }
    }
  }

  if (variantEvidence.size === 0) {
    return [
      `## ${params.vehicleModel} – Variant Comparison`,
      '',
      'The uploaded brochures do not provide an explicit variant-by-variant breakdown in the retrieved excerpts. Here are the relevant brochure details found:',
      '',
      ...params.chunks.slice(0, 4).map((c) => `- **Page ${c.pageNumber} (${c.sectionTitle}):** ${c.content.slice(0, 240)}`),
      '',
      '### Sources',
      ...Array.from(new Set(params.chunks.map((c) => `- **${c.sourceFilename}** — Page ${c.pageNumber}`))),
    ].join('\n');
  }

  const lines: string[] = [
    `## ${params.vehicleModel} – Variant Comparison (From Uploaded Brochures)`,
    '',
    '| Variant | Brochure-Supported Highlights |',
    '|---|---|',
  ];

  for (const [variant, items] of variantEvidence.entries()) {
    lines.push(`| **${variant}** | ${items.map((i) => i.replace(/\|/g, '/')).join(' · ')} |`);
  }

  lines.push('', '*Note: Only variant details explicitly mentioned in the uploaded brochures are listed above; unmentioned features are not assumed.*', '', '### Sources');
  const seen = new Set<string>();
  for (const c of params.chunks) {
    const key = `${c.sourceFilename}:${c.pageNumber}`;
    if (!seen.has(key)) {
      seen.add(key);
      lines.push(`- **${c.sourceFilename}** — Page ${c.pageNumber} · ${c.sectionTitle}`);
    }
  }

  return lines.join('\n');
}
