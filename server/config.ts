import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const runtimeFallbackJwtSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  jwtSecret: process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : runtimeFallbackJwtSecret,
  jwtExpiresIn: '24h',
  uploadDir: path.resolve(process.cwd(), 'uploads'),
  dataDir: path.resolve(process.cwd(), 'data'),
  dbPath: path.resolve(process.cwd(), 'data', 'hyundai_ai.db'),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 25) * 1024 * 1024,
  chunkSize: Math.max(300, Number(process.env.CHUNK_SIZE || 900)),
  chunkOverlap: Math.max(50, Number(process.env.CHUNK_OVERLAP || 180)),
  retrievalTopK: Math.max(2, Number(process.env.RETRIEVAL_TOP_K || 8)),
  retrievalMinScore: Number(process.env.RETRIEVAL_MIN_SCORE || 0.14),
  llmProvider: (process.env.LLM_PROVIDER || 'local_retrieval').toLowerCase(),
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3.1:8b',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
};
