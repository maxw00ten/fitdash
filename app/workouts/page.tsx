"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const SPORT_EMOJI: Record<string, string> = {
  pickleball: "🥒", squash: "🟡", basketball: "🏀", golf: "⛳",
  tennis: "🎾", volleyball: "🏐", soccer: "⚽", cycling: "🚴",
  swimming: "🏊", other: "🏅",
};

interface DayData {
  workouts: {
    id: string;
    garminId: string | null;
    garminSport: string | null;
    avgHr: number | null;
    calories: number | null;
    strengthSets: { weightLb: number; reps: number; exercise: { name: string; muscleGroup: string | null } }[];
  }[];
  runs: { id: string; distance: number; distanceUnit: string; durationMin: number; avgHr: number | null }[];
  sports: { id: string; sport: string; durationMin: number; avgHr: number | null }[];
}
interface WeekData { week: string; start: string; end: string; days: Record<string, DayData> }

function currentWeek() {
  const today = new Date();
  const day = today.getDay() === 0 ? 7 : today.getDay();
  const mon = new Date(today);
  mon.setDate(today.getDate() - day + 1);
  const jan4 = new Date(mon.getFullYear(), 0, 4);
  const jan4day = jan4.getDay() === 0 ? 7 : jan4.getDay();
  const w1Mon = new Date(jan4);
  w1Mon.setDate(jan4.getDate() - jan4day + 1);
  const wk = Math.round((mon.getTime() - w1Mon.getTime()) / (7 * 86400000)) + 1;
  return `${mon.getFullYear()}-W${String(wk).padStart(2, "0")}`;
}

function offsetWeek(week: string, delta: number): string {
  const [yearStr, wkStr] = week.split("-W");
  let wk = parseInt(wkStr) + delta;
  let year = parseInt(yearStr);
  if (wk < 1) { year--; wk += 52; }
  if (wk > 52) { year++; wk -= 52; }
  return `${year}-W${String(wk).padStart(2, "0")}`;
}

