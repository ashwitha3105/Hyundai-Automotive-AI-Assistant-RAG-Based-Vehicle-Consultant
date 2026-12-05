import { api } from './api';
import type {
  ComparisonResponse,
  DashboardStats,
  IndexedVehicle,
  RecommendationResponse,
  VehicleFeatureSummaryResponse,
} from '../types/vehicle';

export interface RuntimeSettingsInfo {
  llm_provider: string;
  ollama_base_url: string;
  ollama_model: string;
  openai_model: string;
  has_openai_key: boolean;
  has_gemini_key: boolean;
  chunk_size: number;
  chunk_overlap: number;
  retrieval_top_k: number;
  retrieval_min_score: number;
  max_upload_mb: number;
  indexed_documents: number;
}

export const vehicleService = {
  async listIndexedVehicles(): Promise<IndexedVehicle[]> {
    const { data } = await api.get<IndexedVehicle[]>('/vehicles');
    return data;
  },

  async getVehicleFeatures(model: string): Promise<VehicleFeatureSummaryResponse> {
    const { data } = await api.get<VehicleFeatureSummaryResponse>(
      `/vehicles/${encodeURIComponent(model)}/features`
    );
    return data;
  },

  async compareVehicles(payload: {
    vehicle_a: string;
    vehicle_b: string;
    variant_a?: string;
    variant_b?: string;
  }): Promise<ComparisonResponse> {
    const { data } = await api.post<ComparisonResponse>('/comparisons', payload);
    return data;
  },

  async recommendVehicle(payload: {
    budget?: string;
    family_size?: number;
    usage?: string;
    priorities: string[];
    models?: string[];
  }): Promise<RecommendationResponse> {
    const { data } = await api.post<RecommendationResponse>('/recommendations', payload);
    return data;
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const { data } = await api.get<DashboardStats>('/dashboard/stats');
    return data;
  },

  async getRuntimeSettings(): Promise<RuntimeSettingsInfo> {
    const { data } = await api.get<RuntimeSettingsInfo>('/settings/runtime');
    return data;
  },
};
