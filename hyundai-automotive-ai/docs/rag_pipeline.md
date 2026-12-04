# RAG Pipeline & Agent Design

## 1. Document Ingestion Flow
1. **Validation**: Verifies `.pdf` extension, MIME type, file size limit, `%PDF-` header, and `obj`/`endobj`/`%%EOF` structure.
2. **Page-by-Page Extraction**: PyMuPDF (`fitz`) extracts text per page, cleans hyphenated line breaks, and identifies section headings (`Engine Specifications`, `Safety & ADAS`, `Comfort & Convenience`, `Technology & Connectivity`, etc.).
3. **Model Detection**: Identifies canonical Hyundai model names from filename and opening brochure pages.
4. **Overlapping Chunking**: Splits text on sentence/newline boundaries with configurable `CHUNK_SIZE` (default 900) and `CHUNK_OVERLAP` (default 180).
5. **Embedding & Vector Storage**: Generates normalized embeddings via `sentence-transformers/all-MiniLM-L6-v2` and stores vectors + metadata (`document_id`, `user_id`, `vehicle_model`, `source_filename`, `page_number`, `section_title`, `chunk_index`) persistently in ChromaDB.

## 2. Query & Intent Routing Flow
Queries are routed across 10 automotive intents (`vehicle_feature_query`, `vehicle_specification_query`, `variant_comparison`, `vehicle_comparison`, `recommendation`, `safety_query`, `comfort_query`, `technology_query`, `performance_query`, `unsupported_or_unrelated`).

- **Strict Grounding**: Chunks below `RETRIEVAL_MIN_SCORE` are discarded. If no relevant chunks meet the threshold, the system replies: *"The uploaded brochures do not provide sufficient information to answer this accurately."*
- **LLM & Retrieval-Only Transparency**: Uses Ollama (`llama3.1:8b`) or an OpenAI-compatible API when configured and reachable; otherwise falls back to clearly labeled **Retrieval-Grounded Synthesis** without ever inventing vehicle data.
