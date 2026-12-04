export type ProcessingStatus = 'Uploaded' | 'Processing' | 'Indexed' | 'Failed';

export interface BrochureDocument {
  id: number;
  user_id: number;
  filename: string;
  stored_path: string;
  vehicle_model: string;
  file_size: number;
  page_count: number;
  chunk_count: number;
  upload_date: string;
  processing_status: ProcessingStatus;
  processing_error: string | null;
}

export interface DocumentChunkPreview {
  id: number;
  page_number: number;
  section_title: string;
  chunk_index: number;
  content: string;
}

export interface DocumentDetailResponse {
  document: BrochureDocument;
  chunks: DocumentChunkPreview[];
}
