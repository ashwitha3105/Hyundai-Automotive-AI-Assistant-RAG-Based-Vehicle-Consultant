import type { ComparisonSpecRow, RecommendationCandidate } from './vehicle';

export interface SourceCitation {
  documentId: number;
  filename: string;
  vehicleModel: string;
  pageNumber: number;
  sectionTitle: string;
  excerpt: string;
  score: number;
}

export interface ChatComparisonData {
  vehicleA: string;
  vehicleB: string;
  rows: ComparisonSpecRow[];
}

export interface ChatRecommendationData {
  recommendedModel: string | null;
  candidates: RecommendationCandidate[];
  missingRequirements: string[];
}

export interface ChatMessageItem {
  id: number;
  session_id: number;
  role: 'user' | 'assistant';
  content: string;
  sources?: SourceCitation[];
  intent?: string | null;
  provider_used?: string | null;
  is_retrieval_only?: boolean;
  notice?: string;
  comparison_data?: ChatComparisonData;
  recommendation_data?: ChatRecommendationData;
  created_at: string;
}

export interface ChatSession {
  id: number;
  user_id: number;
  title: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
}

export interface ChatResponse {
  session_id: number;
  user_message_id: number;
  assistant_message: ChatMessageItem;
}
