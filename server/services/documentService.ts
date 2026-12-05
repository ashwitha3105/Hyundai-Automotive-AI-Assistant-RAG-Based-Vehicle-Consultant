import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { config } from '../config.ts';
import { getDb } from '../db.ts';
import { resolveConfinedUploadPath } from '../security.ts';
import { validatePdfUpload } from './fileValidation.ts';
import { detectVehicleModel, extractPdfPages } from './pdfService.ts';
import { chunkExtractedPages } from './textChunking.ts';
import { deleteChunksForDocument, indexDocumentChunks } from './vectorStore.ts';

export type ProcessingStatus = 'Uploaded' | 'Processing' | 'Indexed' | 'Failed';

export interface DocumentRecord {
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

export async function processDocumentInBackground(documentId: number, userId: number, overrideModel?: string): Promise<void> {
  const db = getDb();
  const doc = db
    .prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?')
    .get(documentId, userId) as DocumentRecord | undefined;

  if (!doc) return;

  try {
    db.prepare(
      "UPDATE documents SET processing_status = 'Processing', processing_error = NULL WHERE id = ?"
    ).run(documentId);

    const filePath = resolveConfinedUploadPath(doc.stored_path);
    const pages = await extractPdfPages(filePath);

    if (pages.length === 0) {
      throw new Error(
        'No extractable text was found in this PDF. Scanned image-only PDFs without an embedded text layer cannot be indexed.'
      );
    }

    const sampleText = pages.slice(0, 3).map((p) => p.text).join('\n');
    const detectedModel =
      overrideModel && overrideModel.trim() && overrideModel.trim() !== 'Auto-detect'
        ? overrideModel.trim()
        : detectVehicleModel(doc.filename, sampleText);

    const chunks = chunkExtractedPages({
      pages,
      vehicleModel: detectedModel,
      sourceFilename: doc.filename,
      chunkSize: config.chunkSize,
      chunkOverlap: config.chunkOverlap,
    });

    if (chunks.length === 0) {
      throw new Error('Document text extraction produced zero indexable chunks.');
    }

    const storedCount = indexDocumentChunks({
      documentId,
      userId,
      chunks,
    });

    if (storedCount <= 0) {
      throw new Error('Vector indexing failed to persist any chunks.');
    }

    db.prepare(
      "UPDATE documents SET vehicle_model = ?, page_count = ?, chunk_count = ?, processing_status = 'Indexed', processing_error = NULL WHERE id = ?"
    ).run(detectedModel, pages.length, storedCount, documentId);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'PDF processing failed unexpectedly.';
    console.error(`[DocumentProcessingError] docId=${documentId}:`, message);
    deleteChunksForDocument(documentId);
    db.prepare(
      "UPDATE documents SET processing_status = 'Failed', processing_error = ?, chunk_count = 0 WHERE id = ?"
    ).run(message, documentId);
  }
}

export async function createAndQueueDocument(params: {
  userId: number;
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
  vehicleModel?: string;
}): Promise<{ document?: DocumentRecord; error?: string; statusCode?: number }> {
  const validation = validatePdfUpload({
    originalname: params.originalname,
    mimetype: params.mimetype,
    size: params.size,
    buffer: params.buffer,
  });

  if (!validation.valid) {
    return {
      error: validation.error || 'Invalid PDF upload.',
      statusCode: 400,
    };
  }

  await fs.mkdir(config.uploadDir, { recursive: true });
  const uniqueName = `${crypto.randomUUID()}.pdf`;
  const targetPath = resolveConfinedUploadPath(uniqueName);
  await fs.writeFile(targetPath, params.buffer);

  const initialModel =
    params.vehicleModel && params.vehicleModel.trim() && params.vehicleModel.trim() !== 'Auto-detect'
      ? params.vehicleModel.trim()
      : detectVehicleModel(validation.sanitizedFilename, '');

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO documents (user_id, filename, stored_path, vehicle_model, file_size, processing_status)
       VALUES (?, ?, ?, ?, ?, 'Uploaded')`
    )
    .run(params.userId, validation.sanitizedFilename, uniqueName, initialModel, params.size);

  const docId = Number(result.lastInsertRowid);
  const created = db
    .prepare('SELECT * FROM documents WHERE id = ?')
    .get(docId) as unknown as DocumentRecord;

  // Trigger real background extraction, chunking, embedding, and vector indexing
  setImmediate(() => {
    void processDocumentInBackground(docId, params.userId, params.vehicleModel);
  });

  return { document: created };
}

export function listUserDocuments(params: {
  userId: number;
  search?: string;
  vehicleModel?: string;
  status?: string;
}): DocumentRecord[] {
  const db = getDb();
  let sql = 'SELECT * FROM documents WHERE user_id = ?';
  const args: Array<string | number> = [params.userId];

  if (params.vehicleModel && params.vehicleModel !== 'All') {
    sql += ' AND LOWER(vehicle_model) = LOWER(?)';
    args.push(params.vehicleModel);
  }
  if (params.status && params.status !== 'All') {
    sql += ' AND processing_status = ?';
    args.push(params.status);
  }
  if (params.search && params.search.trim()) {
    sql += ' AND (LOWER(filename) LIKE LOWER(?) OR LOWER(vehicle_model) LIKE LOWER(?))';
    const term = `%${params.search.trim()}%`;
    args.push(term, term);
  }

  sql += ' ORDER BY upload_date DESC, id DESC';
  return db.prepare(sql).all(...args) as unknown as DocumentRecord[];
}

export function getUserDocumentDetail(documentId: number, userId: number) {
  const db = getDb();
  const doc = db
    .prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?')
    .get(documentId, userId) as DocumentRecord | undefined;

  if (!doc) return null;

  const chunks = db
    .prepare(
      `SELECT id, page_number, section_title, chunk_index, content
       FROM document_chunks
       WHERE document_id = ? AND user_id = ?
       ORDER BY page_number ASC, chunk_index ASC`
    )
    .all(documentId, userId);

  return { document: doc, chunks };
}

export async function deleteUserDocument(documentId: number, userId: number): Promise<boolean> {
  const db = getDb();
  const doc = db
    .prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?')
    .get(documentId, userId) as DocumentRecord | undefined;

  if (!doc) return false;

  try {
    const filePath = resolveConfinedUploadPath(doc.stored_path);
    await fs.unlink(filePath);
  } catch {
    // Physical file may already be missing; continue cleanup
  }

  deleteChunksForDocument(documentId);
  db.prepare('DELETE FROM documents WHERE id = ? AND user_id = ?').run(documentId, userId);
  return true;
}

export async function loadSampleDocumentsForUser(userId: number): Promise<DocumentRecord[]> {
  const sampleDir = new URL('../../sample_documents/', import.meta.url);
  const { readdir, readFile } = await import('node:fs/promises');
  const path = await import('node:path');
  const dirPath = path.resolve(process.cwd(), 'sample_documents');

  let files: string[] = [];
  try {
    const entries = await readdir(dirPath);
    files = entries.filter((f) => f.toLowerCase().endsWith('.pdf')).sort();
  } catch {
    void sampleDir;
    return [];
  }

  const db = getDb();
  const existingRows = db
    .prepare('SELECT filename FROM documents WHERE user_id = ?')
    .all(userId) as Array<{ filename: string }>;
  const existingNames = new Set(existingRows.map((r) => r.filename));

  const createdDocs: DocumentRecord[] = [];
  for (const file of files) {
    if (existingNames.has(file)) continue;
    const buffer = await readFile(path.join(dirPath, file));
    const res = await createAndQueueDocument({
      userId,
      originalname: file,
      mimetype: 'application/pdf',
      size: buffer.length,
      buffer,
    });
    if (res.document) {
      createdDocs.push(res.document);
    }
  }

  return createdDocs;
}

