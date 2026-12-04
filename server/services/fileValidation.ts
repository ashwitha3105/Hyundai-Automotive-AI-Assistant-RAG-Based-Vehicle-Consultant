import path from 'node:path';
import { config } from '../config.ts';

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
  sanitizedFilename: string;
}

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'brochure.pdf');
  const cleaned = base
    .replace(/[^\w.\- ]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 140);
  if (!cleaned || cleaned === '.pdf') {
    return 'hyundai_brochure.pdf';
  }
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

export function validatePdfUpload(params: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): PdfValidationResult {
  const sanitizedFilename = sanitizeFilename(params.originalname);

  if (!params.originalname || !params.originalname.toLowerCase().endsWith('.pdf')) {
    return {
      valid: false,
      error: 'Only .pdf files are supported.',
      sanitizedFilename,
    };
  }

  const allowedMimes = new Set([
    'application/pdf',
    'application/x-pdf',
    'application/octet-stream',
  ]);
  if (params.mimetype && !allowedMimes.has(params.mimetype.toLowerCase())) {
    return {
      valid: false,
      error: `Unsupported file type (${params.mimetype}). Please upload a valid PDF brochure.`,
      sanitizedFilename,
    };
  }

  if (params.size <= 0) {
    return {
      valid: false,
      error: 'Uploaded file is empty.',
      sanitizedFilename,
    };
  }

  if (params.size > config.maxUploadBytes) {
    const maxMb = Math.round(config.maxUploadBytes / (1024 * 1024));
    return {
      valid: false,
      error: `File exceeds the maximum allowed size of ${maxMb} MB.`,
      sanitizedFilename,
    };
  }

  // Validate actual PDF magic bytes and structural markers
  const headerSlice = params.buffer.subarray(0, 1024).toString('latin1');
  if (!headerSlice.includes('%PDF-')) {
    return {
      valid: false,
      error: 'File failed PDF structure validation (missing %PDF header).',
      sanitizedFilename,
    };
  }

  const tailStart = Math.max(0, params.buffer.length - 4096);
  const tailSlice = params.buffer.subarray(tailStart).toString('latin1');
  const fullTextProbe = params.buffer.toString('latin1');
  const hasObjects = fullTextProbe.includes('obj') && fullTextProbe.includes('endobj');
  const hasEof = tailSlice.includes('%%EOF') || fullTextProbe.includes('%%EOF');

  if (!hasObjects || !hasEof) {
    return {
      valid: false,
      error: 'File appears to be a corrupted or incomplete PDF.',
      sanitizedFilename,
    };
  }

  return {
    valid: true,
    sanitizedFilename,
  };
}
