import { describe, expect, it } from "vitest";

import type { PlanTask, StudyPlan } from "@/lib/types";

import { currentPlanPosition, groupTasksByDay, planProgress, safeTaskLink, setTaskDone, todaysTasks, upcomingTasks, weekProgress } from "./plan";

function task(id: string, day: number, done = false, minutes = 30): PlanTask {
  return { id, day, skill: "reading", title: id, description: "", minutes, link: null, done };
}

const plan: StudyPlan = {
  id: "p1",
  source: "rule",
  created_at: new Date(2026, 11, 1, 10, 0).toISOString(),
  target_band: 7,
  exam_date: null,
  exam_type: "academic",
  hours_per_week: 6,
  summary: "",
  weeks: [
    { week: 1, focus: "", goals: [], tasks: [task("a", 1, true), task("b", 2), task("c", 2, true, 60)] },
    { week: 2, focus: "", goals: [], tasks: [task("d", 1), task("e", 3), task("f", 5)] },
  ],
  tips: [],
  model: null,
};

describe("progress", () => {
  it("computes plan progress", () => {
    expect(planProgress(plan)).toEqual({ done: 2, total: 6, percent: 33, minutesDone: 90, minutesTotal: 210 });
  });
  it("computes week progress", () => {
    expect(weekProgress(plan.weeks[0]).percent).toBe(67);
    expect(weekProgress({ week: 3, focus: "", goals: [], tasks: [] }).percent).toBe(0);
  });
});

describe("currentPlanPosition", () => {
  it("starts on week 1 day 1", () => {
    expect(currentPlanPosition(plan, new Date(2026, 11, 1, 23, 0))).toEqual({ week: 1, day: 1 });
  });
  it("moves through days and weeks", () => {
    expect(currentPlanPosition(plan, new Date(2026, 11, 2, 8, 0))).toEqual({ week: 1, day: 2 });
    expect(currentPlanPosition(plan, new Date(2026, 11, 10, 8, 0))).toEqual({ week: 2, day: 3 });
  });
  it("clamps after the plan ends and before it starts", () => {
    expect(currentPlanPosition(plan, new Date(2027, 0, 30))).toEqual({ week: 2, day: 7 });
    expect(currentPlanPosition(plan, new Date(2026, 10, 1))).toEqual({ week: 1, day: 1 });
  });
});

describe("todaysTasks / upcomingTasks", () => {
  it("returns today's tasks", () => {
    expect(todaysTasks(plan, new Date(2026, 11, 2)).map((t) => t.id)).toEqual(["b", "c"]);
  });
  it("falls back to the next unfinished tasks", () => {
    // week 2, day 2: nothing scheduled -> e (day 3) then f (day 5)
    expect(upcomingTasks(plan, new Date(2026, 11, 9)).map((t) => t.id)).toEqual(["e", "f"]);
    // week 1, day 4 -> rest of week 1 is done, continue with week 2
    expect(upcomingTasks(plan, new Date(2026, 11, 4), 2).map((t) => t.id)).toEqual(["d", "e"]);
  });
});

describe("setTaskDone", () => {
  it("updates immutably", () => {
    const next = setTaskDone(plan, "b", true);
    expect(next.weeks[0].tasks[1].done).toBe(true);
    expect(plan.weeks[0].tasks[1].done).toBe(false);
    expect(next.weeks[1]).not.toBe(plan.weeks[1]);
  });
});

describe("groupTasksByDay", () => {
  it("groups and sorts", () => {
    const g = groupTasksByDay([task("x", 3), task("y", 1), task("z", 3)]);
    expect(g.map((d) => [d.day, d.tasks.map((t) => t.id)])).toEqual([
      [1, ["y"]],
      [3, ["x", "z"]],
    ]);
  });
});

describe("safeTaskLink", () => {
  it("allows only internal paths", () => {
    expect(safeTaskLink("/reading")).toBe("/reading");
    expect(safeTaskLink("/writing?task_type=2")).toBe("/writing?task_type=2");
    expect(safeTaskLink("https://evil.example")).toBeNull();
    expect(safeTaskLink("//evil.example")).toBeNull();
    expect(safeTaskLink("javascript:alert(1)")).toBeNull();
    expect(safeTaskLink(null)).toBeNull();
  });
});
