"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { ProgressSummary } from "@/lib/types";

import { AXIS_TICK, ChartTooltip, GRID_STROKE, shortDate } from "./chart-tooltip";

/** Study minutes per day (bars). Expects a filled 30-day series. */
export function ActivityChart({ activity, height = 220 }: { activity: ProgressSummary["activity"]; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={activity} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="activity-bar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.95} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.45} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={20} />
          <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} />
          <Tooltip
            content={<ChartTooltip labelFormatter={shortDate} valueFormatter={(v, name) => (name === "Минуты" ? `${String(v)} мин` : String(v))} />}
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          />
          <Bar dataKey="minutes" name="Минуты" fill="url(#activity-bar)" radius={[6, 6, 0, 0]} maxBarSize={22} />
          <Bar dataKey="attempts" name="Попытки" fill="var(--chart-3)" radius={[6, 6, 0, 0]} maxBarSize={8} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
