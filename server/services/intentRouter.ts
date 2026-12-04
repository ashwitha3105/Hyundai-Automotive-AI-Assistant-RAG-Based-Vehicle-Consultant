export type AutomotiveIntent =
  | 'vehicle_feature_query'
  | 'vehicle_specification_query'
  | 'variant_comparison'
  | 'vehicle_comparison'
  | 'recommendation'
  | 'safety_query'
  | 'comfort_query'
  | 'technology_query'
  | 'performance_query'
  | 'unsupported_or_unrelated';

export interface CustomerRequirements {
  budget?: string;
  familySize?: number;
  usage?: string;
  priorities: string[];
}

export interface RoutedIntent {
  intent: AutomotiveIntent;
  models: string[];
  variants: string[];
  requirements: CustomerRequirements;
}

const MODEL_PATTERNS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\balcazar\b/i, canonical: 'Hyundai Alcazar' },
  { pattern: /\bcreta\s*n\s*line\b/i, canonical: 'Hyundai Creta N Line' },
  { pattern: /\bcreta\s*electric\b/i, canonical: 'Hyundai Creta Electric' },
  { pattern: /\bcreta\b/i, canonical: 'Hyundai Creta' },
  { pattern: /\bi20\s*n\s*line\b/i, canonical: 'Hyundai i20 N Line' },
  { pattern: /\bi20\b/i, canonical: 'Hyundai i20' },
  { pattern: /\bgrand\s*i10\s*nios\b/i, canonical: 'Hyundai Grand i10 Nios' },
  { pattern: /\baura\b/i, canonical: 'Hyundai Aura' },
  { pattern: /\bvenue\s*n\s*line\b/i, canonical: 'Hyundai Venue N Line' },
  { pattern: /\bvenue\b/i, canonical: 'Hyundai Venue' },
  { pattern: /\bverna\b/i, canonical: 'Hyundai Verna' },
  { pattern: /\bexter\b/i, canonical: 'Hyundai Exter' },
  { pattern: /\btucson\b/i, canonical: 'Hyundai Tucson' },
  { pattern: /\bioniq\s*5\b/i, canonical: 'Hyundai Ioniq 5' },
  { pattern: /\bkona\b/i, canonical: 'Hyundai Kona Electric' },
  { pattern: /\bsanta\s*fe\b/i, canonical: 'Hyundai Santa Fe' },
];

const VARIANT_PATTERN =
  /\b(executive|prestige|platinum|signature|knight|adventure|sx\(o\)|sx\s*\(o\)|sx|s\(o\)|ex|era|magna|sportz|asta\(o\)|asta|n6|n8|n10)\b/gi;

const OFF_TOPIC_PATTERNS = [
  /\b(weather|recipe|cook|bitcoin|crypto|stock market|poem|joke|python code|javascript|movie|cricket|football|politics)\b/i,
];

export function extractMentionedModels(text: string): string[] {
  const found: string[] = [];
  for (const { pattern, canonical } of MODEL_PATTERNS) {
    if (pattern.test(text) && !found.includes(canonical)) {
      found.push(canonical);
    }
  }
  return found;
}

export function extractMentionedVariants(text: string): string[] {
  const matches = text.match(VARIANT_PATTERN);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => m.trim())));
}

export function extractCustomerRequirements(text: string): CustomerRequirements {
  const priorities: string[] = [];
  if (/\bsafety|airbag|adas|ncap|child|isofix\b/i.test(text)) priorities.push('Safety');
  if (/\bcomfort|rear seat|ventilated|sunroof|spacious|legroom|family\b/i.test(text)) priorities.push('Comfort & Space');
  if (/\btech|infotainment|bluelink|bose|digital|screen|connected\b/i.test(text)) priorities.push('Technology');
  if (/\bmileage|fuel|efficiency|petrol|diesel|cng|economy\b/i.test(text)) priorities.push('Fuel Efficiency');
  if (/\bperformance|turbo|power|torque|highway|dct|acceleration\b/i.test(text)) priorities.push('Performance');
  if (/\bboot|luggage|storage|trip|travel\b/i.test(text)) priorities.push('Luggage & Practicality');

  let budget: string | undefined;
  const budgetMatch = text.match(/(?:budget|under|around|within|rs\.?|inr|₹|\$)\s*([\d.,]+\s*(?:lakh|lakhs|cr|k|thousand)?)/i);
  if (budgetMatch) {
    budget = budgetMatch[1].trim();
  }

  let familySize: number | undefined;
  const familyMatch = text.match(/(\d+)\s*(?:member|members|people|person|seater|passengers|adults|kids|family)/i);
  if (familyMatch) {
    familySize = Number(familyMatch[1]);
  }

  let usage: string | undefined;
  if (/\bcity|urban|commute|traffic|office\b/i.test(text)) {
    usage = 'City / Daily Commute';
  } else if (/\bhighway|long\s*drive|touring|road\s*trip|outstation\b/i.test(text)) {
    usage = 'Highway & Long-Distance Touring';
  } else if (/\bmixed|both\b/i.test(text)) {
    usage = 'Mixed City & Highway';
  }

  return { budget, familySize, usage, priorities };
}

