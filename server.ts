import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { config } from './server/config.ts';
import { getDb } from './server/db.ts';
import {
  hashPassword,
  isValidEmail,
  requireAuth,
  resolveConfinedUploadPath,
  signAccessToken,
  validatePasswordStrength,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/security.ts';
import { buildVehicleComparison } from './server/services/comparisonService.ts';
import {
  createAndQueueDocument,
  deleteUserDocument,
  getUserDocumentDetail,
  listUserDocuments,
  loadSampleDocumentsForUser,
  processDocumentInBackground,
  type DocumentRecord,
} from './server/services/documentService.ts';
import { generateWithConfiguredLlm } from './server/services/llmService.ts';
import { runRagPipeline } from './server/services/ragService.ts';
import { evaluateVehicleRecommendation } from './server/services/recommendationService.ts';
import { querySimilarChunks, type RetrievedChunk } from './server/services/vectorStore.ts';

const app = express();
app.use(express.json({ limit: '2mb' }));

// Initialize SQLite database automatically on startup
getDb();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes + 1024 * 1024 },
});

// ========================
// HEALTH & RUNTIME INFO
// ========================
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'hyundai-automotive-ai',
    database: 'sqlite',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/settings/runtime', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const docCount = db
    .prepare('SELECT COUNT(*) as count FROM documents WHERE user_id = ?')
    .get(req.user!.id) as { count: number };

  res.json({
    llm_provider: config.llmProvider,
    ollama_base_url: config.ollamaBaseUrl,
    ollama_model: config.ollamaModel,
    openai_model: config.openaiModel,
    has_openai_key: Boolean(config.openaiApiKey),
    has_gemini_key: Boolean(config.geminiApiKey),
    chunk_size: config.chunkSize,
    chunk_overlap: config.chunkOverlap,
    retrieval_top_k: config.retrievalTopK,
    retrieval_min_score: config.retrievalMinScore,
    max_upload_mb: Math.round(config.maxUploadBytes / (1024 * 1024)),
    indexed_documents: docCount.count,
  });
});

// ========================
// AUTHENTICATION
// ========================
app.post('/api/auth/register', async (req, res) => {
  try {
    const fullName = String(req.body?.full_name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const confirmPassword = String(req.body?.confirm_password || '');

    if (fullName.length < 2) {
      res.status(400).json({ detail: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ detail: 'Please provide a valid email address.' });
      return;
    }
    const pwdError = validatePasswordStrength(password);
    if (pwdError) {
      res.status(400).json({ detail: pwdError });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ detail: 'Passwords do not match.' });
      return;
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ detail: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const result = db
      .prepare('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)')
      .run(fullName, email, passwordHash);

    const userId = Number(result.lastInsertRowid);
    const user = db
      .prepare('SELECT id, full_name, email, created_at FROM users WHERE id = ?')
      .get(userId);
    const accessToken = signAccessToken(userId, email);

    res.status(201).json({
      access_token: accessToken,
      token_type: 'bearer',
      user,
    });
  } catch (err) {
    console.error('[RegisterError]', err);
    res.status(500).json({ detail: 'Unable to complete registration.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ detail: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const userRow = db
      .prepare('SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = ?')
      .get(email) as
      | { id: number; full_name: string; email: string; password_hash: string; created_at: string }
      | undefined;

    if (!userRow) {
      res.status(401).json({ detail: 'Invalid email or password.' });
      return;
    }

    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) {
      res.status(401).json({ detail: 'Invalid email or password.' });
      return;
    }

    const accessToken = signAccessToken(userRow.id, userRow.email);
    res.json({
      access_token: accessToken,
      token_type: 'bearer',
      user: {
        id: userRow.id,
        full_name: userRow.full_name,
        email: userRow.email,
        created_at: userRow.created_at,
      },
    });
  } catch (err) {
    console.error('[LoginError]', err);
    res.status(500).json({ detail: 'Authentication failed.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(req.user);
});

// ========================
// DOCUMENTS
// ========================
app.post(
  '/api/documents/upload',
  requireAuth,
  upload.single('file'),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ detail: 'No PDF file was provided.' });
        return;
      }

      const vehicleModel = typeof req.body?.vehicle_model === 'string' ? req.body.vehicle_model : undefined;
      const result = await createAndQueueDocument({
        userId: req.user!.id,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        buffer: req.file.buffer,
        vehicleModel,
      });

      if (result.error) {
        res.status(result.statusCode || 400).json({ detail: result.error });
        return;
      }

      res.status(201).json(result.document);
    } catch (err) {
      console.error('[UploadError]', err);
      res.status(500).json({ detail: 'Failed to process PDF upload.' });
    }
  }
);

