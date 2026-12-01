"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./components/Icon";
import { getDashboardData, type DashboardData } from "./lib/dashboard-data";
import { loadTodos, saveTodos } from "./todo/storage";

function Module({ title, icon, href, action, className = "", children }: {
  title: string;
  icon: IconName;
  href: string;
  action: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article className={`dashboard-module ${className}`}>
      <div className="dashboard-module-heading">
        <span className="module-icon"><Icon name={icon} /></span>
        <h3>{title}</h3>
      </div>
      <div className="dashboard-module-body">{children}</div>
      <Link className="dashboard-action" href={href}>{action}<Icon name="arrow" size={16} /></Link>
    </article>
  );
}

export default function DashboardPage() {
  const [snapshot, setSnapshot] = useState<{ date: Date; data: DashboardData } | null>(null);

  useEffect(() => {
    // Read the local date and browser storage after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSnapshot({ date: new Date(), data: getDashboardData() });
  }, []);

  function completeTodo(id: string) {
    saveTodos(loadTodos().map((todo) => todo.id === id ? { ...todo, done: true } : todo));
    setSnapshot({ date: new Date(), data: getDashboardData() });
  }

  const hour = snapshot?.date.getHours();
  const greeting = hour == null ? "Welcome back" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="planner-content dashboard">
      <header className="dashboard-hero">
        <div>
          {snapshot && (
            <p className="dashboard-date"><Icon name="calendar" size={16} />
              {snapshot.date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </p>
          )}
          <h1>{greeting}.</h1>
          <p className="dashboard-welcome">What would you like to make time for today?</p>
        </div>
        <div className="hero-botanical" aria-hidden="true">
          <span className="hero-stem"><i /><i /><i /></span>
          <span className="hero-stem hero-stem-small"><i /><i /><i /></span>
          <span className="hero-spark hero-spark-top">✦</span>
          <span className="hero-spark hero-spark-bottom">✦</span>
        </div>
      </header>
      {snapshot ? <Overview data={snapshot.data} completeTodo={completeTodo} /> : <p role="status">Loading your planner…</p>}
    </div>
  );
}

function Overview({ data: { todos, deadlines, diet, fitness, weight }, completeTodo }: {
  data: DashboardData;
  completeTodo: (id: string) => void;
}) {
  const doneCount = todos.total - todos.remaining;
  return (
    <>
      <section aria-labelledby="plan-title">
        <h2 id="plan-title" className="dashboard-section-title">Your plan</h2>
        <div className="dashboard-plan">
          <Module title="Today’s tasks" icon="todo" href="/todo" action={todos.total ? "View all tasks" : "Add a task"}>
            {todos.total > 0 ? (
              <>
                <div className="task-progress">
                  <p aria-live="polite">{doneCount} of {todos.total} complete</p>
                  <progress aria-label="Tasks completed" value={doneCount} max={todos.total} />
                </div>
                {todos.preview.length ? (
                  <ul className="dashboard-list">
                    {todos.preview.map((todo) => (
                      <li key={todo.id}>
                        <label className="dashboard-task">
                          <input type="checkbox" checked={false} onChange={() => completeTodo(todo.id)} />
                          <span>{todo.text}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                ) : <p>You’ve checked everything off.</p>}
              </>
            ) : <p>Your list is clear. Give yourself one small thing to start with.</p>}
          </Module>
          <Module title="Upcoming deadlines" icon="calendar" href="/calendar" action="Open calendar" className="module-calendar">
            {deadlines.upcoming.length ? (
              <ul className="dashboard-list">
                {deadlines.upcoming.map((deadline) => {
                  const date = new Date(deadline.date + "T00:00:00");
                  return (
                    <li className="deadline-row" key={deadline.id}>
                      <time dateTime={deadline.date}>
                        {date.toLocaleDateString(undefined, { month: "short" })}
                        <strong>{date.getDate()}</strong>
                      </time>
                      <div><strong>{deadline.title}</strong><p>{deadline.type === "exam" ? "Exam" : "Deadline"}</p></div>
                    </li>
                  );
                })}
              </ul>
            ) : <p>No deadlines in the next seven days.</p>}
          </Module>
        </div>
      </section>
      <section aria-labelledby="wellness-title">
        <h2 id="wellness-title" className="dashboard-section-title">Wellness</h2>
        <div className="dashboard-wellness">
          <Module title="Meals today" icon="diet" href="/diet" action={diet.mealsLogged ? "View meal log" : "Log a meal"} className="module-diet">
            <p><strong className="dashboard-number">{diet.mealsLogged}</strong> / 6 meals logged</p>
            <div className="meal-progress" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => <span key={index} data-filled={index < diet.mealsLogged} />)}
            </div>
            {diet.totalCal > 0 && <p>{diet.totalCal} kcal{diet.totalProtein > 0 && ` · ${diet.totalProtein} g protein`}</p>}
            {diet.mealsLogged > 0 && diet.missingMealTypes.length > 0 && <p>Still open · {diet.missingMealTypes.join(", ")}</p>}
            {diet.mealsLogged === 0 && <p>Your meal log is ready when you are.</p>}
          </Module>
          <Module title="Movement today" icon="fitness" href="/fitness" action={fitness.sessions ? "View workouts" : "Log a workout"} className="module-fitness">
            <p><strong className="dashboard-number">{fitness.sessions}</strong> {fitness.sessions === 1 ? "session" : "sessions"}{fitness.durationMin > 0 && ` · ${fitness.durationMin} min`}</p>
            <p>{fitness.categories.length ? fitness.categories.join(", ") : "A little movement counts, too."}</p>
          </Module>
          <Module title="Weight" icon="weight" href="/weight" action={weight.latest == null ? "Add a weigh-in" : "View trend"} className="module-weight">
            {weight.latest == null ? <p>Your first weigh-in will appear here.</p> : (
              <>
                <p><strong className="dashboard-number">{weight.latest}</strong> kg</p>
                {weight.goal != null && <p>Goal {weight.goal} kg{weight.delta != null && (weight.delta === 0 ? " · at goal" : ` · ${Math.abs(weight.delta).toFixed(1)} kg ${weight.delta > 0 ? "below" : "above"} goal`)}</p>}
              </>
            )}
          </Module>
        </div>
      </section>
      <section aria-labelledby="personal-title">
        <h2 id="personal-title" className="dashboard-section-title">Your space</h2>
        <div className="dashboard-shortcuts">
          <Link href="/goals"><span className="module-icon"><Icon name="goals" /></span><span>Goals</span><Icon name="arrow" size={17} /></Link>
          <Link href="/diary"><span className="module-icon"><Icon name="diary" /></span><span>Private diary</span><Icon name="arrow" size={17} /></Link>
        </div>
      </section>
    </>
  );
}
