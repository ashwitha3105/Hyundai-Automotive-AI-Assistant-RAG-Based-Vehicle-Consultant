import { useCallback, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CarFront,
  GitCompare,
  MessageSquare,
} from 'lucide-react';
import { SourceReference } from '../components/chat/SourceReference';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { HyundaiCar3DViewer } from '../components/three/HyundaiCar3DViewer';
import { documentService } from '../services/documentService';
import { vehicleService } from '../services/vehicleService';
import type { IndexedVehicle, VehicleFeatureSummaryResponse } from '../types/vehicle';
import { formatDate } from '../utils/formatDate';
import { extractErrorMessage } from '../utils/formatResponse';

export default function Models() {
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState<IndexedVehicle[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [featureData, setFeatureData] = useState<VehicleFeatureSummaryResponse | null>(null);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [loadingFeatures, setLoadingFeatures] = useState(false);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [error, setError] = useState('');

  const loadVehicles = useCallback(async () => {
    try {
      const list = await vehicleService.listIndexedVehicles();
      setVehicles(list);
      setSelectedModel((prev) => {
        if (prev && list.some((v) => v.vehicle_model === prev)) return prev;
        return list[0]?.vehicle_model || '';
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load indexed Hyundai models.'));
    } finally {
      setLoadingVehicles(false);
    }
  }, []);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  useEffect(() => {
    if (!selectedModel) {
      setFeatureData(null);
      return;
    }
    let active = true;
    setLoadingFeatures(true);
    setError('');
    (async () => {
      try {
        const res = await vehicleService.getVehicleFeatures(selectedModel);
        if (active) setFeatureData(res);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, `Failed to load brochure sheet for ${selectedModel}.`));
      } finally {
        if (active) setLoadingFeatures(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedModel]);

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
          setSelectedModel(list[0].vehicle_model);
          break;
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sample Hyundai brochures.'));
    } finally {
      setLoadingSamples(false);
    }
  };

  if (loadingVehicles) {
    return <LoadingSpinner label="Loading Hyundai 3D showroom..." />;
  }

  const activeVehicle = vehicles.find((v) => v.vehicle_model === selectedModel);

  return (
    <div className="space-y-6">
      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      {vehicles.length === 0 ? (
        <div className="space-y-6">
          <HyundaiCar3DViewer
            activeModel="Hyundai Alcazar"
            onSelectModel={() => {}}
            heightClass="h-[340px] sm:h-[400px]"
          />
          <EmptyState
            icon={<CarFront className="w-5 h-5" />}
            title="No Hyundai brochures indexed yet"
            description="Load the 4 sample Hyundai brochures (Alcazar, Creta, i20, Aura) or upload your own PDFs to unlock verified spec sheets alongside the 3D showroom."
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
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Hyundai Lineup</h2>
              <p className="text-xs text-slate-500">
                {vehicles.length} indexed {vehicles.length === 1 ? 'model' : 'models'} with 3D view &amp; specs
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {vehicles.map((vehicle) => {
                const active = vehicle.vehicle_model === selectedModel;
                return (
                  <button
                    key={vehicle.vehicle_model}
                    type="button"
                    onClick={() => setSelectedModel(vehicle.vehicle_model)}
                    className={`w-full px-5 py-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          active ? 'text-[#002C5F]' : 'text-slate-900'
                        }`}
                      >
                        {vehicle.vehicle_model}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {vehicle.total_pages} pages · {vehicle.total_chunks} sections
                      </p>
                    </div>
                    {active && (
                      <span className="w-2 h-2 rounded-full bg-[#0057B8] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="lg:col-span-8 space-y-5">
            {activeVehicle && (
              <>
                <HyundaiCar3DViewer
                  availableModels={vehicles.map((v) => v.vehicle_model)}
                  activeModel={activeVehicle.vehicle_model}
                  onSelectModel={setSelectedModel}
                  showModelSelector={false}
                  heightClass="h-[340px] sm:h-[400px]"
                />

                <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                    <div className="space-y-1">
                      <h2 className="text-xl font-bold text-slate-900">{activeVehicle.vehicle_model}</h2>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {activeVehicle.document_count} brochure{activeVehicle.document_count === 1 ? '' : 's'} ·{' '}
                        {activeVehicle.total_pages} pages · Updated {formatDate(activeVehicle.last_updated)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          navigate(`/compare?a=${encodeURIComponent(activeVehicle.vehicle_model)}`)
                        }
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        <span>Compare</span>
                      </Button>

                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          navigate(
                            `/chat?prompt=${encodeURIComponent(
                              `List all key features and variants of ${activeVehicle.vehicle_model}.`
                            )}`
                          )
                        }
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Ask Advisor</span>
                      </Button>
                    </div>
                  </div>

                  {loadingFeatures ? (
                    <LoadingSpinner label={`Reading ${selectedModel} brochure sections...`} />
                  ) : (
                    featureData && (
                      <div className="space-y-4">
                        <p className="text-xs text-slate-500">
                          Extracted directly from uploaded {featureData.vehicle_model} PDF pages
                        </p>

                        <div className="markdown-prose text-sm">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{featureData.summary}</ReactMarkdown>
                        </div>

                        {featureData.sources.length > 0 && (
                          <SourceReference sources={featureData.sources} />
                        )}
                      </div>
                    )
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