app.get('/api/documents', requireAuth, (req: AuthenticatedRequest, res) => {
  const docs = listUserDocuments({
    userId: req.user!.id,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    vehicleModel: typeof req.query.vehicle_model === 'string' ? req.query.vehicle_model : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
  });
  res.json(docs);
});

app.post('/api/documents/load-samples', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const loaded = await loadSampleDocumentsForUser(req.user!.id);
    res.status(201).json({
      loaded_count: loaded.length,
      documents: loaded,
    });
  } catch (err) {
    console.error('[LoadSamplesError]', err);
    res.status(500).json({ detail: 'Failed to load sample Hyundai brochures.' });
  }
});

app.get('/api/documents/:document_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const docId = Number(req.params.document_id);
  if (!Number.isInteger(docId) || docId <= 0) {
    res.status(400).json({ detail: 'Invalid document ID.' });
    return;
  }
  const detail = getUserDocumentDetail(docId, req.user!.id);
  if (!detail) {
    res.status(404).json({ detail: 'Document not found.' });
    return;
  }
  res.json(detail);
});

app.get('/api/documents/:document_id/file', requireAuth, (req: AuthenticatedRequest, res) => {
  const docId = Number(req.params.document_id);
  const db = getDb();
  const doc = db
    .prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?')
    .get(docId, req.user!.id) as DocumentRecord | undefined;

  if (!doc) {
    res.status(404).json({ detail: 'Document not found.' });
    return;
  }

  try {
    const filePath = resolveConfinedUploadPath(doc.stored_path);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ detail: 'Source PDF file is missing on disk.' });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${doc.filename}"`);
    res.sendFile(filePath);
  } catch {
    res.status(400).json({ detail: 'Unable to resolve document file path.' });
  }
});

app.delete('/api/documents/:document_id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const docId = Number(req.params.document_id);
  if (!Number.isInteger(docId) || docId <= 0) {
    res.status(400).json({ detail: 'Invalid document ID.' });
    return;
  }
  const deleted = await deleteUserDocument(docId, req.user!.id);
  if (!deleted) {
    res.status(404).json({ detail: 'Document not found.' });
    return;
  }
  res.json({ deleted: true, id: docId });
});

app.post('/api/documents/:document_id/reprocess', requireAuth, (req: AuthenticatedRequest, res) => {
  const docId = Number(req.params.document_id);
  const db = getDb();
  const doc = db
    .prepare('SELECT * FROM documents WHERE id = ? AND user_id = ?')
    .get(docId, req.user!.id) as DocumentRecord | undefined;

  if (!doc) {
    res.status(404).json({ detail: 'Document not found.' });
    return;
  }

  db.prepare("UPDATE documents SET processing_status = 'Uploaded', processing_error = NULL WHERE id = ?").run(docId);

  setImmediate(() => {
    void processDocumentInBackground(docId, req.user!.id);
  });

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  res.json(updated);
});

// ========================
// CHAT & SESSIONS
// ========================
app.get('/api/chat/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const sessions = db
    .prepare(
      `SELECT cs.*,
        (SELECT COUNT(*) FROM messages m WHERE m.session_id = cs.id) as message_count
       FROM chat_sessions cs
       WHERE cs.user_id = ?
       ORDER BY cs.updated_at DESC, cs.id DESC`
    )
    .all(req.user!.id);
  res.json(sessions);
});

app.get('/api/chat/sessions/:session_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const sessionId = Number(req.params.session_id);
  const db = getDb();
  const session = db
    .prepare('SELECT * FROM chat_sessions WHERE id = ? AND user_id = ?')
    .get(sessionId, req.user!.id);

  if (!session) {
    res.status(404).json({ detail: 'Chat session not found.' });
    return;
  }

  const messages = db
    .prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY id ASC')
    .all(sessionId) as Array<{
    id: number;
    session_id: number;
    role: string;
    content: string;
    source_metadata: string | null;
    intent: string | null;
    provider_used: string | null;
    created_at: string;
  }>;

  const parsedMessages = messages.map((m) => ({
    ...m,
    sources: m.source_metadata ? JSON.parse(m.source_metadata) : [],
  }));

  res.json({ session, messages: parsedMessages });
});

