import { Eye, RefreshCw, Trash2 } from 'lucide-react';
import type { BrochureDocument } from '../../types/document';
import { formatDate, formatFileSize } from '../../utils/formatDate';
import { ProcessingStatus } from './ProcessingStatus';

interface DocumentTableProps {
  documents: BrochureDocument[];
  onInspect: (doc: BrochureDocument) => void;
  onReprocess: (doc: BrochureDocument) => void;
  onDeleteRequest: (doc: BrochureDocument) => void;
}

export function DocumentTable({
  documents,
  onInspect,
  onReprocess,
  onDeleteRequest,
}: DocumentTableProps) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Document Name</th>
              <th className="py-3 px-4">Vehicle Model</th>
              <th className="py-3 px-4">Upload Date</th>
              <th className="py-3 px-4 text-right">File Size</th>
              <th className="py-3 px-4">Processing Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {documents.map((doc) => (
              <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3.5 px-4 max-w-[260px]">
                  <p className="font-medium text-slate-900 truncate" title={doc.filename}>
                    {doc.filename}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {doc.page_count} pages · {doc.chunk_count} chunks
                  </p>
                </td>
                <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                  {doc.vehicle_model}
                </td>
                <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                  {formatDate(doc.upload_date)}
                </td>
                <td className="py-3.5 px-4 text-xs text-slate-700 text-right whitespace-nowrap tabular-nums font-mono-num">
                  {formatFileSize(doc.file_size)}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <div>
                    <ProcessingStatus status={doc.processing_status} error={doc.processing_error} />
                    {doc.processing_status === 'Failed' && doc.processing_error && (
                      <p className="text-xs text-red-600 max-w-[220px] truncate mt-0.5" title={doc.processing_error}>
                        {doc.processing_error}
                      </p>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspect(doc)}
                      aria-label={`Inspect ${doc.filename}`}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#002C5F] transition-colors cursor-pointer"
                      title="View brochure details and chunks"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReprocess(doc)}
                      aria-label={`Reprocess ${doc.filename}`}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#0057B8] transition-colors cursor-pointer"
                      title="Reprocess PDF"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRequest(doc)}
                      aria-label={`Delete ${doc.filename}`}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
