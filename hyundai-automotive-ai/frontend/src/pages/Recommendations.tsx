import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Compass } from 'lucide-react';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Input } from '../components/common/Input';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { vehicleService } from '../services/vehicleService';
import type { IndexedVehicle, RecommendationResponse } from '../types/vehicle';
import { extractErrorMessage } from '../utils/formatResponse';

const PRIORITY_OPTIONS = [
  'Safety',
  'Comfort & Space',
  'Technology',
  'Fuel Efficiency',
  'Performance',
  'Luggage & Practicality',
];

export default function Recommendations() {
  const [vehicles, setVehicles] = useState<IndexedVehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);

  const [budget, setBudget] = useState('');
  const [familySize, setFamilySize] = useState('5');
  const [usage, setUsage] = useState('Mixed City & Highway');
  const [priorities, setPriorities] = useState<string[]>(['Safety', 'Comfort & Space']);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<RecommendationResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await vehicleService.listIndexedVehicles();
        if (active) setVehicles(list);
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

  const togglePriority = (item: string) => {
    setPriorities((prev) =>
      prev.includes(item) ? prev.filter((p) => p !== item) : [...prev, item]
    );
  };

  const toggleModel = (model: string) => {
    setSelectedModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await vehicleService.recommendVehicle({
        budget: budget.trim() || undefined,
        family_size: familySize ? Number(familySize) : undefined,
        usage,
        priorities,
        models: selectedModels.length > 0 ? selectedModels : undefined,
      });
      setResult(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to compute recommendation.'));
    } finally {
      setSubmitting(false);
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
            Evidence-Based Vehicle Recommendation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Evaluate your indexed Hyundai brochures against family size, usage pattern, budget notes, and priorities.
          </p>
        </div>

        {vehicles.length === 0 ? (
          <EmptyState
            icon={<Compass className="w-5 h-5" />}
            title="No brochures available to evaluate"
            description="Upload Hyundai PDF brochures on the Brochures page before generating a recommendation."
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Target Budget (Optional)"
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. Under 15 Lakhs"
              />
              <Input
                label="Family / Passenger Size"
                type="number"
                min={1}
                max={9}
                value={familySize}
                onChange={(e) => setFamilySize(e.target.value)}
              />
              <div className="space-y-1.5">
                <label htmlFor="rec-usage-select" className="block text-sm font-medium text-slate-700">
                  Primary Usage
                </label>
                <select
                  id="rec-usage-select"
                  value={usage}
                  onChange={(e) => setUsage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#0057B8]"
                >
                  <option value="City / Daily Commute">City / Daily Commute</option>
                  <option value="Highway & Long-Distance Touring">Highway &amp; Long-Distance Touring</option>
                  <option value="Mixed City & Highway">Mixed City &amp; Highway</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">Customer Priorities</p>
              <div className="flex flex-wrap gap-2">
                {PRIORITY_OPTIONS.map((opt) => {
                  const selected = priorities.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => togglePriority(opt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#002C5F] text-white border-[#002C5F]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Candidate Models (Leave unselected to evaluate all indexed brochures)
              </p>
              <div className="flex flex-wrap gap-2">
                {vehicles.map((v) => {
                  const selected = selectedModels.includes(v.vehicle_model);
                  return (
                    <button
                      key={v.vehicle_model}
                      type="button"
                      onClick={() => toggleModel(v.vehicle_model)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0057B8] text-white border-[#0057B8]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {v.vehicle_model}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" loading={submitting}>
                <Compass className="w-4 h-4" />
                <span>Generate Evidence-Based Recommendation</span>
              </Button>
            </div>
          </form>
        )}
      </section>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {result && (
        <div className="space-y-4">
          {result.recommendedModel && (
            <div className="rounded-xl bg-[#002C5F] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-sky-300">Top Brochure-Matched Vehicle</p>
                <h3 className="text-2xl font-bold mt-1">{result.recommendedModel}</h3>
              </div>
              <span className="text-xs text-slate-200">
                {result.is_retrieval_only ? 'Retrieval-Grounded Analysis' : result.provider_used}
              </span>
            </div>
          )}

          <section className="rounded-xl bg-white border border-slate-200 p-6">
            <div className="markdown-prose text-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.narrative}</ReactMarkdown>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
