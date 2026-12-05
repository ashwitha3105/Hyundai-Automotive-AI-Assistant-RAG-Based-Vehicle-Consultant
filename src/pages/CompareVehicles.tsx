import React, { useCallback, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  BookOpen,
  GitCompare,
  MessageSquare,
} from 'lucide-react';
import { ComparisonTable } from '../components/chat/ComparisonTable';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { documentService } from '../services/documentService';
import { vehicleService } from '../services/vehicleService';
import type { ComparisonResponse, IndexedVehicle } from '../types/vehicle';
import { extractErrorMessage } from '../utils/formatResponse';

const QUICK_COMPARE_PAIRS: Array<[string, string]> = [
  ['Hyundai Alcazar', 'Hyundai Creta'],
  ['Hyundai i20', 'Hyundai Aura'],
  ['Hyundai Creta', 'Hyundai i20'],
];

export default function CompareVehicles() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [vehicles, setVehicles] = useState<IndexedVehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [vehicleA, setVehicleA] = useState('');
  const [vehicleB, setVehicleB] = useState('');
  const [variantA, setVariantA] = useState('');
  const [variantB, setVariantB] = useState('');
  const [highlightDifferences, setHighlightDifferences] = useState(true);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [result, setResult] = useState<ComparisonResponse | null>(null);
  const [error, setError] = useState('');

  const runComparison = useCallback(
    async (a: string, b: string, vA = '', vB = '') => {
      if (!a || !b) return;
      setError('');
      setComparing(true);
      try {
        const res = await vehicleService.compareVehicles({
          vehicle_a: a,
          vehicle_b: b,
          variant_a: vA.trim() || undefined,
          variant_b: vB.trim() || undefined,
        });
        setResult(res);
      } catch (err) {
        setError(extractErrorMessage(err, 'Vehicle comparison failed.'));
      } finally {
        setComparing(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await vehicleService.listIndexedVehicles();
        if (!active) return;
        setVehicles(list);
        const paramA = searchParams.get('a');
        const paramB = searchParams.get('b');
        const names = list.map((v) => v.vehicle_model);

        const initialA =
          paramA && names.includes(paramA) ? paramA : list[0]?.vehicle_model || '';
        const initialB =
          paramB && names.includes(paramB)
            ? paramB
            : list[1]?.vehicle_model || list[0]?.vehicle_model || '';

        setVehicleA(initialA);
        setVehicleB(initialB);

        if (paramA && paramB && names.includes(paramA) && names.includes(paramB)) {
          void runComparison(paramA, paramB);
        }
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load indexed vehicles.'));
      } finally {
        if (active) setLoadingVehicles(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [searchParams, runComparison]);

  const handleLoadSamples = async () => {
    setLoadingSamples(true);
    setError('');
    try {
      await documentService.loadSamples();
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 800));
        const list = await vehicleService.listIndexedVehicles();
        if (list.length >= 2) {
          setVehicles(list);
          setVehicleA(list[0].vehicle_model);
          setVehicleB(list[1].vehicle_model);
          break;
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sample Hyundai brochures.'));
    } finally {
      setLoadingSamples(false);
    }
  };

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleA || !vehicleB) {
      setError('Please select both Vehicle A and Vehicle B.');
      return;
    }
    await runComparison(vehicleA, vehicleB, variantA, variantB);
  };

  const handleSwap = () => {
    setVehicleA(vehicleB);
    setVehicleB(vehicleA);
    setVariantA(variantB);
    setVariantB(variantA);
  };

  if (loadingVehicles) {
    return <LoadingSpinner label="Loading indexed Hyundai models..." />;
  }

  const availableNames = new Set(vehicles.map((v) => v.vehicle_model));
  const availablePresets = QUICK_COMPARE_PAIRS.filter(
    ([a, b]) => availableNames.has(a) && availableNames.has(b)
  );

  const displayedRows = result
    ? onlyDifferences
      ? result.rows.filter((r) => r.differs)
      : result.rows
    : [];

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Select Hyundai Vehicles &amp; Variants to Compare
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Specifications are extracted strictly from your indexed PDF brochures. Unavailable specs are marked honestly.
            </p>
          </div>

          {availablePresets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {availablePresets.map(([a, b]) => (
                <button
                  key={`${a}-${b}`}
                  type="button"
                  onClick={() => {
                    setVehicleA(a);
                    setVehicleB(b);
                    setVariantA('');
                    setVariantB('');
                    void runComparison(a, b);
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                >
                  {a.replace('Hyundai ', '')} vs {b.replace('Hyundai ', '')}
                </button>
              ))}
            </div>
          )}
        </div>

        {vehicles.length === 0 ? (
          <EmptyState
            icon={<GitCompare className="w-5 h-5" />}
            title="No indexed vehicle brochures available"
            description="Load the 4 sample Hyundai brochures or upload PDFs on the Brochures page to compare models or variants."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  variant="primary"
                  size="sm"
                  loading={loadingSamples}
                  onClick={() => void handleLoadSamples()}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Load Sample Brochures</span>
                </Button>
                <Button variant="outline" size="sm" onClick={() => navigate('/documents')}>
                  <span>Open Brochures</span>
                </Button>
              </div>
            }
          />
        ) : (
          <form onSubmit={handleCompare} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
              <div className="space-y-3">
                <div>
                  <label htmlFor="compare-vehicle-a" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Vehicle A
                  </label>
                  <select
                    id="compare-vehicle-a"
                    value={vehicleA}
                    onChange={(e) => setVehicleA(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#0057B8]"
                  >
                    {vehicles.map((v) => (
                      <option key={v.vehicle_model} value={v.vehicle_model}>
                        {v.vehicle_model} ({v.document_count} brochure)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="compare-variant-a" className="block text-xs font-medium text-slate-600 mb-1.5">
                    Variant / Trim Filter (Optional)
                  </label>
                  <input
                    id="compare-variant-a"
                    type="text"
                    value={variantA}
                    onChange={(e) => setVariantA(e.target.value)}
                    placeholder="e.g. Prestige, SX(O), Signature"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0057B8]"
                  />
                </div>
              </div>

              <div className="space-y-3 md:border-l md:border-slate-200 md:pl-6">
                <div>
                  <label htmlFor="compare-vehicle-b" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Vehicle B
                  </label>
                  <select
                    id="compare-vehicle-b"
                    value={vehicleB}
                    onChange={(e) => setVehicleB(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#0057B8]"
                  >
                    {vehicles.map((v) => (
                      <option key={v.vehicle_model} value={v.vehicle_model}>
                        {v.vehicle_model} ({v.document_count} brochure)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="compare-variant-b" className="block text-xs font-medium text-slate-600 mb-1.5">
                    Variant / Trim Filter (Optional)
                  </label>
                  <input
                    id="compare-variant-b"
                    type="text"
                    value={variantB}
                    onChange={(e) => setVariantB(e.target.value)}
                    placeholder="e.g. Platinum, Asta, Sportz"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0057B8]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={highlightDifferences}
                    onChange={(e) => setHighlightDifferences(e.target.checked)}
                    className="rounded border-slate-300 text-[#0057B8]"
                  />
                  <span>Highlight differences</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyDifferences}
                    onChange={(e) => setOnlyDifferences(e.target.checked)}
                    className="rounded border-slate-300 text-[#0057B8]"
                  />
                  <span>Show only differing specs</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleSwap}>
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Swap</span>
                </Button>

                <Button type="submit" variant="primary" loading={comparing}>
                  <GitCompare className="w-4 h-4" />
                  <span>Compare Specifications</span>
                </Button>
              </div>
            </div>
          </form>
        )}
      </section>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {result && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Showing {displayedRows.length} of {result.rows.length} brochure specification categories
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                navigate(
                  `/chat?prompt=${encodeURIComponent(
                    `Compare ${result.vehicleA} and ${result.vehicleB} for a customer deciding between them.`
                  )}`
                )
              }
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Discuss in Chat</span>
            </Button>
          </div>

          <ComparisonTable
            vehicleA={result.vehicleA}
            vehicleB={result.vehicleB}
            rows={displayedRows}
            highlightDifferences={highlightDifferences}
          />

          {!result.is_retrieval_only && result.narrative && (
            <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-2">
                <span className="font-semibold text-slate-800">Comparison Notes</span>
                <span>{result.provider_used}</span>
              </div>
              <div className="markdown-prose text-sm">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.narrative}</ReactMarkdown>
              </div>
            </section>
          )}

          {result.sources && result.sources.length > 0 && (
            <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-800">Verified Brochure Sources</span>
                <span>{result.sources.length} page references</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {result.sources.map((src, idx) => (
                  <div
                    key={`${src.filename}-${src.pageNumber}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#002C5F] truncate">
                        {src.filename}
                      </span>
                      <span className="text-[11px] font-medium text-slate-600 shrink-0 tabular-nums">
                        Page {src.pageNumber}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {src.vehicleModel} · {src.sectionTitle}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
