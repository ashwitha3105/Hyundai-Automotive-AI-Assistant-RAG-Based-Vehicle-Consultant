import React from 'react';

interface StatCardProps {
  label: string;
  value: number | string;
  detail: string;
  icon: React.ReactNode;
}

export function StatCard({ label, value, detail, icon }: StatCardProps) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 p-5 flex items-start justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
        <p className="text-xs text-slate-500 truncate">{detail}</p>
      </div>
      <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#002C5F] flex items-center justify-center shrink-0">
        {icon}
      </div>
    </div>
  );
}
