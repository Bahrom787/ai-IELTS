"use client";

import { Legend, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";

import type { ProgressSummary } from "@/lib/types";
import { SKILLS } from "@/lib/study/progress";
import { formatBand, SKILL_LABELS } from "@/lib/utils";

import { ChartTooltip } from "./chart-tooltip";

/** Average band per skill vs the target band. */
export function SkillRadarChart({ summary, height = 300 }: { summary: ProgressSummary; height?: number }) {
  const data = SKILLS.map((s) => ({
    skill: SKILL_LABELS[s],
    average: summary.skills[s].average_band ?? 0,
    best: summary.skills[s].best_band ?? 0,
    target: summary.target_band ?? undefined,
  }));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis dataKey="skill" tick={{ fill: "var(--foreground)", fontSize: 12 }} />
          <PolarRadiusAxis domain={[0, 9]} tickCount={4} tick={false} axisLine={false} />
          {summary.target_band != null && (
            <Radar name="Цель" dataKey="target" stroke="var(--highlight)" fill="var(--highlight)" fillOpacity={0.08} strokeDasharray="5 4" />
          )}
          <Radar name="Лучший" dataKey="best" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.12} />
          <Radar name="Средний" dataKey="average" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.3} strokeWidth={2} />
          <Tooltip content={<ChartTooltip valueFormatter={(v) => (typeof v === "number" && v > 0 ? formatBand(v) : "—")} />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
