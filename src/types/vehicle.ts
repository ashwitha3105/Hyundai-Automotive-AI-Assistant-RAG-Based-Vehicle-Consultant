import type { SourceCitation } from './chat';

export interface IndexedVehicle {
  vehicle_model: string;
  document_count: number;
  total_pages: number;
  total_chunks: number;
  last_updated: string;
}

export interface VehicleFeatureSummaryResponse {
  vehicle_model: string;
  summary: string;
  sources: SourceCitation[];
  provider_used: string;
}

export interface ComparisonSpecRow {
  category: string;
  vehicleAValue: string;
  vehicleBValue: string;
  differs: boolean;
}

export interface ComparisonResponse {
  vehicleA: string;
  vehicleB: string;
  rows: ComparisonSpecRow[];
  markdown: string;
  narrative: string;
  sources: Array<{
    filename: string;
    vehicleModel: string;
    pageNumber: number;
    sectionTitle: string;
  }>;
  provider_used: string;
  is_retrieval_only: boolean;
}

export interface RecommendationCandidate {
  vehicleModel: string;
  score: number;
  matchedReasons: string[];
  tradeOffs: string[];
  sources: Array<{
    filename: string;
    pageNumber: number;
    sectionTitle: string;
  }>;
}

export interface RecommendationResponse {
  recommendedModel: string | null;
  candidates: RecommendationCandidate[];
  missingRequirements: string[];
  markdown: string;
  narrative: string;
  provider_used: string;
  is_retrieval_only: boolean;
}

export interface DashboardStats {
  total_documents: number;
  indexed_documents: number;
  failed_documents: number;
  total_chunks: number;
  total_conversations: number;
  total_messages: number;
  recent_uploads: Array<{
    id: number;
    filename: string;
    vehicle_model: string;
    file_size: number;
    processing_status: string;
    upload_date: string;
    chunk_count: number;
  }>;
  recent_chats: Array<{
    id: number;
    title: string;
    updated_at: string;
    message_count: number;
  }>;
  model_distribution: Array<{
    model: string;
    documents: number;
    chunks: number;
  }>;
}
