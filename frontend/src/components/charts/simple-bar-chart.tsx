"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { AXIS_TICK, ChartTooltip, GRID_STROKE } from "./chart-tooltip";

const PALETTE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

/** Generic single-series bar chart (admin stats, signups). */
export function SimpleBarChart({
  data,
  xKey,
  yKey,
  name,
  height = 240,
  multicolor = false,
  xFormatter,
}: {
  data: Record<string, string | number>[];
  xKey: string;
  yKey: string;
  name: string;
  height?: number;
  multicolor?: boolean;
  xFormatter?: (v: string) => string;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            minTickGap={12}
            tickFormatter={xFormatter ? (v: unknown) => xFormatter(String(v)) : undefined}
          />
          <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} />
          <Tooltip
            content={<ChartTooltip labelFormatter={(l) => (xFormatter ? xFormatter(String(l)) : l)} />}
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          />
          <Bar dataKey={yKey} name={name} fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={36}>
            {multicolor && data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
