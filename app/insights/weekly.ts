import type { DeadlineItem } from "../calendar/types";
import type { WorkoutEntry } from "../fitness/types";
import { addDays } from "../lib/dates";
import type { TodoItem } from "../todo/types";

function isCalendarDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;
}

function workoutWindow(workouts: WorkoutEntry[], start: string, end: string) {
  const days = Array.from({ length: 7 }, (_, index) => ({
    date: addDays(start, index),
    count: 0,
  }));
  let recordedMinutes = 0;
  let timedSessions = 0;
  for (const workout of workouts) {
    if (workout.category === "rest" || workout.dateISO > end) continue;
    const day = days.find(({ date }) => date === workout.dateISO);
    if (!day) continue;
    day.count += 1;
    const duration = workout.durationMin;
    if (typeof duration === "number" && Number.isFinite(duration) && duration > 0) {
      recordedMinutes += duration;
      timedSessions += 1;
    }
  }
  return {
    days,
    sessions: days.reduce((total, day) => total + day.count, 0),
    timedSessions,
    recordedMinutes: timedSessions ? recordedMinutes : null,
  };
}

export function weeklyInsights(
  today: string,
  todos: TodoItem[],
  deadlines: DeadlineItem[],
  workouts: WorkoutEntry[]
) {
  const weekday = new Date(today + "T12:00:00").getDay();
  const start = addDays(today, -((weekday + 6) % 7));
  const end = addDays(start, 6);
  const previousStart = addDays(start, -7);
  const previousThrough = addDays(today, -7);
  const current = workoutWindow(workouts, start, today);
  const previous = workoutWindow(workouts, previousStart, previousThrough);
  return {
    start, end, today, previousStart, previousThrough,
    completed: todos.filter(({ done }) => done).length,
    open: todos.filter(({ done }) => !done).length,
    upcoming: deadlines.filter(({ date }) =>
      date >= today && date <= end && isCalendarDate(date)
    ).sort((a, b) => a.date.localeCompare(b.date)),
    current,
    previous,
    sessionDelta: current.sessions && previous.sessions
      ? current.sessions - previous.sessions
      : null,
  };
}
