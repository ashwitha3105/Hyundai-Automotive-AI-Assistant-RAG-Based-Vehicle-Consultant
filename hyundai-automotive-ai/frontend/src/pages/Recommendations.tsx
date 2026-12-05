import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Compass, GitCompare, MessageSquare } from 'lucide-react';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Input } from '../components/common/Input';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { documentService } from '../services/documentService';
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

const QUICK_SCENARIOS = [
  {
    label: '7-Member Family SUV',
    budget: 'Under 22 Lakhs',
    familySize: '7',
    usage: 'Highway & Long-Distance Touring',
    priorities: ['Safety', 'Comfort & Space', 'Technology'],
  },
  {
    label: 'Daily City Hatchback',
    budget: 'Under 11 Lakhs',
    familySize: '4',
    usage: 'City / Daily Commute',
    priorities: ['Safety', 'Fuel Efficiency', 'Technology'],
  },
  {
    label: 'Practical Family Sedan',
    budget: 'Under 10 Lakhs',
    familySize: '5',
    usage: 'Mixed City & Highway',
    priorities: ['Fuel Efficiency', 'Luggage & Practicality', 'Comfort & Space'],
  },
];

export default function Recommendations() {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState<IndexedVehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [loadingSamples, setLoadingSamples] = useState(false);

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

  const handleLoadSamples = async () => {
    setLoadingSamples(true);
    setError('');
    try {
      await documentService.loadSamples();
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 800));
        const list = await vehicleService.listIndexedVehicles();
        if (list.length > 0) {
          setVehicles(list);
          break;
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sample Hyundai brochures.'));
    } finally {
      setLoadingSamples(false);
    }
  };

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

  const runRecommendation = async (payload: {
    budgetValue: string;
    familyValue: string;
    usageValue: string;
    priorityValues: string[];
    modelValues: string[];
  }) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await vehicleService.recommendVehicle({
        budget: payload.budgetValue.trim() || undefined,
        family_size: payload.familyValue ? Number(payload.familyValue) : undefined,
        usage: payload.usageValue,
        priorities: payload.priorityValues,
        models: payload.modelValues.length > 0 ? payload.modelValues : undefined,
      });
      setResult(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to compute recommendation.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runRecommendation({
      budgetValue: budget,
      familyValue: familySize,
      usageValue: usage,
      priorityValues: priorities,
      modelValues: selectedModels,
    });
  };

  if (loadingVehicles) {
    return <LoadingSpinner label="Loading indexed Hyundai models..." />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Find the Right Hyundai
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Match your customer's family size, driving pattern, and priorities against your uploaded brochures.
            </p>
          </div>

          {vehicles.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_SCENARIOS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setBudget(preset.budget);
                    setFamilySize(preset.familySize);
                    setUsage(preset.usage);
                    setPriorities(preset.priorities);
                    setSelectedModels([]);
                    void runRecommendation({
                      budgetValue: preset.budget,
                      familyValue: preset.familySize,
                      usageValue: preset.usage,
                      priorityValues: preset.priorities,
                      modelValues: [],
                    });
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {vehicles.length === 0 ? (
          <EmptyState
            icon={<Compass className="w-5 h-5" />}
            title="No brochures available to evaluate"
            description="Load the 4 sample Hyundai brochures or upload your own PDFs before matching customer requirements."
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
            <div className="rounded-xl bg-[#002C5F] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-sky-300">Best Brochure Match</p>
                <h3 className="text-2xl font-bold mt-1">{result.recommendedModel}</h3>
                <p className="text-xs text-slate-200 mt-1">
                  {result.is_retrieval_only ? 'Matched strictly from uploaded brochures' : result.provider_used}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {result.candidates.length >= 2 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      navigate(
                        `/compare?a=${encodeURIComponent(result.candidates[0].vehicleModel)}&b=${encodeURIComponent(result.candidates[1].vehicleModel)}`
                      )
                    }
                    className="bg-white/10 border-white/25 text-white hover:bg-white/20"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    <span>Compare Top 2</span>
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/chat?prompt=${encodeURIComponent(
                        `Explain why ${result.recommendedModel} fits a ${familySize}-person family for ${usage.toLowerCase()}.`
                      )}`
                    )
                  }
                  className="bg-white/10 border-white/25 text-white hover:bg-white/20"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask Follow-Up</span>
                </Button>
              </div>
            </div>
          )}

          {result.candidates.length > 0 && (
            <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Evaluated Models Ranking
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {result.candidates.length} models compared
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {result.candidates.map((candidate, idx) => (
                  <div key={candidate.vehicleModel} className="px-6 py-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {idx + 1}. {candidate.vehicleModel}
                      </p>
                      <span className="text-xs font-mono-num text-slate-600 tabular-nums">
                        Match Score: {candidate.score}
                      </span>
                    </div>
                    {candidate.matchedReasons.length > 0 && (
                      <p className="text-xs text-slate-700 leading-relaxed">
                        <span className="font-semibold text-emerald-700">Brochure Fit:</span>{' '}
                        {candidate.matchedReasons[0]}
                      </p>
                    )}
                    {candidate.tradeOffs.length > 0 && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        <span className="font-semibold text-amber-700">Trade-off:</span>{' '}
                        {candidate.tradeOffs[0]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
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
