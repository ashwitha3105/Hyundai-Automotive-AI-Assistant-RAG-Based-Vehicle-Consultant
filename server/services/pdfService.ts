import fs from 'node:fs/promises';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface ExtractedPage {
  pageNumber: number;
  text: string;
  sectionTitle: string;
}

const KNOWN_HYUNDAI_MODELS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\balcazar\b/i, canonical: 'Hyundai Alcazar' },
  { pattern: /\bcreta\s*n\s*line\b/i, canonical: 'Hyundai Creta N Line' },
  { pattern: /\bcreta\s*electric\b/i, canonical: 'Hyundai Creta Electric' },
  { pattern: /\bcreta\b/i, canonical: 'Hyundai Creta' },
  { pattern: /\bi20\s*n\s*line\b/i, canonical: 'Hyundai i20 N Line' },
  { pattern: /\bi20\b/i, canonical: 'Hyundai i20' },
  { pattern: /\bgrand\s*i10\s*nios\b/i, canonical: 'Hyundai Grand i10 Nios' },
  { pattern: /\baura\b/i, canonical: 'Hyundai Aura' },
  { pattern: /\bvenue\s*n\s*line\b/i, canonical: 'Hyundai Venue N Line' },
  { pattern: /\bvenue\b/i, canonical: 'Hyundai Venue' },
  { pattern: /\bverna\b/i, canonical: 'Hyundai Verna' },
  { pattern: /\bexter\b/i, canonical: 'Hyundai Exter' },
  { pattern: /\btucson\b/i, canonical: 'Hyundai Tucson' },
  { pattern: /\bioniq\s*5\b/i, canonical: 'Hyundai Ioniq 5' },
  { pattern: /\bioniq\s*6\b/i, canonical: 'Hyundai Ioniq 6' },
  { pattern: /\bkona\b/i, canonical: 'Hyundai Kona Electric' },
  { pattern: /\bsanta\s*fe\b/i, canonical: 'Hyundai Santa Fe' },
  { pattern: /\bpalisade\b/i, canonical: 'Hyundai Palisade' },
  { pattern: /\bveloster\b/i, canonical: 'Hyundai Veloster' },
  { pattern: /\belantra\b/i, canonical: 'Hyundai Elantra' },
  { pattern: /\bsonate?\b/i, canonical: 'Hyundai Sonata' },
];

const SECTION_KEYWORDS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bengine\s*(?:&|and)?\s*performance\b|\bpowertrain\b|\bdisplacement\b|\btorque\b/i, label: 'Engine Specifications' },
  { pattern: /\btransmission\b|\bgearbox\b|\bdct\b|\bivt\b/i, label: 'Transmission & Drivetrain' },
  { pattern: /\bsafety\b|\badas\b|\bairbag\b|\babs\b|\besc\b|\bncap\b/i, label: 'Safety & ADAS' },
  { pattern: /\bexterior\b|\bdesign\b|\bheadlamp\b|\balloy\s*wheel\b|\bgrille\b/i, label: 'Exterior Features' },
  { pattern: /\binterior\b|\bcabin\b|\bupholstery\b|\bseating\b|\bcockpit\b/i, label: 'Interior & Seating' },
  { pattern: /\bcomfort\b|\bconvenience\b|\bventilated\b|\bsunroof\b|\bclimate\b/i, label: 'Comfort & Convenience' },
  { pattern: /\btechnology\b|\binfotainment\b|\bbluelink\b|\bconnectivity\b|\bcluster\b|\bbose\b/i, label: 'Technology & Connectivity' },
  { pattern: /\bdimension\b|\bwheelbase\b|\bground\s*clearance\b|\bboot\s*space\b/i, label: 'Dimensions & Capacity' },
  { pattern: /\bvariant\b|\btrim\b|\bfeature\s*matrix\b|\bexecutive\b|\bprestige\b|\bplatinum\b|\bsignature\b|\basta\b|\bsportz\b|\bsx\(o\)\b/i, label: 'Variants & Trims' },
  { pattern: /\bcolor\b|\bcolour\b|\bwarranty\b/i, label: 'Colors & Ownership' },
];

export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, ' ')
    .replace(/-\s*\n\s*/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function detectSectionTitle(text: string): string {
  const head = text.slice(0, 600);
  for (const item of SECTION_KEYWORDS) {
    if (item.pattern.test(head)) {
      return item.label;
    }
  }
  for (const item of SECTION_KEYWORDS) {
    if (item.pattern.test(text)) {
      return item.label;
    }
  }
  return 'General Overview';
}

export function detectVehicleModel(filename: string, sampleText: string): string {
  const normalizedFilename = filename.replace(/[_-]+/g, ' ');
  for (const { pattern, canonical } of KNOWN_HYUNDAI_MODELS) {
    if (pattern.test(normalizedFilename)) {
      return canonical;
    }
  }
  const combined = `${normalizedFilename}\n${sampleText.slice(0, 4000).replace(/[_-]+/g, ' ')}`;
  for (const { pattern, canonical } of KNOWN_HYUNDAI_MODELS) {
    if (pattern.test(combined)) {
      return canonical;
    }
  }
  return 'Hyundai Vehicle (Unspecified Model)';
}

export async function extractPdfPages(filePath: string): Promise<ExtractedPage[]> {
  const fileBuffer = await fs.readFile(filePath);
  const data = new Uint8Array(fileBuffer);

  const loadingTask = pdfjsLib.getDocument({
    data,
    verbosity: 0,
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const pages: ExtractedPage[] = [];

  try {
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();

      let lastY: number | null = null;
      const lines: string[] = [];
      let currentLine: string[] = [];

      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        const str = item.str;
        const transform = 'transform' in item && Array.isArray(item.transform) ? item.transform : null;
        const y = transform ? Number(transform[5]) : null;

        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.length > 0) {
            lines.push(currentLine.join(' ').trim());
            currentLine = [];
          }
        }
        if (str.trim().length > 0) {
          currentLine.push(str);
        }
        if (y !== null) {
          lastY = y;
        }
      }
      if (currentLine.length > 0) {
        lines.push(currentLine.join(' ').trim());
      }

      const cleaned = cleanExtractedText(lines.join('\n'));
      if (cleaned.length > 0) {
        pages.push({
          pageNumber: pageNum,
          text: cleaned,
          sectionTitle: detectSectionTitle(cleaned),
        });
      }
    }
  } finally {
    await pdfDoc.cleanup();
  }

  return pages;
}
