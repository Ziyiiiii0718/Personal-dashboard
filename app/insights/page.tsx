"use client";

import { useEffect, useState } from "react";
import { loadDeadlines } from "../calendar/storage";
import { Card, PageLayout } from "../components/ui";
import { loadEntries } from "../fitness/storage";
import { todayISO } from "../lib/dates";
import { loadTodos } from "../todo/storage";
import { weeklyInsights } from "./weekly";

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("en", { weekday: "short" });
const formatDate = (date: string) => dateFormat.format(new Date(date + "T12:00:00"));

export default function InsightsPage() {
  const [data, setData] = useState<ReturnType<typeof weeklyInsights> | null>(null);
  useEffect(() => {
    const refresh = () => setData(weeklyInsights(todayISO(), loadTodos(), loadDeadlines(), loadEntries()));
    const frame = requestAnimationFrame(refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (!data) return <PageLayout title="Weekly Insights" loading />;
  const { current, previous, sessionDelta } = data;
  const max = Math.max(1, ...current.days.map(({ count }) => count));

  return (
    <PageLayout title="Weekly Insights">
      <p className="text-muted">{formatDate(data.start)} – {formatDate(data.end)} · Local browser data</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card header={<h2 className="font-semibold text-heading">Task status · Todo</h2>}>
          {data.open + data.completed > 0 ? (
            <>
              <p><strong>{data.open}</strong> open · <strong>{data.completed}</strong> marked done</p>
              <p className="mt-2 text-sm text-muted">Current status across all saved tasks.</p>
            </>
          ) : <p className="text-muted">No tasks saved in this browser.</p>}
        </Card>
        <Card header={<h2 className="font-semibold text-heading">Upcoming deadlines · Calendar</h2>}>
          {data.upcoming.length ? (
            <ul className="space-y-2">
              {data.upcoming.map((deadline) => (
                <li key={deadline.id} className="flex flex-wrap justify-between gap-x-3">
                  <span className="min-w-0 break-words">{deadline.title}</span>
                  <time className="text-sm text-muted" dateTime={deadline.date}>{formatDate(deadline.date)}</time>
                </li>
              ))}
            </ul>
          ) : <p className="text-muted">No deadlines scheduled from today through Sunday.</p>}
        </Card>
      </div>
      <Card header={<h2 className="font-semibold text-heading">Workout log · Fitness</h2>}>
        <p>{current.sessions ? <><strong>{current.sessions}</strong> sessions logged</> : "No workout sessions logged so far this week."}</p>
        <p className="mt-1 text-sm text-muted">
          {current.recordedMinutes === null ? "No workout durations recorded." :
            `${current.recordedMinutes} recorded minutes across ${current.timedSessions} of ${current.sessions} sessions.`}
        </p>
        <ul className="mt-4 space-y-2" aria-label="Daily workout logs">
          {current.days.map(({ date, count }) => (
            <li key={date} className="grid grid-cols-[2.5rem_1fr_6rem] items-center gap-2 text-sm">
              <time dateTime={date}>{dayFormat.format(new Date(date + "T12:00:00"))}</time>
              <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-[#f5e4e9]">
                <div className="h-full rounded-full bg-[#ab5875]" style={{ width: `${count / max * 100}%` }} />
              </div>
              <span className="text-right text-muted">{date > data.today ? "Upcoming" : count ? `${count} logged` : "No logs"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          Previous week through the same weekday ({formatDate(data.previousStart)} – {formatDate(data.previousThrough)}).
          {" "}{previous.sessions ? `${previous.sessions} sessions logged.` : "No sessions logged."}
          {" "}{sessionDelta === null ? "A comparison needs workout logs in both periods." :
            sessionDelta === 0 ? "Same number of logged sessions." : `${Math.abs(sessionDelta)} ${sessionDelta > 0 ? "more" : "fewer"} logged this week.`}
        </p>
        <p className="mt-2 text-sm text-muted">Rest entries are excluded. Days without logs have unknown activity.</p>
      </Card>
    </PageLayout>
  );
}
