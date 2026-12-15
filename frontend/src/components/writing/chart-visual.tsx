"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ChartVisual as ChartVisualData } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Fixed categorical order (never cycled for series; pies with more slices fall back to a neutral). */
export const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const NEUTRAL = "var(--muted-foreground)";
const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 } as const;

export function seriesColor(i: number) {
  return SERIES_COLORS[i] ?? NEUTRAL;
}

/** Formats a value with the visual's unit: "34%", "412 thousand". */
export function formatValue(v: unknown, unit: string | null): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return String(v ?? "—");
  const n = v.toLocaleString("en-GB", { maximumFractionDigits: 2 });
  if (!unit) return n;
  return unit === "%" ? `${n}%` : `${n} ${unit}`;
}

/** Rows for recharts: one object per category with a key per series. */
export function toRows(visual: Pick<ChartVisualData, "categories" | "series">): Record<string, string | number>[] {
  return visual.categories.map((c, ci) => {
    const row: Record<string, string | number> = { category: c };
    visual.series.forEach((s, si) => {
      row[`s${si}`] = s.values[ci] ?? 0;
    });
    return row;
  });
}

type TipItem = { name?: React.ReactNode; value?: unknown; color?: string; payload?: { fill?: string } };

function VisualTooltip({ active, payload, label, unit }: { active?: boolean; payload?: ReadonlyArray<TipItem>; label?: React.ReactNode; unit: string | null }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-36 rounded-xl border bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-lg">
      {label != null && label !== "" && <div className="mb-1.5 font-medium">{label}</div>}
      <div className="space-y-1">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2.5 rounded-[3px]" style={{ background: p.color ?? p.payload?.fill }} />
              {p.name}
            </span>
            <span className="font-semibold tabular-nums">{formatValue(p.value, unit)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LegendText({ value }: { value: React.ReactNode }) {
  return <span className="text-xs text-foreground">{value}</span>;
}

function axisUnit(unit: string | null) {
  return unit === "%" ? (v: number) => `${v}%` : (v: number) => v.toLocaleString("en-GB");
}

/**
 * Academic Writing Task 1 visual: bar, line or pie chart (recharts) or a styled table.
 * Pure presentation of `ChartVisual` from the API.
 */
export function ChartVisual({ visual, className, height = 320 }: { visual: ChartVisualData; className?: string; height?: number }) {
  const rows = React.useMemo(() => toRows(visual), [visual]);
  const multi = visual.series.length > 1;

  let body: React.ReactNode;
  if (visual.kind === "table") {
    body = <VisualTable visual={visual} />;
  } else if (visual.kind === "pie") {
    body = (
      <div className={cn("grid gap-4", visual.series.length > 1 && "sm:grid-cols-2")}>
        {visual.series.map((s, si) => {
          const data = visual.categories.map((c, ci) => ({ name: c, value: s.values[ci] ?? 0 }));
          return (
            <figure key={si} className="min-w-0">
              {visual.series.length > 1 && <figcaption className="mb-1 text-center text-sm font-medium">{s.name}</figcaption>}
              <div style={{ height }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="45%"
                      outerRadius="80%"
                      paddingAngle={1}
                      stroke="var(--card)"
                      strokeWidth={2}
                      isAnimationActive={false}
                      label={({ value }: { value?: number }) => formatValue(value, visual.unit)}
                      labelLine={false}
                    >
                      {data.map((d, i) => (
                        <Cell key={d.name} fill={seriesColor(i)} />
                      ))}
                    </Pie>
                    <Tooltip content={<VisualTooltip unit={visual.unit} />} />
                    <Legend verticalAlign="bottom" iconType="circle" iconSize={9} formatter={(v) => <LegendText value={v} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </figure>
          );
        })}
      </div>
    );
  } else if (visual.kind === "line") {
    body = (
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 16, bottom: visual.x_label ? 18 : 4, left: visual.y_label ? 12 : 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="category"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              label={visual.x_label ? { value: visual.x_label, position: "insideBottom", offset: -12, fill: "var(--muted-foreground)", fontSize: 12 } : undefined}
            />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              tickFormatter={axisUnit(visual.unit)}
              width={56}
              label={visual.y_label ? { value: visual.y_label, angle: -90, position: "insideLeft", offset: 0, fill: "var(--muted-foreground)", fontSize: 12, style: { textAnchor: "middle" } } : undefined}
            />
            <Tooltip content={<VisualTooltip unit={visual.unit} />} cursor={{ stroke: "var(--border)" }} />
            {multi && <Legend verticalAlign="top" height={32} iconType="plainline" formatter={(v) => <LegendText value={v} />} />}
            {visual.series.map((s, i) => (
              <Line
                key={i}
                type="monotone"
                dataKey={`s${i}`}
                name={s.name}
                stroke={seriesColor(i)}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, stroke: "var(--card)", fill: seriesColor(i) }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  } else {
    body = (
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barCategoryGap="22%" barGap={2} margin={{ top: 8, right: 16, bottom: visual.x_label ? 18 : 4, left: visual.y_label ? 12 : 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="category"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              interval={0}
              label={visual.x_label ? { value: visual.x_label, position: "insideBottom", offset: -12, fill: "var(--muted-foreground)", fontSize: 12 } : undefined}
            />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              tickFormatter={axisUnit(visual.unit)}
              width={56}
              label={visual.y_label ? { value: visual.y_label, angle: -90, position: "insideLeft", offset: 0, fill: "var(--muted-foreground)", fontSize: 12, style: { textAnchor: "middle" } } : undefined}
            />
            <Tooltip content={<VisualTooltip unit={visual.unit} />} cursor={{ fill: "var(--muted)", opacity: 0.5 }} />
            {multi && <Legend verticalAlign="top" height={32} iconType="square" iconSize={10} formatter={(v) => <LegendText value={v} />} />}
            {visual.series.map((s, i) => (
              <Bar key={i} dataKey={`s${i}`} name={s.name} fill={seriesColor(i)} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <figure className={cn("rounded-2xl border bg-card p-4 sm:p-5", className)} aria-label={visual.title}>
      <figcaption className="mb-3 text-center font-serif text-base font-semibold leading-snug">{visual.title}</figcaption>
      {body}
      {visual.kind !== "table" && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Показать данные таблицей</summary>
          <VisualTable visual={visual} className="mt-2" />
        </details>
      )}
    </figure>
  );
}

/** Data as a table: categories as rows, series as columns. */
export function VisualTable({ visual, className }: { visual: ChartVisualData; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border", className)}>
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableHead className="font-semibold text-foreground">{visual.x_label ?? ""}</TableHead>
            {visual.series.map((s, i) => (
              <TableHead key={i} className="text-right font-semibold text-foreground">
                {s.name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visual.categories.map((c, ci) => (
            <TableRow key={c}>
              <TableCell className="whitespace-normal font-medium">{c}</TableCell>
              {visual.series.map((s, si) => (
                <TableCell key={si} className="text-right tabular-nums">
                  {(s.values[ci] ?? 0).toLocaleString("en-GB")}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {visual.unit && <div className="border-t bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">Единицы: {visual.unit === "%" ? "%" : visual.unit}</div>}
    </div>
  );
}
