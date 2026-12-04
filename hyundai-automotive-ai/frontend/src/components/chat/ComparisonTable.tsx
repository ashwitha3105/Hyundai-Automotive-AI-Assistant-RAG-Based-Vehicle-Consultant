import type { ComparisonSpecRow } from '../../types/vehicle';

interface ComparisonTableProps {
  vehicleA: string;
  vehicleB: string;
  rows: ComparisonSpecRow[];
  highlightDifferences?: boolean;
}

export function ComparisonTable({
  vehicleA,
  vehicleB,
  rows,
  highlightDifferences = true,
}: ComparisonTableProps) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
              <th className="py-3 px-4 w-44">Specification</th>
              <th className="py-3 px-4">{vehicleA}</th>
              <th className="py-3 px-4">{vehicleB}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {rows.map((row) => {
              const highlight = highlightDifferences && row.differs;
              return (
                <tr key={row.category} className={highlight ? 'bg-blue-50/30' : ''}>
                  <td className="py-3 px-4 font-semibold text-slate-900 align-top">
                    {row.category}
                  </td>
                  <td
                    className={`py-3 px-4 align-top ${
                      row.vehicleAValue === 'Not specified in uploaded brochures'
                        ? 'text-slate-400 italic'
                        : 'text-slate-700'
                    }`}
                  >
                    {row.vehicleAValue}
                  </td>
                  <td
                    className={`py-3 px-4 align-top ${
                      row.vehicleBValue === 'Not specified in uploaded brochures'
                        ? 'text-slate-400 italic'
                        : 'text-slate-700'
                    }`}
                  >
                    {row.vehicleBValue}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