export function routeAutomotiveIntent(query: string): RoutedIntent {
  const trimmed = query.trim();
  const models = extractMentionedModels(trimmed);
  const variants = extractMentionedVariants(trimmed);
  const requirements = extractCustomerRequirements(trimmed);

  const hasAutomotiveKeyword =
    models.length > 0 ||
    /\b(hyundai|car|suv|sedan|hatchback|vehicle|brochure|variant|trim|engine|transmission|airbag|adas|safety|comfort|technology|infotainment|mileage|torque|horsepower|bhp|dimension|wheelbase|boot|seating|compare|comparison|recommend|best|family|feature|spec)\b/i.test(
      trimmed
    );

  if (!hasAutomotiveKeyword && OFF_TOPIC_PATTERNS.some((p) => p.test(trimmed))) {
    return { intent: 'unsupported_or_unrelated', models, variants, requirements };
  }

  if (!hasAutomotiveKeyword && trimmed.split(/\s+/).length <= 4 && !/hi|hello|help/i.test(trimmed)) {
    return { intent: 'unsupported_or_unrelated', models, variants, requirements };
  }

  // Variant comparison
  if (
    (/\bvariant|variants|trim|trims\b/i.test(trimmed) && /\bcompare|difference|vs|versus|between\b/i.test(trimmed)) ||
    (variants.length >= 2 && models.length <= 1)
  ) {
    return { intent: 'variant_comparison', models, variants, requirements };
  }

  // Recommendation (including "Should I choose i20 or Aura" or "Which Hyundai vehicle is best for family")
  if (
    /\b(recommend|which\s+(?:is|one\s+is|vehicle\s+is|car\s+is|hyundai\s+(?:vehicle|car|model)\s+is)\s+(?:better|best|ideal|right)|should\s+i\s+(?:choose|buy|pick|get)|best\s+(?:hyundai|car|vehicle|suv|sedan|for)|suitable\s+for|suggest)\b/i.test(
      trimmed
    )
  ) {
    return { intent: 'recommendation', models, variants, requirements };
  }

  // Vehicle comparison
  if (
    models.length >= 2 ||
    /\b(compare|comparison|vs\.?|versus|difference\s+between|two\s+vehicles)\b/i.test(trimmed)
  ) {
    return { intent: 'vehicle_comparison', models, variants, requirements };
  }

  if (/\b(safety|airbag|adas|abs|esc|ncap|crash|isofix|braking)\b/i.test(trimmed)) {
    return { intent: 'safety_query', models, variants, requirements };
  }

  if (/\b(comfort|ventilated|sunroof|climate|ac|seating|captain|legroom|cushion)\b/i.test(trimmed)) {
    return { intent: 'comfort_query', models, variants, requirements };
  }

  if (/\b(technology|infotainment|touchscreen|bluelink|bose|speaker|wireless|cluster|digital|navigation)\b/i.test(trimmed)) {
    return { intent: 'technology_query', models, variants, requirements };
  }

  if (/\b(performance|engine|horsepower|bhp|ps|torque|nm|transmission|dct|ivt|turbo|mileage|acceleration)\b/i.test(trimmed)) {
    return { intent: 'performance_query', models, variants, requirements };
  }

  if (/\b(spec|specs|specification|specifications|dimension|wheelbase|ground\s*clearance|boot\s*space|capacity)\b/i.test(trimmed)) {
    return { intent: 'vehicle_specification_query', models, variants, requirements };
  }

  if (hasAutomotiveKeyword) {
    return { intent: 'vehicle_feature_query', models, variants, requirements };
  }

  return { intent: 'unsupported_or_unrelated', models, variants, requirements };
}
