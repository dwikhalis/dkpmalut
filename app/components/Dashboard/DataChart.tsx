"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Title,
  Tooltip,
  type ChartOptions,
  type ChartData,
  type Plugin,
} from "chart.js";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { Chart } from "react-chartjs-2";

ChartJS.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Title,
  Tooltip,
  ChartDataLabels,
);

type Kind = "line" | "bar" | "pie";
type Props<T extends Kind> = {
  title: string;
  type: T;
  data: ChartData<T>;
  options: NonNullable<ChartOptions<T>>;
  plugins?: Plugin<T>[];
  height: number;
  className?: string;
  categoryWidth?: number;
};

function useResponsiveChart() {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { container, width };
}

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function chartLayout(
  width: number,
  height: number,
  categories: number,
  categoryWidth: number,
) {
  const mobile = width < 600;
  const compact = width < 900;
  // Keep the category labels readable without allocating an unbounded canvas.
  const minWidth =
    compact && categories && categoryWidth
      ? Math.min(3000, categories * categoryWidth + 68)
      : 0;
  return {
    compact,
    mobile,
    minWidth,
    tickSize: width < 360 ? 11 : 12,
    height: mobile
      ? Math.max(270, Math.min(340, Math.round(width * 0.96)))
      : compact
        ? 380
        : height,
  };
}

export default function DataChart<T extends Kind>({
  title,
  type,
  data,
  options,
  plugins,
  height,
  className,
  categoryWidth = 0,
}: Props<T>) {
  const chart = useRef<ChartJS<T> | undefined>(undefined);
  const { container, width } = useResponsiveChart();
  const count = data.labels?.length ?? 0;
  const {
    mobile,
    compact,
    minWidth,
    tickSize,
    height: plotHeight,
  } = chartLayout(width, height, count, categoryWidth);
  const pie = type === "pie";
  const scroll = width > 0 && minWidth > width;
  const legend = options.plugins?.legend;
  const externalLegend =
    legend?.display !== false && (compact || data.datasets.length > 6);
  const labels = pie
    ? (data.labels ?? []).map(String)
    : data.datasets.map((item) => item.label ?? "");
  const slices = pie ? (data.datasets[0]?.data.map(Number) ?? []) : [];
  const total = slices.reduce((sum, value) => sum + value, 0);
  const values = options.plugins?.datalabels;
  const showValues = type === "bar" && values?.display === true;
  const rotate = showValues && categoryWidth > 0;
  const verticalLabels = rotate && (compact || values.rotation === -90);
  const scales = options.scales;
  const x = scales?.x;
  const y = scales?.y;
  const unit = y?.title?.text;
  const shortUnits = unit === "Kg" || unit === "Kilogram" || unit === "m²";
  const font = { size: tickSize };
  const axisTitle = { size: mobile ? 12 : 14, weight: "bold" as const };
  const adapted: ChartOptions<T> = {
    ...options,
    responsive: true,
    maintainAspectRatio: false,
    layout:
      compact || showValues
        ? {
            padding: {
              top: verticalLabels ? (compact ? 58 : 90) : showValues ? 26 : 6,
              bottom: 2,
              left: 2,
              right: 2,
            },
          }
        : options.layout,
    plugins: {
      ...options.plugins,
      title: { display: false },
      legend: {
        ...legend,
        display: !externalLegend && legend?.display !== false,
      },
      datalabels:
        compact && showValues
          ? {
              ...values,
              display: "auto",
              font: { ...font, weight: "bold" },
              rotation: rotate ? -90 : 0,
              ...(rotate
                ? { formatter: (value: number) => compactNumber.format(value) }
                : {}),
            }
          : values,
    },
    scales:
      compact && x && y
        ? {
            x: {
              ...x,
              title: { ...x.title, font: axisTitle },
              ticks: {
                ...x.ticks,
                font,
                autoSkip: true,
                minRotation: categoryWidth ? 45 : 0,
                maxRotation: 45,
                ...(categoryWidth
                  ? {
                      callback: (value: string | number) => {
                        const label = String(
                          data.labels?.[Number(value)] ?? "",
                        );
                        return label.length > 16
                          ? label.slice(0, 15) + "…"
                          : label;
                      },
                    }
                  : {}),
                ...(!categoryWidth
                  ? { maxTicksLimit: Math.max(4, Math.floor(width / 55)) }
                  : {}),
              },
            },
            y: {
              ...y,
              title: { ...y.title, font: axisTitle },
              ticks: {
                ...y.ticks,
                font,
                maxTicksLimit: mobile ? 6 : 8,
                ...(shortUnits
                  ? {
                      callback: (value: number | string) =>
                        compactNumber.format(Number(value)),
                    }
                  : {}),
              },
            },
          }
        : scales,
  };

  function toggle(index: number) {
    const current = chart.current;
    if (!current) return;
    if (pie) current.toggleDataVisibility(index);
    else current.setDatasetVisibility(index, !current.isDatasetVisible(index));
    current.update();
  }

  const identity = JSON.stringify([externalLegend, labels]);
  return (
    <div className={className} ref={container}>
      <h2 className="mb-2 text-center text-sm font-bold text-stone-700 [overflow-wrap:anywhere] min-[360px]:text-base sm:mb-4 sm:text-lg lg:mb-6 lg:text-[22px]">
        {title}
      </h2>
      {scroll && (
        <p className="mb-1 text-center text-xs text-stone-600">
          Geser grafik untuk melihat data lainnya ↔
        </p>
      )}
      <div
        className="max-w-full overflow-x-auto overscroll-x-contain"
        tabIndex={scroll ? 0 : undefined}
        role={scroll ? "region" : undefined}
        aria-label={scroll ? title : undefined}
      >
        <div
          className="relative w-full"
          style={{ height: plotHeight, minWidth }}
        >
          <Chart
            key={identity}
            ref={chart}
            type={type}
            data={data}
            options={adapted}
            plugins={plugins}
            aria-label={title}
          />
        </div>
      </div>
      {externalLegend && (
        <div
          key={identity}
          className={
            pie
              ? "mt-2 grid gap-x-4 min-[480px]:grid-cols-2 md:grid-cols-3"
              : "mt-2 flex flex-wrap justify-center gap-x-3"
          }
        >
          {labels.map((label, index) => {
            const colors = data.datasets[pie ? 0 : index].backgroundColor;
            const color = Array.isArray(colors) ? colors[index] : colors;
            return (
              <LegendItem
                key={index}
                color={String(color)}
                onToggle={() => toggle(index)}
              >
                <span className="min-w-0 text-left [overflow-wrap:anywhere]">
                  {label}
                </span>
                {pie && total > 0 && (
                  <span className="ml-auto font-semibold tabular-nums">
                    {((slices[index] * 100) / total).toFixed(2)}%
                  </span>
                )}
              </LegendItem>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LegendItem({
  children,
  color,
  onToggle,
}: {
  children: React.ReactNode;
  color: string;
  onToggle: () => void;
}) {
  const [visible, setVisible] = useState(true);
  return (
    <button
      type="button"
      aria-pressed={visible}
      onClick={() => {
        onToggle();
        setVisible(!visible);
      }}
      className="flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-md px-1 text-xs text-stone-700 hover:bg-stone-50 aria-[pressed=false]:text-stone-500 aria-[pressed=false]:line-through sm:text-sm"
    >
      <span
        className="size-3 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      {children}
    </button>
  );
}
