import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePdfUpload } from './fileValidation.ts';
import { chunkExtractedPages, cleanSnippet, splitTextWithOverlap } from './textChunking.ts';
import { computeLocalEmbedding, cosineSimilarity } from './embeddingService.ts';
import { routeAutomotiveIntent } from './intentRouter.ts';
import { buildVariantComparison, buildVehicleComparison } from './comparisonService.ts';
import { evaluateVehicleRecommendation } from './recommendationService.ts';
import { detectVehicleModel } from './pdfService.ts';
import type { RetrievedChunk } from './vectorStore.ts';

test('validatePdfUpload rejects non-PDF and corrupted buffers, accepts valid PDF structure', () => {
  const badExt = validatePdfUpload({
    originalname: 'notes.txt',
    mimetype: 'text/plain',
    size: 100,
    buffer: Buffer.from('hello'),
  });
  assert.equal(badExt.valid, false);

  const fakePdf = validatePdfUpload({
    originalname: 'fake.pdf',
    mimetype: 'application/pdf',
    size: 20,
    buffer: Buffer.from('not actually a pdf'),
  });
  assert.equal(fakePdf.valid, false);

  const validBytes = Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF'
  );
  const goodPdf = validatePdfUpload({
    originalname: '../Hyundai Alcazar Brochure.pdf',
    mimetype: 'application/pdf',
    size: validBytes.length,
    buffer: validBytes,
  });
  assert.equal(goodPdf.valid, true);
  assert.equal(goodPdf.sanitizedFilename, 'Hyundai_Alcazar_Brochure.pdf');
});

test('splitTextWithOverlap and chunkExtractedPages preserve page and section metadata', () => {
  const longText = Array.from({ length: 12 }, (_, i) => `Sentence number ${i + 1} describes safety features.`).join(' ');
  const pieces = splitTextWithOverlap(longText, 180, 40);
  assert.ok(pieces.length >= 2);
  // Overlap rewind should snap to a full word boundary rather than cutting mid-word
  for (const piece of pieces) {
    const firstToken = piece.split(/\s+/)[0];
    assert.ok(
      ['Sentence', 'number', 'describes', 'safety', 'features.'].includes(firstToken) || /^\d+$/.test(firstToken),
      `Expected whole-word chunk start, got: ${piece.slice(0, 24)}`
    );
  }
  assert.equal(cleanSnippet('Bose 8-speaker premium sound system', 20), 'Bose 8-speaker...');

  const chunks = chunkExtractedPages({
    pages: [{ pageNumber: 4, text: longText, sectionTitle: 'Safety & ADAS' }],
    vehicleModel: 'Hyundai Alcazar',
    sourceFilename: 'alcazar.pdf',
    chunkSize: 180,
    chunkOverlap: 40,
  });
  assert.equal(chunks[0].pageNumber, 4);
  assert.equal(chunks[0].sectionTitle, 'Safety & ADAS');
  assert.equal(chunks[0].vehicleModel, 'Hyundai Alcazar');
});

test('computeLocalEmbedding assigns higher cosine similarity to semantically related automotive queries', () => {
  const engineChunk = computeLocalEmbedding('1.5 l Turbo GDi petrol engine produces 160 PS power and 253 Nm torque with 7-speed DCT gearbox');
  const safetyChunk = computeLocalEmbedding('6 airbags, electronic stability control, ADAS level 2 and hill start assist');

  const queryPower = computeLocalEmbedding('What is the engine horsepower and transmission?');
  const querySafety = computeLocalEmbedding('How many airbags and ADAS safety systems are included?');

  assert.ok(cosineSimilarity(queryPower, engineChunk) > cosineSimilarity(queryPower, safetyChunk));
  assert.ok(cosineSimilarity(querySafety, safetyChunk) > cosineSimilarity(querySafety, engineChunk));
});