export default function WorkoutsPage() {
  const [week, setWeek] = useState(currentWeek);
  const [data, setData] = useState<WeekData | null>(null);
  const [filter, setFilter] = useState<"all" | "lift" | "run" | "sport">("all");
  const today = new Date().toISOString().slice(0, 10);

  const load = useCallback((w: string) => {
    fetch(`/api/workouts?week=${w}`).then((r) => r.json()).then(setData).catch(console.error);
  }, []);

  useEffect(() => { load(week); }, [week, load]);

  const weekLabel = data
    ? `${new Date(data.start.slice(0, 10) + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${new Date(data.end.slice(0, 10) + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
    : "Loading…";

  const days = data ? Object.entries(data.days) : [];

  const allActivities = days.flatMap(([date, d]) => {
    const rows = [];
    if (filter === "all" || filter === "lift") {
      for (const w of d.workouts) {
        const isStub = w.strengthSets.length === 0 && !!w.garminId;
        const vol = w.strengthSets.reduce((s, x) => s + x.weightLb * x.reps, 0);
        const muscles = [...new Set(w.strengthSets.map((s) => s.exercise.muscleGroup).filter(Boolean))].slice(0, 2).join(" + ");
        const label = isStub ? "Garmin strength session" : (muscles || "Lifting");
        const meta = isStub
          ? `${w.avgHr ? `♥ ${w.avgHr} bpm` : ""}${w.calories ? ` · ${w.calories} cal` : ""} · add sets →`
          : `${w.strengthSets.length} sets · ${Math.round(vol).toLocaleString()} lb`;
        rows.push({ date, type: "lift" as const, label, meta: meta.trim().replace(/^·\s*/, ""), id: w.id, isStub });
      }
    }
    if (filter === "all" || filter === "run") {
      for (const r of d.runs) {
        const pace = r.distance > 0 ? r.durationMin / r.distance : 0;
        const min = Math.floor(pace); const sec = Math.round((pace - min) * 60);
        rows.push({ date, type: "run" as const, label: `${r.distance.toFixed(1)} ${r.distanceUnit} run`, meta: `${Math.floor(r.durationMin)}m · ${min}:${String(sec).padStart(2, "0")}/${r.distanceUnit}`, id: r.id, isStub: false });
      }
    }
    if (filter === "all" || filter === "sport") {
      for (const s of d.sports) {
        rows.push({ date, type: "sport" as const, label: s.sport, meta: `${s.durationMin} min${s.avgHr ? ` · ♥ ${s.avgHr} bpm` : ""}`, id: s.id, isStub: false });
      }
    }
    return rows;
  });

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs">
          <span>FitDash</span><span className="dim">/</span><span style={{ color: "var(--ink-2)" }}>Workouts</span>
        </div>
        <Link href="/workouts/log" className="fit-btn primary">+ Log Workout</Link>
      </div>

      {/* Week navigation */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div className="fit-week-nav">
          <button className="fit-btn ghost" onClick={() => setWeek((w) => offsetWeek(w, -1))}>← Prev</button>
          <span className="fit-week-nav wk-label">{weekLabel}</span>
          <button className="fit-btn ghost" onClick={() => setWeek((w) => offsetWeek(w, 1))} disabled={week >= currentWeek()}>Next →</button>
          {week !== currentWeek() && <button className="fit-btn ghost" onClick={() => setWeek(currentWeek())}>Today</button>}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {(["all", "lift", "run", "sport"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className="fit-btn" style={{ textTransform: "capitalize", ...(filter === f ? { background: "var(--bg-elev-2)", borderColor: "var(--line-strong)" } : {}) }}>
              {f === "all" ? "All" : f === "lift" ? "Lifting" : f === "run" ? "Running" : "Activities"}
            </button>
          ))}
        </div>
      </div>

      {/* 7-day grid */}
      <div className="fit-week-grid" style={{ marginBottom: 24 }}>
        {days.map(([date, d], idx) => {
          const hasLift = d.workouts.length > 0;
          const hasRun = d.runs.length > 0;
          const hasSport = d.sports.length > 0;
          const hasActivity = hasLift || hasRun || hasSport;
          const dayNum = parseInt(date.split("-")[2]);
          const firstRun = d.runs[0];
          return (
            <div key={date} className={`fit-day-card${hasActivity ? " has-activity" : ""}${date === today ? " today" : ""}`}>
              <div className="day-name">{DAY_NAMES[idx]}</div>
              <div className="day-num">{dayNum}</div>
              <div className="day-dots">
                {hasLift  && <div className="fit-dot lift" title="Lifting" />}
                {hasRun   && <div className="fit-dot run" title="Running" />}
                {hasSport && <div className="fit-dot sport" title="Sport" />}
              </div>
              {hasLift  && <div style={{ fontSize: 10.5, color: "var(--ink-4)", marginTop: 6 }}>{d.workouts[0].strengthSets.length > 0 ? `${d.workouts[0].strengthSets.length} sets` : "Strength"}</div>}
              {hasRun   && <div style={{ fontSize: 10.5, color: "var(--run)", marginTop: hasLift ? 2 : 6 }}>{firstRun.distance.toFixed(1)} {firstRun.distanceUnit}</div>}
              {hasSport && <div style={{ fontSize: 10.5, color: "var(--sport)", marginTop: (hasLift || hasRun) ? 2 : 6 }}>{d.sports[0].sport}</div>}
            </div>
          );
        })}
      </div>

      {/* Activity list */}
      <div className="fit-card">
        <div className="fit-card-h">
          <div className="title"><span className="num">Week log</span></div>
          <span className="muted" style={{ fontSize: 12 }}>{allActivities.length} {allActivities.length === 1 ? "session" : "sessions"}</span>
        </div>
        {allActivities.length === 0 ? (
          <div className="fit-empty">
            <strong>Rest week?</strong>
            <Link href="/workouts/log" style={{ color: "var(--accent)", textDecoration: "none" }}>Log a workout →</Link>
          </div>
        ) : (
          <div className="fit-list">
            {allActivities.map((item, i) => (
              <div key={i} className="fit-row">
                <div className="lead">
                  <div className={`fit-row icon-wrap ${item.type}`}>{item.type === "lift" ? "🏋️" : item.type === "run" ? "🏃" : (SPORT_EMOJI[item.label.toLowerCase()] ?? "🏅")}</div>
                  <div className="meta">
                    <div className="name" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {item.label}
                      {item.isStub && <span style={{ fontSize: 10, background: "var(--bg-elev-2)", border: "1px solid var(--line-soft)", borderRadius: 4, padding: "1px 5px", color: "var(--ink-4)" }}>needs sets</span>}
                    </div>
                    <div className="sub">{new Date(item.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="val">{item.meta}</div>
                  {item.type === "lift" && (
                    <Link
                      href={`/workouts/${item.id}/edit`}
                      style={{ fontSize: 11, color: "var(--accent-ink)", textDecoration: "none", padding: "4px 10px", background: "var(--accent)", borderRadius: 5, whiteSpace: "nowrap", fontWeight: 600 }}
                    >
                      Edit
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
