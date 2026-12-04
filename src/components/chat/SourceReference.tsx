import { useState } from 'react';
import { BookOpen, FileText } from 'lucide-react';
import { documentService } from '../../services/documentService';
import type { SourceCitation } from '../../types/chat';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export function SourceReference({ sources }: { sources: SourceCitation[] }) {
  const [activeSource, setActiveSource] = useState<SourceCitation | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);

  if (!sources || sources.length === 0) return null;

  const handleOpenSource = async (source: SourceCitation) => {
    setActiveSource(source);
    setPdfBlobUrl(null);
    setLoadingPdf(true);
    try {
      const url = await documentService.fetchPdfBlobUrl(source.documentId);
      setPdfBlobUrl(`${url}#page=${source.pageNumber}`);
    } catch {
      setPdfBlobUrl(null);
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleClose = () => {
    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl.split('#')[0]);
    }
    setPdfBlobUrl(null);
    setActiveSource(null);
  };

  return (
    <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-2">
      <p className="text-xs font-semibold text-slate-600">Brochure Sources</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {sources.slice(0, 6).map((src, idx) => (
          <button
            key={`${src.documentId}-${src.pageNumber}-${idx}`}
            type="button"
            onClick={() => handleOpenSource(src)}
            className="text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#002C5F] truncate">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{src.filename}</span>
              </span>
              <span className="text-xs font-mono-num text-slate-600 shrink-0">
                Page {src.pageNumber}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              {src.vehicleModel} · {src.sectionTitle}
            </p>
          </button>
        ))}
      </div>

      <Modal
        open={Boolean(activeSource)}
        title={activeSource ? `${activeSource.filename} — Page ${activeSource.pageNumber}` : 'Source'}
        onClose={handleClose}
        maxWidthClass="max-w-3xl"
      >
        {activeSource && (
          <div className="space-y-4">
            <div className="text-xs text-slate-600 flex flex-wrap gap-3">
              <span>
                <strong>Model:</strong> {activeSource.vehicleModel}
              </span>
              <span>·</span>
              <span>
                <strong>Section:</strong> {activeSource.sectionTitle}
              </span>
              <span>·</span>
              <span className="tabular-nums">
                <strong>Relevance:</strong> {(activeSource.score * 100).toFixed(0)}%
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
              {activeSource.excerpt}
            </div>

            {loadingPdf && (
              <p className="text-xs text-slate-500">Loading PDF preview at page {activeSource.pageNumber}...</p>
            )}

            {pdfBlobUrl && (
              <div className="rounded-lg border border-slate-200 overflow-hidden h-[380px]">
                <iframe
                  title={`Source PDF Page ${activeSource.pageNumber}`}
                  src={pdfBlobUrl}
                  className="w-full h-full"
                />
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={handleClose}>
                <BookOpen className="w-3.5 h-3.5" />
                <span>Close Preview</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
