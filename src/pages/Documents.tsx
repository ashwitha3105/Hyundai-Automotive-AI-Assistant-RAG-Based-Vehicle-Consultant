import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CheckCircle2, FileText, Search } from 'lucide-react';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import { DocumentCard } from '../components/documents/DocumentCard';
import { DocumentTable } from '../components/documents/DocumentTable';
import { DocumentUpload } from '../components/documents/DocumentUpload';
import { documentService } from '../services/documentService';
import type { BrochureDocument, DocumentDetailResponse } from '../types/document';
import { formatDate, formatFileSize } from '../utils/formatDate';
import { extractErrorMessage } from '../utils/formatResponse';

export default function Documents() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<BrochureDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [sampleNotice, setSampleNotice] = useState('');
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [modelFilter, setModelFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [inspectDetail, setInspectDetail] = useState<DocumentDetailResponse | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BrochureDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDocuments = useCallback(async () => {
    try {
      const list = await documentService.list({
        search: search || undefined,
        vehicle_model: modelFilter !== 'All' ? modelFilter : undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setDocuments(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load brochures.'));
    } finally {
      setLoading(false);
    }
  }, [search, modelFilter, statusFilter]);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  // Poll automatically while any document is Uploaded or Processing
  useEffect(() => {
    const hasPending = documents.some(
      (d) => d.processing_status === 'Uploaded' || d.processing_status === 'Processing'
    );
    if (!hasPending) return;
    const timer = setInterval(() => {
      void fetchDocuments();
    }, 1200);
    return () => clearInterval(timer);
  }, [documents, fetchDocuments]);

  const uniqueModels = Array.from(new Set(documents.map((d) => d.vehicle_model))).sort();

  const handleLoadSamples = async () => {
    setError('');
    setSampleNotice('');
    setLoadingSamples(true);
    try {
      const res = await documentService.loadSamples();
      await fetchDocuments();
      if (res.loaded_count > 0) {
        setSampleNotice(
          `Added ${res.loaded_count} sample Hyundai brochure${res.loaded_count === 1 ? '' : 's'} (Alcazar, Creta, i20, Aura). Processing takes a few seconds.`
        );
      } else {
        setSampleNotice('All 4 sample Hyundai brochures are already in your library.');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load sample Hyundai brochures.'));
    } finally {
      setLoadingSamples(false);
    }
  };

  const handleInspect = async (doc: BrochureDocument) => {
    setInspectLoading(true);
    try {
      const detail = await documentService.getDetail(doc.id);
      setInspectDetail(detail);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load document details.'));
    } finally {
      setInspectLoading(false);
    }
  };

  const handleReprocess = async (doc: BrochureDocument) => {
    setError('');
    try {
      await documentService.reprocess(doc.id);
      await fetchDocuments();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to queue document reprocessing.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await documentService.remove(deleteTarget.id);
      setDeleteTarget(null);
      await fetchDocuments();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete document.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200 p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Sample Hyundai Brochures
          </h2>
          <p className="text-xs text-slate-500">
            Don't have PDFs handy? Load 4 sample brochures (Alcazar, Creta, i20, Aura) to try search and comparisons right away.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={loadingSamples}
          onClick={() => void handleLoadSamples()}
          className="shrink-0"
        >
          <BookOpen className="w-4 h-4" />
          <span>Load Sample Brochures</span>
        </Button>
      </div>

      {sampleNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{sampleNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSampleNotice('')}
            className="text-xs font-medium underline hover:no-underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <DocumentUpload
        onUploaded={() => {
          void fetchDocuments();
        }}
      />

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <label htmlFor="doc-search-input" className="sr-only">
              Search brochures
            </label>
            <input
              id="doc-search-input"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by brochure name or Hyundai model..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0057B8]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by vehicle model"
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0057B8]"
            >
              <option value="All">All Models</option>
              {uniqueModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by processing status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#0057B8]"
            >
              <option value="All">All Statuses</option>
              <option value="Indexed">Indexed</option>
              <option value="Processing">Processing</option>
              <option value="Uploaded">Uploaded</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading uploaded brochures..." />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-5 h-5" />}
            title="No brochures uploaded yet"
            description="Upload a Hyundai PDF brochure above or load the 4 sample brochures to start searching specs and comparing models."
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={loadingSamples}
                onClick={() => void handleLoadSamples()}
              >
                <BookOpen className="w-4 h-4" />
                <span>Load Sample Brochures</span>
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <DocumentTable
                documents={documents}
                onInspect={handleInspect}
                onReprocess={handleReprocess}
                onDeleteRequest={setDeleteTarget}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {documents.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  onInspect={handleInspect}
                  onReprocess={handleReprocess}
                  onDeleteRequest={setDeleteTarget}
                />
              ))}
            </div>
          </>
        )}
      </section>

      <Modal
        open={Boolean(inspectDetail) || inspectLoading}
        title={inspectDetail ? `Brochure Details — ${inspectDetail.document.filename}` : 'Loading brochure...'}
        onClose={() => setInspectDetail(null)}
        maxWidthClass="max-w-3xl"
      >
        {inspectLoading ? (
          <LoadingSpinner label="Loading extracted chunks..." />
        ) : (
          inspectDetail && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div>
                  <span className="text-slate-500 block">Vehicle Model</span>
                  <span className="font-semibold text-slate-900">{inspectDetail.document.vehicle_model}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">File Size</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatFileSize(inspectDetail.document.file_size)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Pages / Chunks</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {inspectDetail.document.page_count} pages · {inspectDetail.document.chunk_count} chunks
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Uploaded</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatDate(inspectDetail.document.upload_date)}
                  </span>
                </div>
              </div>

              {inspectDetail.document.processing_error && (
                <ErrorMessage message={inspectDetail.document.processing_error} />
              )}

              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Searchable Brochure Sections ({inspectDetail.chunks.length})
                  </h3>
                  {inspectDetail.document.processing_status === 'Indexed' && (
                    <button
                      type="button"
                      onClick={() => {
                        setInspectDetail(null);
                        navigate('/models');
                      }}
                      className="text-xs font-medium text-[#0057B8] hover:underline cursor-pointer"
                    >
                      Open in Model Guide
                    </button>
                  )}
                </div>
                {inspectDetail.chunks.length === 0 ? (
                  <p className="text-sm text-slate-500">No searchable sections available yet.</p>
                ) : (
                  inspectDetail.chunks.map((chunk) => (
                    <div
                      key={chunk.id}
                      className="rounded-lg border border-slate-200 bg-white p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-medium text-[#002C5F]">{chunk.section_title}</span>
                        <span className="tabular-nums font-mono-num">
                          Page {chunk.page_number} · Section {chunk.chunk_index + 1}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {chunk.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete Brochure"
        onClose={() => setDeleteTarget(null)}
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Are you sure you want to delete <strong>{deleteTarget.filename}</strong>? This will
              permanently remove the PDF file and all {deleteTarget.chunk_count} indexed vector chunks.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" loading={deleting} onClick={handleConfirmDelete}>
                Delete Brochure
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
