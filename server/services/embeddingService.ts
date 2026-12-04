const EMBEDDING_DIM = 256;

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'on', 'with', 'at', 'by',
  'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'this',
  'that', 'these', 'those', 'as', 'if', 'into', 'than', 'then', 'about', 'can',
  'will', 'should', 'would', 'could', 'which', 'what', 'who', 'whom', 'whose',
  'all', 'any', 'both', 'each', 'more', 'most', 'other', 'some', 'such', 'no',
  'not', 'only', 'own', 'same', 'so', 'too', 'very', 'just', 'your', 'our', 'my',
]);

// Light automotive-domain synonym expansion so semantic retrieval handles paraphrases
const DOMAIN_SYNONYMS: Record<string, string[]> = {
  mileage: ['fuel', 'efficiency', 'kmpl', 'economy'],
  fuel: ['mileage', 'petrol', 'diesel', 'cng', 'ev', 'electric'],
  power: ['bhp', 'ps', 'horsepower', 'kw', 'performance', 'output'],
  horsepower: ['bhp', 'ps', 'power'],
  torque: ['nm', 'pull', 'performance'],
  engine: ['powertrain', 'turbo', 'gdi', 'crdi', 'mpfi', 'kappa', 'cc', 'displacement'],
  gearbox: ['transmission', 'dct', 'ivt', 'amt', 'manual', 'automatic'],
  transmission: ['gearbox', 'dct', 'ivt', 'amt', 'manual', 'automatic'],
  safety: ['airbag', 'airbags', 'adas', 'abs', 'ebd', 'esc', 'ncap', 'isofix', 'tpms'],
  airbag: ['airbags', 'safety'],
  adas: ['smartSense', 'safety', 'collision', 'lane', 'cruise'],
  comfort: ['ventilated', 'sunroof', 'climate', 'ac', 'armrest', 'legroom', 'ride'],
  seating: ['seats', 'seater', '6-seater', '7-seater', '5-seater', 'captain', 'bench'],
  space: ['boot', 'luggage', 'wheelbase', 'headroom', 'legroom', 'cabin'],
  luggage: ['boot', 'cargo', 'space', 'litres'],
  technology: ['infotainment', 'touchscreen', 'bluelink', 'bose', 'cluster', 'digital', 'wireless'],
  dimensions: ['length', 'width', 'height', 'wheelbase', 'ground', 'clearance'],
  price: ['budget', 'cost', 'ex-showroom', 'lakh'],
  family: ['seater', 'rear', 'safety', 'comfort', 'boot', 'spacious', 'isofix'],
  variants: ['trim', 'trims', 'executive', 'prestige', 'platinum', 'signature', 'sx', 'asta', 'sportz'],
};

function fnv1aHash(str: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function tokenize(text: string): string[] {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9.()+/-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[./-]+|[./-]+$/g, ''))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return rawTokens;
}

export function computeTermFrequencies(text: string): Record<string, number> {
  const tokens = tokenize(text);
  const counts: Record<string, number> = {};
  for (const token of tokens) {
    counts[token] = (counts[token] || 0) + 1;
  }
  return counts;
}

export function computeLocalEmbedding(text: string): number[] {
  const vec = new Float64Array(EMBEDDING_DIM);
  const tokens = tokenize(text);

  if (tokens.length === 0) {
    return Array.from(vec);
  }

  const addFeature = (feature: string, weight: number) => {
    const h1 = fnv1aHash(feature, 2166136261);
    const h2 = fnv1aHash(feature, 2166136267);
    const idx1 = h1 % EMBEDDING_DIM;
    const idx2 = h2 % EMBEDDING_DIM;
    const sign1 = (h1 & 1) === 0 ? 1 : -1;
    const sign2 = (h2 & 1) === 0 ? 1 : -1;
    vec[idx1] += sign1 * weight;
    vec[idx2] += sign2 * weight * 0.7;
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    addFeature(`w:${token}`, 1.0);

    // Character trigrams for morphological robustness (e.g. airbag / airbags, turbo / turbocharged)
    if (token.length >= 4) {
      for (let j = 0; j <= token.length - 3; j++) {
        addFeature(`c:${token.slice(j, j + 3)}`, 0.25);
      }
    }

    // Domain semantic expansion
    const synonyms = DOMAIN_SYNONYMS[token];
    if (synonyms) {
      for (const syn of synonyms) {
        addFeature(`w:${syn}`, 0.35);
      }
    }

    // Word bigrams
    if (i < tokens.length - 1) {
      addFeature(`b:${token}_${tokens[i + 1]}`, 0.85);
    }
  }

  // L2 normalize
  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq) || 1;
  const result = new Array<number>(EMBEDDING_DIM);
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    result[i] = Number((vec[i] / norm).toFixed(6));
  }
  return result;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}
