import { useEffect, useState } from 'react';
import { Button } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { vehicleService, type RuntimeSettingsInfo } from '../services/vehicleService';
import { formatDate } from '../utils/formatDate';
import { extractErrorMessage } from '../utils/formatResponse';

export default function Settings() {
  const { user, logout } = useAuth();
  const [runtime, setRuntime] = useState<RuntimeSettingsInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const info = await vehicleService.getRuntimeSettings();
        if (active) setRuntime(info);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load workspace settings.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingSpinner label="Loading settings..." />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Authenticated Account</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Full Name</dt>
            <dd className="font-medium text-slate-900 mt-0.5">{user?.full_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Email Address</dt>
            <dd className="font-medium text-slate-900 mt-0.5">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Member Since</dt>
            <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
              {user ? formatDate(user.created_at) : '—'}
            </dd>
          </div>
        </dl>
        <div className="pt-2">
          <Button variant="outline" onClick={logout}>
            Sign Out
          </Button>
        </div>
      </section>

      {runtime && (
        <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">RAG &amp; Vector Pipeline Configuration</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configured through server environment variables (.env).
            </p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Active LLM Provider</dt>
              <dd className="font-mono-num text-slate-900 mt-0.5">{runtime.llm_provider}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Ollama Model / Base URL</dt>
              <dd className="font-mono-num text-slate-900 mt-0.5">
                {runtime.ollama_model} · {runtime.ollama_base_url}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Chunk Size / Overlap</dt>
              <dd className="font-mono-num text-slate-900 mt-0.5">
                {runtime.chunk_size} chars / {runtime.chunk_overlap} overlap
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Retrieval Top-K / Min Score</dt>
              <dd className="font-mono-num text-slate-900 mt-0.5">
                Top {runtime.retrieval_top_k} · Threshold {runtime.retrieval_min_score}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Max PDF Upload Size</dt>
              <dd className="font-mono-num text-slate-900 mt-0.5">{runtime.max_upload_mb} MB</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Total Uploaded Brochures</dt>
              <dd className="font-mono-num text-slate-900 mt-0.5">{runtime.indexed_documents}</dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
}