app.patch('/api/chat/sessions/:session_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const sessionId = Number(req.params.session_id);
  const title = String(req.body?.title || '').trim();
  if (!title) {
    res.status(400).json({ detail: 'Session title cannot be empty.' });
    return;
  }
  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM chat_sessions WHERE id = ? AND user_id = ?')
    .get(sessionId, req.user!.id);
  if (!existing) {
    res.status(404).json({ detail: 'Chat session not found.' });
    return;
  }
  db.prepare("UPDATE chat_sessions SET title = ?, updated_at = datetime('now') WHERE id = ?").run(
    title.slice(0, 120),
    sessionId
  );
  const updated = db.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(sessionId);
  res.json(updated);
});

app.delete('/api/chat/sessions/:session_id', requireAuth, (req: AuthenticatedRequest, res) => {
  const sessionId = Number(req.params.session_id);
  const db = getDb();
  const result = db
    .prepare('DELETE FROM chat_sessions WHERE id = ? AND user_id = ?')
    .run(sessionId, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ detail: 'Chat session not found.' });
    return;
  }
  res.json({ deleted: true, id: sessionId });
});

app.delete('/api/chat/sessions/:session_id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const sessionId = Number(req.params.session_id);
  const db = getDb();
  const own = db
    .prepare('SELECT id FROM chat_sessions WHERE id = ? AND user_id = ?')
    .get(sessionId, req.user!.id);
  if (!own) {
    res.status(404).json({ detail: 'Chat session not found.' });
    return;
  }
  db.prepare('DELETE FROM messages WHERE session_id = ?').run(sessionId);
  db.prepare("UPDATE chat_sessions SET updated_at = datetime('now') WHERE id = ?").run(sessionId);
  res.json({ cleared: true, session_id: sessionId });
});

