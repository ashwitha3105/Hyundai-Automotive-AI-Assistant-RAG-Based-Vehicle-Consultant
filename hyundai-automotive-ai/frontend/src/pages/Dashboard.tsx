import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  ArrowUpRight,
  BookOpen,
  Box,
  Compass,
  GitCompare,
  MessageSquare,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { RecentActivity } from '../components/dashboard/RecentActivity';
import { HyundaiCar3DViewer } from '../components/three/HyundaiCar3DViewer';
import { useAuth } from '../hooks/useAuth';
import { documentService } from '../services/documentService';
import { vehicleService } from '../services/vehicleService';
import type { DashboardStats } from '../types/vehicle';
import { DEFAULT_CAR_MODELS } from '../utils/car3dSpecs';
import { extractErrorMessage } from '../utils/formatResponse';

const CUSTOMER_QUESTIONS = [
  {
    label: 'Alcazar features & equipment',
    detail: 'Exterior, interior, comfort, safety, and powertrain overview',
    prompt: 'List all features of the Hyundai Alcazar.',
  },
  {
    label: 'Alcazar vs Creta comparison',
    detail: 'Dimensions, seating layout, engines, and ADAS differences',
    prompt: 'Compare Hyundai Alcazar and Hyundai Creta.',
  },
  {
    label: 'Alcazar trim differences',
    detail: 'Executive, Prestige, Platinum, and Signature variant highlights',
    prompt: 'Compare the different Hyundai Alcazar variants.',
  },
  {
    label: 'i20 vs Aura for a small family',
    detail: 'Cabin space, luggage room, and daily commute trade-offs',
    prompt: 'Should I choose Hyundai i20 or Hyundai Aura for my family?',
  },
  {
    label: 'Best option for a 7-member family',
    detail: 'Three-row seating capacity and passenger safety check',
    prompt: 'Which Hyundai vehicle is best for a 7 member family?',
  },
];

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [active3DModel, setActive3DModel] = useState<string>(DEFAULT_CAR_MODELS[0].displayName);
  const [loading, setLoading] = useState(true);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    try {
      const data = await vehicleService.getDashboardStats();
      setStats(data);
      if (data.model_distribution.length > 0) {
        setActive3DModel((prev) =>
          data.model_distribution.some((m) => m.model === prev)
            ? prev
            : data.model_distribution[0].model
        );
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load showroom overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleLoadSamplesInline = async () => {
    setLoadingSamples(true);
    setError('');
    try {
      await documentService.loadSamples();
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 800));
        const next = await vehicleService.getDashboardStats();
        setStats(next);
        if (next.indexed_documents > 0) break;
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sample Hyundai brochures.'));
    } finally {
      setLoadingSamples(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading showroom overview..." />;
  }

  const firstName = user?.full_name?.split(' ')[0] || 'there';
  const hasIndexed = Boolean(stats && stats.indexed_documents > 0);
  const available3DModels =
    stats && stats.model_distribution.length > 0
      ? stats.model_distribution.map((m) => m.model)
      : DEFAULT_CAR_MODELS.map((m) => m.displayName);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-[#061224] via-[#0a1d38] to-[#002C5F] border border-slate-800 p-5 sm:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-4 flex flex-col justify-between gap-5 text-white">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Interactive 3D Showroom
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Good to see you, {firstName}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Spin 3D Hyundai models in custom exterior finishes while answering customer trim, safety, and comparison questions backed directly by official brochure pages.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {!hasIndexed ? (
                <Button
                  variant="primary"
                  size="sm"
                  loading={loadingSamples}
                  onClick={() => void handleLoadSamplesInline()}
                  className="bg-[#0057B8] hover:bg-[#0267d6]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Load 4 Sample Brochures</span>
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/chat?prompt=${encodeURIComponent(
                        `Summarize key features and trims of ${active3DModel}.`
                      )}`
                    )
                  }
                  className="bg-[#0057B8] hover:bg-[#0267d6]"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Ask About {active3DModel.replace('Hyundai ', '')}</span>
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/models')}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20"
              >
                <Box className="w-4 h-4" />
                <span>Full Model Specs</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-white/10 text-xs text-slate-300">
              <button
                type="button"
                onClick={() => navigate('/compare')}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
              >
                <GitCompare className="w-3.5 h-3.5 text-sky-300" />
                <span>Side-by-Side Compare</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/recommendations')}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-sky-300" />
                <span>Vehicle Finder</span>
              </button>
            </div>
          </div>
        </div>

        <div className="xl:col-span-8">
          <HyundaiCar3DViewer
            availableModels={available3DModels}
            activeModel={active3DModel}
            onSelectModel={setActive3DModel}
            heightClass="h-[340px] sm:h-[390px]"
          />
        </div>
      </section>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {stats && (
        <>
          <div className="rounded-xl bg-white border border-slate-200 grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5 space-y-1">
              <p className="text-xs font-medium text-slate-500">Brochures Uploaded</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total_documents}</p>
              <p className="text-xs text-slate-500">
                {stats.failed_documents === 0 ? 'All uploads healthy' : `${stats.failed_documents} failed`}
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs font-medium text-slate-500">Ready for Search</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.indexed_documents}</p>
              <p className="text-xs text-slate-500">Models available in chat</p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs font-medium text-slate-500">Indexed Sections</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total_chunks}</p>
              <p className="text-xs text-slate-500">Searchable brochure passages</p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-xs font-medium text-slate-500">Consultations</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total_conversations}</p>
              <p className="text-xs text-slate-500 tabular-nums">{stats.total_messages} messages saved</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Brochure Coverage by Model
                </h3>
                <p className="text-xs text-slate-500">
                  Indexed brochure sections currently searchable per Hyundai vehicle
                </p>
              </div>

              {stats.model_distribution.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm text-slate-500">
                    No brochures indexed yet. Upload a Hyundai PDF or load the 4 sample brochures to start querying specs.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={loadingSamples}
                    onClick={() => void handleLoadSamplesInline()}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Load Sample Brochures</span>
                  </Button>
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.model_distribution}
                      margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
                    >
                      <CartesianGrid vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="model" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} axisLine={false} tickLine={false} />
                      <Tooltip
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="chunks" name="Sections Indexed" fill="#002C5F" radius={[5, 5, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="lg:col-span-5 rounded-xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Common Showroom Questions</h3>
                  <p className="text-xs text-slate-500">One click to open in Advisor Chat</p>
                </div>
                {stats.indexed_documents === 0 && (
                  <button
                    type="button"
                    onClick={() => void handleLoadSamplesInline()}
                    className="text-xs font-medium text-[#0057B8] hover:underline shrink-0 cursor-pointer"
                  >
                    Load samples
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {CUSTOMER_QUESTIONS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => navigate(`/chat?prompt=${encodeURIComponent(item.prompt)}`)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.label}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{item.detail}</p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          </div>

          <RecentActivity
            recentUploads={stats.recent_uploads}
            recentChats={stats.recent_chats}
          />
        </>
      )}
    </div>
  );
}
