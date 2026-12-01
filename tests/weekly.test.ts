import assert from "node:assert/strict";
import { test } from "node:test";
import { weeklyInsights } from "../app/insights/weekly";
import type { WorkoutEntry } from "../app/fitness/types";
import type { TodoItem } from "../app/todo/types";
import type { DeadlineItem } from "../app/calendar/types";

const workout = (dateISO: string, durationMin?: number, category: WorkoutEntry["category"] = "walk"): WorkoutEntry =>
  ({ id: dateISO, dateISO, title: "Sample session", category, durationMin, createdAt: dateISO });
const deadline = (date: string): DeadlineItem => ({ id: date, title: "Sample deadline", type: "ddl", date });

test("uses a Monday week and compares only equivalent days across a year boundary", () => {
  const todos: TodoItem[] = [
    { id: "1", text: "Sample task", done: true, source: "manual", createdAt: "2024-01-01" },
    { id: "2", text: "Sample task", done: false, source: "manual", createdAt: "2024-01-01" },
  ];
  const stats = weeklyInsights("2025-01-01", todos,
    ["2025-01-06", "2025-01-05", "2024-12-31", "2025-01-01", "2025-01-01junk"].map(deadline),
    [workout("2024-12-30", 20), workout("2024-12-30", 15), workout("2025-01-01"),
      workout("2025-01-01", 40, "rest"), workout("2025-01-02", 60),
      workout("2024-12-25", 35), workout("2024-12-26", 30)]);
  assert.equal(stats.start, "2024-12-30");
  assert.equal(stats.end, "2025-01-05");
  assert.equal(stats.previousThrough, "2024-12-25");
  assert.equal(stats.open, 1);
  assert.equal(stats.completed, 1);
  assert.deepEqual(stats.upcoming.map(({ date }) => date), ["2025-01-01", "2025-01-05"]);
  assert.equal(stats.current.sessions, 3);
  assert.equal(stats.current.timedSessions, 2);
  assert.equal(stats.current.recordedMinutes, 35);
  assert.equal(stats.previous.sessions, 1);
  assert.equal(stats.sessionDelta, 2);
});

test("retains logged sessions with missing or invalid durations and withholds a comparison", () => {
  const stats = weeklyInsights("2026-03-08", [], [], [
    workout("2026-03-08", Infinity), workout("2026-03-08", -10), workout("2026-03-07", 0),
    workout("2026-03-08bad", 100),
  ]);
  assert.equal(stats.start, "2026-03-02");
  assert.equal(stats.current.sessions, 3);
  assert.equal(stats.current.timedSessions, 0);
  assert.equal(stats.current.recordedMinutes, null);
  assert.equal(stats.sessionDelta, null);
  assert.equal(weeklyInsights("2026-03-09", [], [], []).current.sessions, 0);
});
