"use client";
import { useEffect, useState } from "react";
import { WeeklyBarChart, AreaChart } from "@/components/Charts";

interface LiftData {
  prs: { exercise: { name: string; muscleGroup: string | null }; maxWeightLb: number; maxReps: number; date: string; prLast: number }[];
  weeklyVolume: { label: string; value: number }[];
  muscleVolume: { muscle: string; vol: number; pct: number }[];
  totalSessions: number;
  totalVolume: number;
  recentWorkouts: { id: string; date: string; volume: number; exercises: string[]; sets: number }[];
}

const MUSCLE_COLORS: Record<string, string> = {
  Chest: "var(--lift)", Shoulders: "oklch(0.72 0.18 175)", Back: "oklch(0.68 0.18 205)",
  Legs: "oklch(0.76 0.16 100)", Triceps: "oklch(0.74 0.16 145)", Biceps: "oklch(0.72 0.18 155)",
};

export default function LiftingPage() {
  const [data, setData] = useState<LiftData | null>(null);
  const [range, setRange] = useState("1");

  useEffect(() => {
    fetch(`/api/lifting?weeks=${range}`).then((r) => r.json()).then(setData).catch(console.error);
  }, [range]);

  const avgSession = data && data.totalSessions > 0 ? Math.round(data.totalVolume / data.totalSessions) : 0;
  const volTrend = data?.weeklyVolume.map((w) => w.value) ?? [];
  const volLabels = data?.weeklyVolume.map((w) => w.label) ?? [];

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs"><span>FitDash</span><span className="dim">/</span><span style={{ color: "var(--ink-2)" }}>Lifting</span></div>
        <div className="fit-range">
          {(["1", "4", "8", "12"] as const).map((r) => (
            <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r === "1" ? "This Week" : `${r}W`}</button>
          ))}
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
        <div className="fit-stat"><div className="lbl">Sessions</div><div className="val">{data?.totalSessions ?? 0}</div><div className="sub">{range === "1" ? "this week" : `last ${range} weeks`}</div></div>
        <div className="fit-stat"><div className="lbl">Total Volume</div><div className="val">{data ? `${(data.totalVolume / 1000).toFixed(0)}k` : "—"}</div><div className="sub">lb lifted</div></div>
        <div className="fit-stat"><div className="lbl">Avg / Session</div><div className="val">{avgSession ? `${(avgSession / 1000).toFixed(1)}k` : "—"}</div><div className="sub">lb per session</div></div>
      </div>

      <div className="fit-grid" style={{ marginBottom: 24 }}>
        {/* Volume chart + muscle breakdown */}
        <div className="col-8">
          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div className="fit-card-h"><div className="title"><span className="num">01</span><span>Weekly Volume</span></div></div>
            <WeeklyBarChart data={data?.weeklyVolume ?? []} color="var(--lift)" fmt={(v) => `${(v / 1000).toFixed(1)}k lb`} height={160} />
          </div>

          <div className="fit-card">
            <div className="fit-card-h"><div className="title"><span className="num">02</span><span>Volume by Muscle Group</span></div></div>
            {data?.muscleVolume.length === 0 || !data ? (
              <div className="fit-empty"><strong>No data</strong>Log some lifting sessions.</div>
            ) : (
              data.muscleVolume.map((m) => (
                <div key={m.muscle} className="fit-hbar-row">
                  <span style={{ fontSize: 12.5, color: "var(--ink-3)" }}>{m.muscle}</span>
                  <div className="fit-hbar"><div className="fill" style={{ width: `${m.pct}%`, background: MUSCLE_COLORS[m.muscle] ?? "var(--lift)" }} /></div>
                  <span className="tab-num" style={{ fontSize: 12, color: "var(--ink-4)", textAlign: "right" }}>{(m.vol / 1000).toFixed(0)}k</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* PRs */}
        <div className="col-4">
          <div className="fit-card" style={{ height: "100%" }}>
            <div className="fit-card-h"><div className="title"><span className="num">03</span><span>Personal Records</span></div></div>
            {!data || data.prs.length === 0 ? (
              <div className="fit-empty"><strong>No PRs yet</strong>Log your first lifting session.</div>
            ) : (
              <div className="fit-list">
                {data.prs.slice(0, 12).map((pr) => {
                  const isPR = pr.maxWeightLb > pr.prLast;
                  return (
                    <div key={pr.exercise.name} className="fit-row" style={{ gridTemplateColumns: "1fr" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <div style={{ fontSize: 13, color: "var(--ink)", display: "flex", alignItems: "center", gap: 6 }}>
                            {pr.exercise.name}
                            {isPR && <span className="pr-badge">PR</span>}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--ink-5)", marginTop: 2 }}>{pr.exercise.muscleGroup} · {new Date(pr.date + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                        </div>
                        <div className="tab-num" style={{ fontSize: 15, color: pr.maxWeightLb === 0 ? "var(--ink-3)" : "var(--ink)", textAlign: "right" }}>
                          {pr.maxWeightLb === 0 ? "BW" : `${pr.maxWeightLb} lb`}
                          <div style={{ fontSize: 10.5, color: "var(--ink-5)", marginTop: 1 }}>× {pr.maxReps}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent sessions */}
      <div className="fit-card">
        <div className="fit-card-h"><div className="title"><span className="num">04</span><span>Recent Sessions</span></div></div>
        {!data || data.recentWorkouts.length === 0 ? (
          <div className="fit-empty"><strong>No sessions yet</strong></div>
        ) : (
          <div className="fit-list">
            {data.recentWorkouts.map((w) => (
              <div key={w.id} className="fit-row">
                <div className="lead">
                  <div className="fit-row icon-wrap lift">🏋️</div>
                  <div className="meta">
                    <div className="name">{w.exercises.slice(0, 3).join(", ")}{w.exercises.length > 3 ? ` +${w.exercises.length - 3}` : ""}</div>
                    <div className="sub">{new Date(w.date + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {w.sets} sets</div>
                  </div>
                </div>
                <div className="val">{(w.volume / 1000).toFixed(1)}k lb</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
