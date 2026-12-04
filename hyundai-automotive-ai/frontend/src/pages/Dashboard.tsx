import { useEffect, useState } from 'react';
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
  FileText,
  CheckCircle2,
  Database,
  MessageSquare,
  Upload,
  GitCompare,
  Compass,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { RecentActivity } from '../components/dashboard/RecentActivity';
import { StatCard } from '../components/dashboard/StatCard';
import { useAuth } from '../hooks/useAuth';
import { vehicleService } from '../services/vehicleService';
import type { DashboardStats } from '../types/vehicle';
import { extractErrorMessage } from '../utils/formatResponse';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await vehicleService.getDashboardStats();
        if (active) setStats(data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard metrics.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingSpinner label="Loading workspace overview..." />;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900">
            Welcome back, {user?.full_name || 'Advisor'}
          </h2>
          <p className="text-sm text-slate-600">
            Manage Hyundai PDF brochures, verify vector indexing, and run evidence-grounded customer consultations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button variant="primary" size="sm" onClick={() => navigate('/chat')}>
            <MessageSquare className="w-4 h-4" />
            <span>Open AI Assistant</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/documents')}>
            <Upload className="w-4 h-4" />
            <span>Upload Brochure</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/compare')}>
            <GitCompare className="w-4 h-4" />
            <span>Compare</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/recommendations')}>
            <Compass className="w-4 h-4" />
            <span>Recommend</span>
          </Button>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {stats && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Total Brochures"
              value={stats.total_documents}
              detail={`${stats.failed_documents} failed`}
              icon={<FileText className="w-5 h-5" />}
            />
            <StatCard
              label="Indexed Brochures"
              value={stats.indexed_documents}
              detail="Ready for semantic search"
              icon={<CheckCircle2 className="w-5 h-5" />}
            />
            <StatCard
              label="Vector Chunks"
              value={stats.total_chunks}
              detail="Embedded brochure segments"
              icon={<Database className="w-5 h-5" />}
            />
            <StatCard
              label="Conversations"
              value={stats.total_conversations}
              detail={`${stats.total_messages} total messages`}
              icon={<MessageSquare className="w-5 h-5" />}
            />
          </div>

          <section className="rounded-xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Indexed Knowledge Distribution by Vehicle Model
                </h3>
                <p className="text-xs text-slate-500">
                  Vector chunk count stored per Hyundai model brochure
                </p>
              </div>
            </div>

            {stats.model_distribution.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Upload Hyundai PDF brochures to visualize indexed chunks by vehicle model.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.model_distribution}
                    margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="model" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#cbd5e1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="chunks" name="Indexed Chunks" fill="#002C5F" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <RecentActivity
            recentUploads={stats.recent_uploads}
            recentChats={stats.recent_chats}
          />
        </>
      )}
    </div>
  );
}
