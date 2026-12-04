import { config } from '../config.ts';
import { getDb } from '../db.ts';
import {
  computeLocalEmbedding,
  computeTermFrequencies,
  cosineSimilarity,
  tokenize,
} from './embeddingService.ts';
import type { DocumentChunkInput } from './textChunking.ts';

export interface StoredChunkRow {
  id: number;
  document_id: number;
  user_id: number;
  vehicle_model: string;
  source_filename: string;
  page_number: number;
  section_title: string;
  chunk_index: number;
  content: string;
  embedding_json: string;
  token_freq_json: string;
}

export interface RetrievedChunk {
  id: number;
  documentId: number;
  vehicleModel: string;
  sourceFilename: string;
  pageNumber: number;
  sectionTitle: string;
  chunkIndex: number;
  content: string;
  score: number;
}

export function indexDocumentChunks(params: {
  documentId: number;
  userId: number;
  chunks: DocumentChunkInput[];
}): number {
  const db = getDb();
  const deleteStmt = db.prepare('DELETE FROM document_chunks WHERE document_id = ?');
  const insertStmt = db.prepare(`
    INSERT INTO document_chunks (
      document_id, user_id, vehicle_model, source_filename,
      page_number, section_title, chunk_index, content,
      embedding_json, token_freq_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    deleteStmt.run(params.documentId);
    for (const chunk of params.chunks) {
      const embedding = computeLocalEmbedding(
        `${chunk.vehicleModel} ${chunk.sectionTitle}\n${chunk.content}`
      );
      const tokenFreq = computeTermFrequencies(
        `${chunk.vehicleModel} ${chunk.sectionTitle} ${chunk.content}`
      );
      insertStmt.run(
        params.documentId,
        params.userId,
        chunk.vehicleModel,
        chunk.sourceFilename,
        chunk.pageNumber,
        chunk.sectionTitle,
        chunk.chunkIndex,
        chunk.content,
        JSON.stringify(embedding),
        JSON.stringify(tokenFreq)
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return params.chunks.length;
}

export function deleteChunksForDocument(documentId: number): void {
  const db = getDb();
  db.prepare('DELETE FROM document_chunks WHERE document_id = ?').run(documentId);
}

function lexicalOverlapScore(queryTokens: string[], tokenFreq: Record<string, number>): number {
  if (queryTokens.length === 0) return 0;
  let matched = 0;
  for (const qt of queryTokens) {
    if (tokenFreq[qt]) {
      matched += 1 + Math.min(2, Math.log1p(tokenFreq[qt])) * 0.2;
    }
  }
  return Math.min(1, matched / Math.max(2, queryTokens.length));
}

export function querySimilarChunks(params: {
  userId: number;
  query: string;
  vehicleModels?: string[];
  documentId?: number;
  topK?: number;
  minScore?: number;
}): RetrievedChunk[] {
  const db = getDb();
  const topK = params.topK ?? config.retrievalTopK;
  const minScore = params.minScore ?? config.retrievalMinScore;

  let rows: StoredChunkRow[];
  if (params.documentId) {
    rows = db
      .prepare('SELECT * FROM document_chunks WHERE user_id = ? AND document_id = ?')
      .all(params.userId, params.documentId) as unknown as StoredChunkRow[];
  } else if (params.vehicleModels && params.vehicleModels.length > 0) {
    const allRows = db
      .prepare('SELECT * FROM document_chunks WHERE user_id = ?')
      .all(params.userId) as unknown as StoredChunkRow[];
    const lowerFilters = params.vehicleModels.map((m) => m.toLowerCase());
    rows = allRows.filter((row) => {
      const modelLower = row.vehicle_model.toLowerCase();
      return lowerFilters.some(
        (f) => modelLower.includes(f) || f.includes(modelLower)
      );
    });
  } else {
    rows = db
      .prepare('SELECT * FROM document_chunks WHERE user_id = ?')
      .all(params.userId) as unknown as StoredChunkRow[];
  }

  if (rows.length === 0) return [];

  const queryVec = computeLocalEmbedding(params.query);
  const queryTokens = Array.from(new Set(tokenize(params.query)));

  const scored: RetrievedChunk[] = [];
  for (const row of rows) {
    let embedding: number[] = [];
    let tokenFreq: Record<string, number> = {};
    try {
      embedding = JSON.parse(row.embedding_json) as number[];
      tokenFreq = JSON.parse(row.token_freq_json) as Record<string, number>;
    } catch {
      continue;
    }

    const semanticScore = Math.max(0, cosineSimilarity(queryVec, embedding));
    const lexicalScore = lexicalOverlapScore(queryTokens, tokenFreq);
    const combinedScore = Number((semanticScore * 0.65 + lexicalScore * 0.35).toFixed(4));

    if (combinedScore >= minScore) {
      scored.push({
        id: row.id,
        documentId: row.document_id,
        vehicleModel: row.vehicle_model,
        sourceFilename: row.source_filename,
        pageNumber: row.page_number,
        sectionTitle: row.section_title,
        chunkIndex: row.chunk_index,
        content: row.content,
        score: combinedScore,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  // Deduplicate near-identical overlapping chunks
  const deduped: RetrievedChunk[] = [];
  const seenFingerprints = new Set<string>();
  for (const item of scored) {
    const fingerprint = item.content.slice(0, 140).toLowerCase().replace(/\s+/g, ' ');
    if (seenFingerprints.has(fingerprint)) continue;
    seenFingerprints.add(fingerprint);
    deduped.push(item);
    if (deduped.length >= topK) break;
  }

  return deduped;
}
