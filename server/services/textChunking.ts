import type { ExtractedPage } from './pdfService.ts';

export interface DocumentChunkInput {
  vehicleModel: string;
  sourceFilename: string;
  pageNumber: number;
  sectionTitle: string;
  chunkIndex: number;
  content: string;
}

export function splitTextWithOverlap(
  text: string,
  chunkSize: number,
  chunkOverlap: number
): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= chunkSize) return [normalized];

  const safeOverlap = Math.min(chunkOverlap, Math.floor(chunkSize * 0.45));
  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(normalized.length, start + chunkSize);

    if (end < normalized.length) {
      // Try to split cleanly on newline or sentence boundary within last 25% of window
      const searchStart = Math.max(start + Math.floor(chunkSize * 0.65), start);
      const windowSlice = normalized.slice(searchStart, end);
      const newlinePos = windowSlice.lastIndexOf('\n');
      const sentencePos = Math.max(
        windowSlice.lastIndexOf('. '),
        windowSlice.lastIndexOf('? '),
        windowSlice.lastIndexOf('! ')
      );
      const spacePos = windowSlice.lastIndexOf(' ');

      if (newlinePos > 0) {
        end = searchStart + newlinePos + 1;
      } else if (sentencePos > 0) {
        end = searchStart + sentencePos + 1;
      } else if (spacePos > 0) {
        end = searchStart + spacePos;
      }
    }

    const piece = normalized.slice(start, end).trim();
    if (piece.length > 0) {
      chunks.push(piece);
    }

    if (end >= normalized.length) break;
    let nextStart = end - safeOverlap;
    if (nextStart > start) {
      // Snap forward to the next word/line boundary so chunks never begin mid-word.
      while (nextStart < end && !/\s/.test(normalized[nextStart - 1])) {
        nextStart++;
      }
      while (nextStart < end && /\s/.test(normalized[nextStart])) {
        nextStart++;
      }
    }
    start = nextStart > start && nextStart < end ? nextStart : end;
  }

  return chunks;
}

export function cleanSnippet(text: string, maxLen = 220): string {
  const normalized = text
    .replace(/^[+\-•*]+\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen);
  const lastBreak = Math.max(sliced.lastIndexOf(' '), sliced.lastIndexOf(','));
  const clean = lastBreak > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastBreak) : sliced;
  return `${clean.replace(/[.,;:\s]+$/, '')}...`;
}

export function chunkExtractedPages(params: {
  pages: ExtractedPage[];
  vehicleModel: string;
  sourceFilename: string;
  chunkSize: number;
  chunkOverlap: number;
}): DocumentChunkInput[] {
  const results: DocumentChunkInput[] = [];
  let globalIndex = 0;

  for (const page of params.pages) {
    const pieces = splitTextWithOverlap(page.text, params.chunkSize, params.chunkOverlap);
    for (const content of pieces) {
      results.push({
        vehicleModel: params.vehicleModel,
        sourceFilename: params.sourceFilename,
        pageNumber: page.pageNumber,
        sectionTitle: page.sectionTitle,
        chunkIndex: globalIndex++,
        content,
      });
    }
  }

  return results;
}
