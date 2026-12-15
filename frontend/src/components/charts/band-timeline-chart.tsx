"use client";

import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { ProgressSummary, Skill } from "@/lib/types";
import { pivotTimeline, SKILL_COLORS, SKILLS } from "@/lib/study/progress";
import { formatBand, SKILL_LABELS } from "@/lib/utils";

import { AXIS_TICK, ChartTooltip, GRID_STROKE, shortDate } from "./chart-tooltip";

/** Band score over time, one line per skill, with an optional target line. */
export function BandTimelineChart({
  timeline,
  target,
  height = 300,
  skills = SKILLS,
  showLegend = true,
}: {
  timeline: ProgressSummary["timeline"];
  target?: number | null;
  height?: number;
  skills?: Skill[];
  showLegend?: boolean;
}) {
  const rows = pivotTimeline(timeline);
  const present = skills.filter((s) => rows.some((r) => r[s] != null));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis domain={[0, 9]} ticks={[0, 3, 4.5, 6, 7.5, 9]} tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} />
          <Tooltip
            content={<ChartTooltip labelFormatter={shortDate} valueFormatter={(v) => formatBand(typeof v === "number" ? v : null)} />}
            cursor={{ stroke: "var(--border)" }}
          />
          {target != null && (
            <ReferenceLine
              y={target}
              stroke="var(--highlight)"
              strokeDasharray="6 4"
              label={{ value: `Цель ${formatBand(target)}`, position: "insideTopRight", fill: "var(--muted-foreground)", fontSize: 11 }}
            />
          )}
          {present.map((s) => (
            <Line
              key={s}
              type="monotone"
              dataKey={s}
              name={SKILL_LABELS[s]}
              stroke={SKILL_COLORS[s]}
              strokeWidth={2.5}
              dot={{ r: 3, strokeWidth: 0, fill: SKILL_COLORS[s] }}
              activeDot={{ r: 5 }}
              connectNulls
            />
          ))}
          {showLegend && present.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