app.post('/api/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const query = String(req.body?.message || '').trim();
    const requestedSessionId = req.body?.session_id ? Number(req.body.session_id) : null;
    const vehicleFilter = typeof req.body?.vehicle_model === 'string' ? req.body.vehicle_model : undefined;

    if (!query) {
      res.status(400).json({ detail: 'Message cannot be empty.' });
      return;
    }

    const db = getDb();
    let sessionId = requestedSessionId;

    if (sessionId) {
      const own = db
        .prepare('SELECT id FROM chat_sessions WHERE id = ? AND user_id = ?')
        .get(sessionId, req.user!.id);
      if (!own) {
        res.status(404).json({ detail: 'Chat session not found.' });
        return;
      }
    } else {
      const autoTitle = query.length > 52 ? `${query.slice(0, 49)}...` : query;
      const inserted = db
        .prepare('INSERT INTO chat_sessions (user_id, title) VALUES (?, ?)')
        .run(req.user!.id, autoTitle);
      sessionId = Number(inserted.lastInsertRowid);
    }

    // Store user message
    const userMsgRes = db
      .prepare("INSERT INTO messages (session_id, role, content) VALUES (?, 'user', ?)")
      .run(sessionId, query);

    // Run RAG pipeline
    const rag = await runRagPipeline({
      userId: req.user!.id,
      query,
      vehicleFilter,
    });

    const assistantMsgRes = db
      .prepare(
        `INSERT INTO messages (session_id, role, content, source_metadata, intent, provider_used)
         VALUES (?, 'assistant', ?, ?, ?, ?)`
      )
      .run(
        sessionId,
        rag.answer,
        JSON.stringify(rag.sources),
        rag.intent,
        rag.providerUsed
      );

    db.prepare("UPDATE chat_sessions SET updated_at = datetime('now') WHERE id = ?").run(sessionId);

    res.json({
      session_id: sessionId,
      user_message_id: Number(userMsgRes.lastInsertRowid),
      assistant_message: {
        id: Number(assistantMsgRes.lastInsertRowid),
        session_id: sessionId,
        role: 'assistant',
        content: rag.answer,
        sources: rag.sources,
        intent: rag.intent,
        provider_used: rag.providerUsed,
        is_retrieval_only: rag.isRetrievalOnly,
        notice: rag.notice,
        comparison_data: rag.comparisonData,
        recommendation_data: rag.recommendationData,
        created_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('[ChatError]', err);
    res.status(500).json({ detail: 'Failed to process chat query.' });
  }
});

app.post('/api/chat/feedback', requireAuth, (req: AuthenticatedRequest, res) => {
  const messageId = Number(req.body?.message_id);
  const rating = Number(req.body?.rating);
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : null;

  if (!Number.isInteger(messageId) || (rating !== 1 && rating !== -1)) {
    res.status(400).json({ detail: 'Valid message_id and rating (1 or -1) are required.' });
    return;
  }

  const db = getDb();
  const msg = db
    .prepare(
      `SELECT m.id FROM messages m
       JOIN chat_sessions cs ON cs.id = m.session_id
       WHERE m.id = ? AND cs.user_id = ?`
    )
    .get(messageId, req.user!.id);

  if (!msg) {
    res.status(404).json({ detail: 'Message not found.' });
    return;
  }

  db.prepare('INSERT INTO feedback (user_id, message_id, rating, comment) VALUES (?, ?, ?, ?)').run(
    req.user!.id,
    messageId,
    rating,
    comment
  );
  res.status(201).json({ saved: true });
});

// ========================
// VEHICLES, COMPARISONS & RECOMMENDATIONS
// ========================
app.get('/api/vehicles', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT vehicle_model,
              COUNT(*) as document_count,
              SUM(page_count) as total_pages,
              SUM(chunk_count) as total_chunks,
              MAX(upload_date) as last_updated
       FROM documents
       WHERE user_id = ? AND processing_status = 'Indexed'
       GROUP BY vehicle_model
       ORDER BY vehicle_model ASC`
    )
    .all(req.user!.id);
  res.json(rows);
});

app.get('/api/vehicles/:model/features', requireAuth, async (req: AuthenticatedRequest, res) => {
  const model = decodeURIComponent(String(req.params.model));
  const rag = await runRagPipeline({
    userId: req.user!.id,
    query: `List all features of ${model}`,
    vehicleFilter: model,
  });
  res.json({
    vehicle_model: model,
    summary: rag.answer,
    sources: rag.sources,
    provider_used: rag.providerUsed,
  });
});

app.post('/api/comparisons', requireAuth, async (req: AuthenticatedRequest, res) => {
  const vehicleA = String(req.body?.vehicle_a || '').trim();
  const vehicleB = String(req.body?.vehicle_b || '').trim();
  const variantA = String(req.body?.variant_a || '').trim();
  const variantB = String(req.body?.variant_b || '').trim();

  if (!vehicleA || !vehicleB) {
    res.status(400).json({ detail: 'Please select two vehicles to compare.' });
    return;
  }

  const queryA = `${vehicleA} ${variantA} engine transmission dimensions safety comfort technology seating performance`;
  const queryB = `${vehicleB} ${variantB} engine transmission dimensions safety comfort technology seating performance`;

  const chunksA = querySimilarChunks({
    userId: req.user!.id,
    query: queryA,
    vehicleModels: [vehicleA],
    topK: 8,
    minScore: 0.08,
  });
  const chunksB = querySimilarChunks({
    userId: req.user!.id,
    query: queryB,
    vehicleModels: [vehicleB],
    topK: 8,
    minScore: 0.08,
  });

  const comparison = buildVehicleComparison({
    vehicleA: variantA ? `${vehicleA} (${variantA})` : vehicleA,
    vehicleB: variantB ? `${vehicleB} (${variantB})` : vehicleB,
    chunksA,
    chunksB,
  });

  const llmRes = await generateWithConfiguredLlm({
    query: `Compare ${comparison.vehicleA} and ${comparison.vehicleB}`,
    chunks: [...chunksA, ...chunksB],
    extraInstruction:
      'Produce a side-by-side comparison narrative highlighting key differences grounded only in the retrieved brochure excerpts.',
  });

  res.json({
    ...comparison,
    narrative: llmRes.content || comparison.markdown,
    provider_used: llmRes.provider,
    is_retrieval_only: !llmRes.usedExternalLlm,
  });
});

app.post('/api/recommendations', requireAuth, async (req: AuthenticatedRequest, res) => {
  const budget = typeof req.body?.budget === 'string' ? req.body.budget.trim() : undefined;
  const familySize = req.body?.family_size ? Number(req.body.family_size) : undefined;
  const usage = typeof req.body?.usage === 'string' ? req.body.usage.trim() : undefined;
  const priorities = Array.isArray(req.body?.priorities)
    ? req.body.priorities.map((p: unknown) => String(p))
    : [];
  const candidateModels = Array.isArray(req.body?.models)
    ? req.body.models.map((m: unknown) => String(m)).filter(Boolean)
    : [];

  const db = getDb();
  const indexedModels = (
    db
      .prepare("SELECT DISTINCT vehicle_model FROM documents WHERE user_id = ? AND processing_status = 'Indexed'")
      .all(req.user!.id) as Array<{ vehicle_model: string }>
  ).map((r) => r.vehicle_model);

  const modelsToEval = candidateModels.length > 0 ? candidateModels : indexedModels;
  const chunksByModel = new Map<string, RetrievedChunk[]>();
  const allChunks: RetrievedChunk[] = [];

  for (const model of modelsToEval) {
    const chunks = querySimilarChunks({
      userId: req.user!.id,
      query: `${model} ${priorities.join(' ')} ${usage || ''} seating safety comfort boot engine mileage`,
      vehicleModels: [model],
      topK: 6,
      minScore: 0.08,
    });
    if (chunks.length > 0) {
      chunksByModel.set(model, chunks);
      allChunks.push(...chunks);
    }
  }

  const evaluation = evaluateVehicleRecommendation({
    requirements: { budget, familySize, usage, priorities },
    chunksByModel,
  });

  const llmRes = await generateWithConfiguredLlm({
    query: `Recommend the best Hyundai vehicle for budget=${budget || 'unspecified'}, family_size=${familySize || 'unspecified'}, usage=${usage || 'unspecified'}, priorities=${priorities.join(', ') || 'general'}`,
    chunks: allChunks.slice(0, 10),
    extraInstruction:
      'Recommend only from the retrieved brochures, state evidence-based reasons and trade-offs, and cite page numbers.',
  });

  res.json({
    ...evaluation,
    narrative: llmRes.content || evaluation.markdown,
    provider_used: llmRes.provider,
    is_retrieval_only: !llmRes.usedExternalLlm,
  });
});

// ========================
// DASHBOARD STATS
// ========================
app.get('/api/dashboard/stats', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const docStats = db
    .prepare(
      `SELECT
        COUNT(*) as total_documents,
        SUM(CASE WHEN processing_status = 'Indexed' THEN 1 ELSE 0 END) as indexed_documents,
        SUM(CASE WHEN processing_status = 'Failed' THEN 1 ELSE 0 END) as failed_documents,
        COALESCE(SUM(chunk_count), 0) as total_chunks
       FROM documents WHERE user_id = ?`
    )
    .get(userId) as {
    total_documents: number;
    indexed_documents: number;
    failed_documents: number;
    total_chunks: number;
  };

  const sessionStats = db
    .prepare('SELECT COUNT(*) as total_conversations FROM chat_sessions WHERE user_id = ?')
    .get(userId) as { total_conversations: number };

  const messageStats = db
    .prepare(
      `SELECT COUNT(*) as total_messages FROM messages m
       JOIN chat_sessions cs ON cs.id = m.session_id
       WHERE cs.user_id = ?`
    )
    .get(userId) as { total_messages: number };

  const recentUploads = db
    .prepare(
      `SELECT id, filename, vehicle_model, file_size, processing_status, upload_date, chunk_count
       FROM documents WHERE user_id = ?
       ORDER BY upload_date DESC, id DESC LIMIT 5`
    )
    .all(userId);

  const recentChats = db
    .prepare(
      `SELECT cs.id, cs.title, cs.updated_at,
        (SELECT COUNT(*) FROM messages m WHERE m.session_id = cs.id) as message_count
       FROM chat_sessions cs
       WHERE cs.user_id = ?
       ORDER BY cs.updated_at DESC, cs.id DESC LIMIT 5`
    )
    .all(userId);

  const modelDistribution = db
    .prepare(
      `SELECT vehicle_model as model, COUNT(*) as documents, COALESCE(SUM(chunk_count), 0) as chunks
       FROM documents
       WHERE user_id = ?
       GROUP BY vehicle_model
       ORDER BY chunks DESC`
    )
    .all(userId);

  res.json({
    total_documents: docStats.total_documents || 0,
    indexed_documents: docStats.indexed_documents || 0,
    failed_documents: docStats.failed_documents || 0,
    total_chunks: docStats.total_chunks || 0,
    total_conversations: sessionStats.total_conversations || 0,
    total_messages: messageStats.total_messages || 0,
    recent_uploads: recentUploads,
    recent_chats: recentChats,
    model_distribution: modelDistribution,
  });
});

// ========================
// MULTER ERROR HANDLER
// ========================
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        detail: `Uploaded file exceeds maximum limit of ${Math.round(config.maxUploadBytes / (1024 * 1024))} MB.`,
      });
      return;
    }
    res.status(400).json({ detail: err.message });
    return;
  }
  next(err);
});

// ========================
// VITE / STATIC SERVING
// ========================
async function startServer() {
  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`Hyundai Automotive AI Assistant running at http://localhost:${config.port}`);
  });
}

void startServer();
