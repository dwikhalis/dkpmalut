"use client";

import { useEffect, useRef, useState } from "react";

type ChartDataTableProps = {
  columns: string[];
  rows: Array<Array<string | number>>;
  getCellClassName?: (
    value: string | number,
    column: string,
    rowIndex: number,
  ) => string;
  footer?: Array<string | number>;
};

const formatTableValue = (value: string | number) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return value;
};

export default function ChartDataTable({
  columns,
  rows,
  getCellClassName,
  footer,
}: ChartDataTableProps) {
  const [open, setOpen] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const element = viewport.current;
    if (!open || !element) return;
    const observer = new ResizeObserver(() => {
      setWide(element.scrollWidth > element.clientWidth);
    });
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="min-h-11 w-full rounded-lg border border-sky-800 bg-white px-3 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-50 sm:w-auto"
      >
        {open ? "Sembunyikan Tabel" : "Tampilkan Tabel"}
      </button>
      {open && wide && (
        <p className="mt-2 text-xs text-stone-600">
          Geser tabel untuk melihat kolom lainnya ↔
        </p>
      )}
      {open && (
        <div
          ref={viewport}
          role="region"
          aria-label="Tabel data"
          tabIndex={0}
          className="mt-3 max-h-[min(24rem,65dvh)] max-w-full overflow-auto overscroll-x-contain rounded-lg border border-stone-200"
        >
          <table className="w-full border-collapse text-left text-xs tabular-nums sm:text-sm [&_td]:px-1.5 [&_th]:px-1.5 sm:[&_td]:px-3 sm:[&_th]:px-3">
            <thead className="sticky top-0 bg-stone-100">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="border-b border-stone-200 py-2 font-semibold text-stone-950"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="hover:bg-stone-50">
                  {row.map((value, columnIndex) => (
                    <td
                      key={columnIndex}
                      className={`border-b border-stone-100 py-2 text-stone-800 ${
                        getCellClassName?.(
                          value,
                          columns[columnIndex],
                          rowIndex,
                        ) ?? ""
                      }`}
                    >
                      {formatTableValue(value)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {footer && (
              <tfoot>
                <tr className="bg-stone-100 font-semibold text-stone-950">
                  {footer.map((value, index) => (
                    <td key={index} className="border-t border-stone-300 py-2">
                      {formatTableValue(value)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}
