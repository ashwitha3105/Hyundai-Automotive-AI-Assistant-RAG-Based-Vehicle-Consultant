import { CheckCircle2, Clock, Loader2, AlertTriangle } from 'lucide-react';
import type { ProcessingStatus as StatusType } from '../../types/document';

export function ProcessingStatus({
  status,
  error,
}: {
  status: StatusType;
  error?: string | null;
}) {
  if (status === 'Indexed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Indexed</span>
      </span>
    );
  }
  if (status === 'Processing') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0057B8]">
        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
        <span>Processing</span>
      </span>
    );
  }
  if (status === 'Failed') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700"
        title={error || 'Processing failed'}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>Failed</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>Uploaded</span>
    </span>
  );
}
