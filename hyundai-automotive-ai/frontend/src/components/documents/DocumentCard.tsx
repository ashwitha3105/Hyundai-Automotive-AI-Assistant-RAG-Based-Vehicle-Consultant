import { Eye, RefreshCw, Trash2 } from 'lucide-react';
import type { BrochureDocument } from '../../types/document';
import { formatDate, formatFileSize } from '../../utils/formatDate';
import { ProcessingStatus } from './ProcessingStatus';

interface DocumentCardProps {
  document: BrochureDocument;
  onInspect: (doc: BrochureDocument) => void;
  onReprocess: (doc: BrochureDocument) => void;
  onDeleteRequest: (doc: BrochureDocument) => void;
}

export function DocumentCard({
  document,
  onInspect,
  onReprocess,
  onDeleteRequest,
}: DocumentCardProps) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 truncate">{document.filename}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {document.vehicle_model} · {formatFileSize(document.file_size)}
          </p>
        </div>
        <ProcessingStatus status={document.processing_status} error={document.processing_error} />
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
        <span className="tabular-nums">{formatDate(document.upload_date)}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onInspect(document)}
            aria-label={`Inspect ${document.filename}`}
            className="p-1.5 rounded text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onReprocess(document)}
            aria-label={`Reprocess ${document.filename}`}
            className="p-1.5 rounded text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteRequest(document)}
            aria-label={`Delete ${document.filename}`}
            className="p-1.5 rounded text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
