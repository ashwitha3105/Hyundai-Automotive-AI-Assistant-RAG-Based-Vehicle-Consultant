import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { GitCompare } from 'lucide-react';
import { ComparisonTable } from '../components/chat/ComparisonTable';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { vehicleService } from '../services/vehicleService';
import type { ComparisonResponse, IndexedVehicle } from '../types/vehicle';
import { extractErrorMessage } from '../utils/formatResponse';

export default function CompareVehicles() {
  const [vehicles, setVehicles] = useState<IndexedVehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [vehicleA, setVehicleA] = useState('');
  const [vehicleB, setVehicleB] = useState('');
  const [variantA, setVariantA] = useState('');
  const [variantB, setVariantB] = useState('');
  const [highlightDifferences, setHighlightDifferences] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [result, setResult] = useState<ComparisonResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await vehicleService.listIndexedVehicles();
        if (active) {
          setVehicles(list);
          if (list.length >= 1) setVehicleA(list[0].vehicle_model);
          if (list.length >= 2) setVehicleB(list[1].vehicle_model);
          else if (list.length === 1) setVehicleB(list[0].vehicle_model);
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
  }, []);

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!vehicleA || !vehicleB) {
      setError('Please select both Vehicle A and Vehicle B.');
      return;
    }
    setComparing(true);
    try {
      const res = await vehicleService.compareVehicles({
        vehicle_a: vehicleA,
        vehicle_b: vehicleB,
        variant_a: variantA.trim() || undefined,
        variant_b: variantB.trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Vehicle comparison failed.'));
    } finally {
      setComparing(false);
    }
  };

  if (loadingVehicles) {
    return <LoadingSpinner label="Loading indexed Hyundai models..." />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Select Hyundai Vehicles &amp; Variants to Compare
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Specifications are extracted strictly from your indexed PDF brochures. Unavailable specs are marked honestly.
          </p>
        </div>

        {vehicles.length === 0 ? (
          <EmptyState
            icon={<GitCompare className="w-5 h-5" />}
            title="No indexed vehicle brochures available"
            description="Upload at least one Hyundai PDF brochure on the Brochures page to compare models or variants."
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

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={highlightDifferences}
                  onChange={(e) => setHighlightDifferences(e.target.checked)}
                  className="rounded border-slate-300 text-[#0057B8]"
                />
                <span>Highlight specification differences</span>
              </label>

              <Button type="submit" variant="primary" loading={comparing}>
                <GitCompare className="w-4 h-4" />
                <span>Compare Specifications</span>
              </Button>
            </div>
          </form>
        )}
      </section>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {result && (
        <div className="space-y-6">
          <ComparisonTable
            vehicleA={result.vehicleA}
            vehicleB={result.vehicleB}
            rows={result.rows}
            highlightDifferences={highlightDifferences}
          />

          <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-2">
              <span className="font-semibold text-slate-800">Comparison Summary</span>
              <span>
                {result.is_retrieval_only
                  ? 'Retrieval-Grounded Synthesis'
                  : result.provider_used}
              </span>
            </div>
            <div className="markdown-prose text-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.narrative}</ReactMarkdown>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
