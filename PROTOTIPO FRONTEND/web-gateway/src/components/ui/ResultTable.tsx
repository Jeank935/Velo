import type { ReactNode } from 'react';

export function ResultTable({
  columns,
  rows,
  empty = 'Sin registros disponibles.',
}: {
  columns: string[];
  rows: ReactNode[][];
  empty?: string;
}) {
  if (!rows.length) return <p className="p-5 text-slate-600">{empty}</p>;
  return (
    <div className="max-h-[480px] overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-[#17345c] text-white">
          <tr>
            {columns.map((c) => (
              <th key={c} className="p-3">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr className="border-b border-slate-200" key={i}>
              {row.map((v, j) => (
                <td key={j} className="p-3">
                  {v ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
