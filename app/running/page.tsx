"use client";
import { useEffect, useState } from "react";
import { WeeklyBarChart, AreaChart } from "@/components/Charts";

interface RunData {
  totalRuns: number;
  totalDistance: number;
  distanceUnit: string;
  longestRun: number;
  bestPace: string | null;
  avgPace: string | null;
  avgHr: number | null;
  latestVo2: number | null;
  weeklyMileage: { label: string; value: number }[];
  paceTrend: { label: string; value: number }[];
  vo2Trend: { label: string; value: number }[];
  recentRuns: {
    id: string; date: string; distance: number; distanceUnit: string;
    durationMin: number; pace: string | null; paceSource: "garmin" | "computed";
    avgHr: number | null; calories: number | null; vo2MaxEstimate: number | null;
    trainingEffect: number | null; avgCadence: number | null; notes: string | null;
  }[];
}

function teLabel(te: number | null) {
  if (!te) return null;
  if (te >= 4) return { text: "Highly improving", color: "oklch(0.65 0.26 30)" };
  if (te >= 3) return { text: "Improving", color: "oklch(0.72 0.22 145)" };
  if (te >= 2) return { text: "Maintaining", color: "var(--accent)" };
  return { text: "Minor", color: "var(--ink-5)" };
}

export default function RunningPage() {
  const [data, setData] = useState<RunData | null>(null);
  const [range, setRange] = useState("1");

  useEffect(() => {
    fetch(`/api/running?weeks=${range}`).then((r) => r.json()).then(setData).catch(console.error);
  }, [range]);

  const unit = data?.distanceUnit ?? "mi";
  const maxDist = data?.recentRuns.reduce((m, r) => Math.max(m, r.distance), 0) ?? 1;

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs"><span>FitDash</span><span className="dim">/</span><span style={{ color: "var(--ink-2)" }}>Running</span></div>
        <div className="fit-range">
          {(["1", "4", "8", "12"] as const).map((r) => (
            <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r === "1" ? "This Week" : `${r}W`}</button>
          ))}
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 24 }}>
        <div className="fit-stat">
          <div className="lbl">Runs</div>
          <div className="val" style={{ color: "var(--run)" }}>{data?.totalRuns ?? 0}</div>
          <div className="sub">this period</div>
        </div>
        <div className="fit-stat">
          <div className="lbl">Distance</div>
          <div className="val">{data?.totalDistance ?? 0}</div>
          <div className="sub">{unit} total</div>
        </div>
        <div className="fit-stat">
          <div className="lbl">Longest</div>
          <div className="val">{data?.longestRun ?? 0}</div>
          <div className="sub">{unit}</div>
        </div>
        <div className="fit-stat">
          <div className="lbl">Best Pace</div>
          <div className="val" style={{ fontSize: 18 }}>{data?.bestPace ?? "—"}</div>
          <div className="sub">fastest this period</div>
        </div>
        <div className="fit-stat">
          <div className="lbl">Avg HR</div>
          <div className="val" style={{ color: "oklch(0.65 0.26 30)" }}>{data?.avgHr ? `${data.avgHr}` : "—"}</div>
          <div className="sub">{data?.latestVo2 ? `VO₂ ${data.latestVo2.toFixed(1)}` : "bpm avg"}</div>
        </div>
      </div>

      {/* Weekly distance — full width */}
      <div className="fit-card" style={{ marginBottom: 20 }}>
        <div className="fit-card-h">
          <div className="title"><span className="num">01</span><span>Weekly Distance</span></div>
          <span className="muted" style={{ fontSize: 11 }}>{unit}/week</span>
        </div>
        <WeeklyBarChart data={data?.weeklyMileage ?? []} color="var(--run)" fmt={(v) => `${v.toFixed(1)} ${unit}`} height={180} />
      </div>

      {/* Pace + VO2 side by side */}
      <div className="fit-grid" style={{ marginBottom: 20 }}>
        <div className="col-6">
          <div className="fit-card" style={{ height: "100%" }}>
            <div className="fit-card-h">
              <div className="title"><span className="num">02</span><span>Pace Trend</span></div>
              <span className="muted" style={{ fontSize: 11 }}>lower = faster</span>
            </div>
            {(data?.paceTrend.length ?? 0) < 2 ? (
              <div className="fit-empty" style={{ height: 140 }}><strong>Not enough data</strong></div>
            ) : (
              <AreaChart
                data={data!.paceTrend.map((p) => p.value)}
                labels={data!.paceTrend.map((p) => p.label)}
                height={140}
                color="var(--run)"
                fmt={(v) => `${Math.floor(v)}:${String(Math.round((v % 1) * 60)).padStart(2, "0")}/${unit}`}
              />
            )}
          </div>
        </div>
        <div className="col-6">
          <div className="fit-card" style={{ height: "100%" }}>
            <div className="fit-card-h">
              <div className="title"><span className="num">03</span><span>VO₂ Max Trend</span></div>
              <span className="muted" style={{ fontSize: 11 }}>Garmin estimate</span>
            </div>
            {(data?.vo2Trend.length ?? 0) < 2 ? (
              <div className="fit-empty" style={{ height: 140 }}><strong>No VO₂ data</strong></div>
            ) : (
              <AreaChart
                data={data!.vo2Trend.map((p) => p.value)}
                labels={data!.vo2Trend.map((p) => p.label)}
                height={140}
                color="oklch(0.62 0.22 255)"
                fmt={(v) => v.toFixed(1)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Run log */}
      <div className="fit-card">
        <div className="fit-card-h">
          <div className="title"><span className="num">04</span><span>Run Log</span></div>
          <span className="muted" style={{ fontSize: 12 }}>{data?.recentRuns.length ?? 0} runs</span>
        </div>
        {!data || data.recentRuns.length === 0 ? (
          <div className="fit-empty"><strong>No runs logged yet</strong>Sync Garmin or log manually.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {/* Table header */}
            <div style={{ display: "grid", gridTemplateColumns: "110px 1fr 90px 64px 60px 60px 56px", gap: 8, padding: "6px 16px", borderBottom: "1px solid var(--line-soft)", fontSize: 10, color: "var(--ink-5)", fontFamily: "var(--mono)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              <span>Date</span>
              <span>Distance</span>
              <span style={{ textAlign: "right" }}>Pace</span>
              <span style={{ textAlign: "right" }}>Elapsed</span>
              <span style={{ textAlign: "right" }}>HR</span>
              <span style={{ textAlign: "right" }}>Cal</span>
              <span style={{ textAlign: "right" }}>VO₂</span>
            </div>
            {data.recentRuns.map((r) => {
              const te = teLabel(r.trainingEffect);
              const barPct = maxDist > 0 ? (r.distance / maxDist) * 100 : 0;
              const totalMin = Math.floor(r.durationMin);
              const elapsedStr = totalMin >= 60
                ? `${Math.floor(totalMin / 60)}h ${totalMin % 60}m`
                : `${totalMin}m`;
              return (
                <div key={r.id} style={{ borderBottom: "1px solid var(--line-soft)" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "110px 1fr 90px 64px 60px 60px 56px", gap: 8, padding: "10px 16px", alignItems: "center" }}>
                    <div style={{ fontSize: 11.5, color: "var(--ink-3)", fontFamily: "var(--mono)" }}>
                      {new Date(r.date + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                    </div>
                    <div>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
                        <span style={{ fontSize: 15, fontWeight: 600, color: "var(--ink)" }}>{r.distance.toFixed(1)}</span>
                        <span style={{ fontSize: 11, color: "var(--ink-4)", fontFamily: "var(--mono)" }}>{r.distanceUnit}</span>
                        {te && (
                          <span style={{ fontSize: 9.5, padding: "1px 5px", borderRadius: 3, background: te.color + "22", color: te.color, border: `1px solid ${te.color}44`, marginLeft: 4 }}>
                            {te.text}
                          </span>
                        )}
                        {r.avgCadence && (
                          <span style={{ fontSize: 9.5, color: "var(--ink-5)", fontFamily: "var(--mono)", marginLeft: 2 }}>{r.avgCadence} spm</span>
                        )}
                      </div>
                      <div style={{ marginTop: 4, height: 3, borderRadius: 2, background: "var(--line-soft)", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${barPct}%`, background: "var(--run)", borderRadius: 2 }} />
                      </div>
                    </div>
                    <div style={{ textAlign: "right", fontSize: 12.5, fontFamily: "var(--mono)", color: "var(--run)", fontWeight: 500 }}>
                      {r.pace ?? "—"}
                      {r.pace && r.paceSource === "computed" && (
                        <span title="Estimated from elapsed time" style={{ fontSize: 9, color: "var(--ink-5)", marginLeft: 2 }}>~</span>
                      )}
                    </div>
                    <div style={{ textAlign: "right", fontSize: 12, fontFamily: "var(--mono)", color: "var(--ink-4)" }}>
                      {elapsedStr}
                    </div>
                    <div style={{ textAlign: "right", fontSize: 12, fontFamily: "var(--mono)", color: r.avgHr ? "oklch(0.65 0.26 30)" : "var(--ink-5)" }}>
                      {r.avgHr ?? "—"}
                    </div>
                    <div style={{ textAlign: "right", fontSize: 11.5, fontFamily: "var(--mono)", color: "var(--ink-4)" }}>
                      {r.calories ?? "—"}
                    </div>
                    <div style={{ textAlign: "right", fontSize: 12, fontFamily: "var(--mono)", color: "oklch(0.62 0.22 255)" }}>
                      {r.vo2MaxEstimate?.toFixed(1) ?? "—"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
