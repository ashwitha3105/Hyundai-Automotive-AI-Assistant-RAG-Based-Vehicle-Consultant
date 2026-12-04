export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-8 text-sm text-slate-600" role="status">
      <span
        aria-hidden="true"
        className="h-4 w-4 border-2 border-[#0057B8] border-t-transparent rounded-full animate-spin"
      />
      <span>{label}</span>
    </div>
  );
}