test('routeAutomotiveIntent classifies all core assessment intents accurately', () => {
  const case1 = routeAutomotiveIntent('List all features of Hyundai Alcazar.');
  assert.equal(case1.intent, 'vehicle_feature_query');
  assert.deepEqual(case1.models, ['Hyundai Alcazar']);

  const case2 = routeAutomotiveIntent('Compare Hyundai Alcazar and Hyundai Creta.');
  assert.equal(case2.intent, 'vehicle_comparison');
  assert.deepEqual(case2.models, ['Hyundai Alcazar', 'Hyundai Creta']);

  const case3 = routeAutomotiveIntent('Compare the different Hyundai Alcazar variants.');
  assert.equal(case3.intent, 'variant_comparison');
  assert.deepEqual(case3.models, ['Hyundai Alcazar']);

  const case4 = routeAutomotiveIntent('Should I choose Hyundai i20 or Hyundai Aura?');
  assert.equal(case4.intent, 'recommendation');
  assert.deepEqual(case4.models, ['Hyundai i20', 'Hyundai Aura']);

  const case5 = routeAutomotiveIntent('Which Hyundai vehicle is best for a 7 member family?');
  assert.equal(case5.intent, 'recommendation');
  assert.equal(case5.requirements.familySize, 7);

  const offTopic = routeAutomotiveIntent('What is the weather forecast tomorrow?');
  assert.equal(offTopic.intent, 'unsupported_or_unrelated');
});

test('buildVehicleComparison marks missing brochure fields honestly without fabricating values', () => {
  const chunksA: RetrievedChunk[] = [
    {
      id: 1,
      documentId: 10,
      vehicleModel: 'Hyundai Alcazar',
      sourceFilename: 'alcazar.pdf',
      pageNumber: 5,
      sectionTitle: 'Engine Specifications',
      chunkIndex: 0,
      content: '1.5 l Turbo GDi petrol engine with 7-speed DCT transmission. 6-seater and 7-seater configurations.',
      score: 0.85,
    },
  ];
  const chunksB: RetrievedChunk[] = [];

  const comparison = buildVehicleComparison({
    vehicleA: 'Hyundai Alcazar',
    vehicleB: 'Hyundai Creta',
    chunksA,
    chunksB,
  });

  const engineRow = comparison.rows.find((r) => r.category === 'Engine');
  assert.ok(engineRow);
  assert.match(engineRow.vehicleAValue, /Turbo GDi/i);
  assert.equal(engineRow.vehicleBValue, 'Not specified in uploaded brochures');
});

test('buildVariantComparison and evaluateVehicleRecommendation work strictly from retrieved chunks', () => {
  const chunks: RetrievedChunk[] = [
    {
      id: 2,
      documentId: 11,
      vehicleModel: 'Hyundai Alcazar',
      sourceFilename: 'alcazar.pdf',
      pageNumber: 8,
      sectionTitle: 'Variants & Trims',
      chunkIndex: 1,
      content: 'Prestige variant includes 6 airbags and panoramic sunroof. Signature variant adds ventilated seats and ADAS.',
      score: 0.9,
    },
  ];

  const variantTable = buildVariantComparison({
    vehicleModel: 'Hyundai Alcazar',
    chunks,
  });
  assert.match(variantTable, /Prestige/);
  assert.match(variantTable, /Signature/);

  const map = new Map<string, RetrievedChunk[]>();
  map.set('Hyundai Alcazar', chunks);
  const rec = evaluateVehicleRecommendation({
    requirements: { priorities: ['Safety', 'Comfort & Space'] },
    chunksByModel: map,
  });
  assert.equal(rec.recommendedModel, 'Hyundai Alcazar');
  assert.ok(rec.missingRequirements.includes('target budget'));
});

test('detectVehicleModel identifies canonical Hyundai models', () => {
  assert.equal(detectVehicleModel('brochure_creta_2025.pdf', ''), 'Hyundai Creta');
  assert.equal(detectVehicleModel('upload.pdf', 'Welcome to the new Hyundai Aura brochure'), 'Hyundai Aura');
});

test('bundled sample Hyundai PDF brochures exist, pass validation, and extract pages', async () => {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const { extractPdfPages } = await import('./pdfService.ts');
  const sampleDir = path.resolve(process.cwd(), 'sample_documents');
  const files = (await fs.readdir(sampleDir)).filter((f) => f.endsWith('.pdf')).sort();
  assert.deepEqual(files, [
    'Hyundai_Alcazar_Brochure.pdf',
    'Hyundai_Aura_Brochure.pdf',
    'Hyundai_Creta_Brochure.pdf',
    'Hyundai_i20_Brochure.pdf',
  ]);
  for (const file of files) {
    const buf = await fs.readFile(path.join(sampleDir, file));
    const check = validatePdfUpload({
      originalname: file,
      mimetype: 'application/pdf',
      size: buf.length,
      buffer: buf,
    });
    assert.equal(check.valid, true, `${file} failed validation`);
    const pages = await extractPdfPages(path.join(sampleDir, file));
    assert.ok(pages.length >= 2, `${file} should have at least 2 extracted pages`);
  }
});
