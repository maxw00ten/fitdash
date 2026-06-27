"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Tab = "lift" | "run" | "sport";

const SPORTS = ["Pickleball", "Squash", "Basketball", "Golf", "Tennis", "Volleyball", "Soccer", "Cycling", "Swimming", "Other"];
const MUSCLE_GROUPS = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core"];

interface SetRow { weightLb: string; reps: string; rpe: string }
interface ExerciseBlock { exerciseName: string; muscleGroup: string; sets: SetRow[]; notes: string }

function emptyExercise(): ExerciseBlock {
  return { exerciseName: "", muscleGroup: "Chest", sets: [{ weightLb: "", reps: "", rpe: "" }], notes: "" };
}

export default function LogPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("lift");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  // Lift state — list of exercise blocks, each with nested sets
  const [exercises, setExercises] = useState<ExerciseBlock[]>([emptyExercise()]);
  const [liftNotes, setLiftNotes] = useState("");
  const [sessionRpe, setSessionRpe] = useState("");

  // Run state
  const [distKm, setDistKm] = useState("");
  const [durationMin, setDurationMin] = useState("");
  const [avgHr, setAvgHr] = useState("");
  const [runNotes, setRunNotes] = useState("");

  // Sport state
  const [sport, setSport] = useState("Pickleball");
  const [sportDur, setSportDur] = useState("");
  const [sportRpe, setSportRpe] = useState("");
  const [sportScore, setSportScore] = useState("");
  const [sportNotes, setSportNotes] = useState("");

  // Exercise-level operations
  const addExercise = () => setExercises((ex) => [...ex, emptyExercise()]);
  const removeExercise = (i: number) => setExercises((ex) => ex.filter((_, idx) => idx !== i));
  const updateExercise = (i: number, k: "exerciseName" | "muscleGroup" | "notes", v: string) =>
    setExercises((ex) => ex.map((b, idx) => idx === i ? { ...b, [k]: v } : b));

  // Set-level operations within an exercise
  const addSet = (exIdx: number) =>
    setExercises((ex) => ex.map((b, i) => i === exIdx
      ? { ...b, sets: [...b.sets, { weightLb: "", reps: "", rpe: "" }] }
      : b
    ));
  const removeSet = (exIdx: number, setIdx: number) =>
    setExercises((ex) => ex.map((b, i) => i === exIdx
      ? { ...b, sets: b.sets.filter((_, si) => si !== setIdx) }
      : b
    ));
  const updateSet = (exIdx: number, setIdx: number, k: keyof SetRow, v: string) =>
    setExercises((ex) => ex.map((b, i) => i === exIdx
      ? { ...b, sets: b.sets.map((s, si) => si === setIdx ? { ...s, [k]: v } : s) }
      : b
    ));

  const save = async () => {
    setSaving(true);
    let body: Record<string, unknown> = { date };

    if (tab === "lift") {
      const sets = exercises.flatMap((ex) =>
        ex.sets
          .filter((s) => ex.exerciseName && s.weightLb && s.reps)
          .map((s, setIdx) => ({
            exerciseName: ex.exerciseName,
            muscleGroup: ex.muscleGroup,
            weightLb: parseFloat(s.weightLb),
            reps: parseInt(s.reps),
            rpe: s.rpe ? parseFloat(s.rpe) : null,
            setIndex: setIdx,
            exerciseNotes: ex.notes,
          }))
      );
      body = { type: "lift", date, sets, notes: liftNotes, perceivedExertion: sessionRpe ? parseFloat(sessionRpe) : null };
    } else if (tab === "run") {
      body = { type: "run", date, distanceKm: parseFloat(distKm), durationMin: parseFloat(durationMin), avgHr: avgHr ? parseInt(avgHr) : null, notes: runNotes };
    } else {
      body = { type: "sport", date, sport, durationMin: parseInt(sportDur), intensity: sportRpe ? parseInt(sportRpe) : null, score: sportScore || null, notes: sportNotes };
    }

    await fetch("/api/workouts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setSaving(false);
    router.push("/workouts");
  };

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs"><span>FitDash</span><span className="dim">/</span><span style={{ color: "var(--ink-2)" }}>Log Workout</span></div>
        <button onClick={() => router.back()} className="fit-btn ghost">Cancel</button>
      </div>

      <div style={{ maxWidth: 640 }}>
        {/* Date */}
        <div className="fit-card" style={{ marginBottom: 16 }}>
          <div className="fit-field" style={{ marginBottom: 0 }}>
            <label className="fit-label">Date</label>
            <input className="fit-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        {/* Type tabs */}
        <div className="fit-tabs">
          <button className={tab === "lift" ? "active" : ""} onClick={() => setTab("lift")}>🏋️ Lifting</button>
          <button className={tab === "run" ? "active" : ""} onClick={() => setTab("run")}>🏃 Run</button>
          <button className={tab === "sport" ? "active" : ""} onClick={() => setTab("sport")}>🎾 Sport / Activity</button>
        </div>

        {/* ── Lifting ── */}
        {tab === "lift" && (
          <div style={{ marginBottom: 16 }}>
            {exercises.map((ex, exIdx) => (
              <div key={exIdx} className="fit-card" style={{ marginBottom: 12 }}>
                {/* Exercise header */}
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
                  <input
                    className="fit-input"
                    placeholder="Exercise name (e.g. Bench Press)"
                    value={ex.exerciseName}
                    onChange={(e) => updateExercise(exIdx, "exerciseName", e.target.value)}
                    style={{ flex: 1, fontSize: 13, fontWeight: 500 }}
                  />
                  <select
                    className="fit-select"
                    value={ex.muscleGroup}
                    onChange={(e) => updateExercise(exIdx, "muscleGroup", e.target.value)}
                    style={{ fontSize: 12, padding: "8px 6px", width: 110 }}
                  >
                    {MUSCLE_GROUPS.map((mg) => <option key={mg}>{mg}</option>)}
                  </select>
                  {exercises.length > 1 && (
                    <button
                      onClick={() => removeExercise(exIdx)}
                      title="Remove exercise"
                      style={{ color: "var(--ink-5)", fontSize: 18, lineHeight: 1, flexShrink: 0, padding: "4px 6px" }}
                    >×</button>
                  )}
                </div>

                {/* Set rows */}
                <div style={{ fontSize: 10, color: "var(--ink-5)", display: "grid", gridTemplateColumns: "28px 1fr 1fr 70px 20px", gap: 6, paddingBottom: 6, marginBottom: 6, borderBottom: "1px solid var(--line-soft)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  <span>#</span><span>Weight (lb)</span><span>Reps</span><span>RPE</span><span />
                </div>
                {ex.sets.map((s, setIdx) => (
                  <div key={setIdx} style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr 70px 20px", gap: 6, marginBottom: 6, alignItems: "center" }}>
                    <span style={{ fontSize: 11, color: "var(--ink-5)", fontFamily: "var(--mono)", textAlign: "center" }}>{setIdx + 1}</span>
                    <input
                      className="fit-input"
                      placeholder="lb"
                      type="number"
                      value={s.weightLb}
                      onChange={(e) => updateSet(exIdx, setIdx, "weightLb", e.target.value)}
                      style={{ fontSize: 13 }}
                    />
                    <input
                      className="fit-input"
                      placeholder="reps"
                      type="number"
                      value={s.reps}
                      onChange={(e) => updateSet(exIdx, setIdx, "reps", e.target.value)}
                      style={{ fontSize: 13 }}
                    />
                    <input
                      className="fit-input"
                      placeholder="1–10"
                      type="number"
                      min="1"
                      max="10"
                      value={s.rpe}
                      onChange={(e) => updateSet(exIdx, setIdx, "rpe", e.target.value)}
                      style={{ fontSize: 13 }}
                    />
                    <button
                      onClick={() => ex.sets.length > 1 && removeSet(exIdx, setIdx)}
                      style={{ color: ex.sets.length > 1 ? "var(--ink-5)" : "transparent", fontSize: 16, lineHeight: 1, cursor: ex.sets.length > 1 ? "pointer" : "default" }}
                      title="Remove set"
                    >×</button>
                  </div>
                ))}

                <button
                  className="fit-btn ghost"
                  onClick={() => addSet(exIdx)}
                  style={{ fontSize: 12, marginTop: 4, width: "100%", justifyContent: "center" }}
                >
                  + Add Set
                </button>

                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--line-soft)" }}>
                  <input
                    className="fit-input"
                    placeholder="Notes (e.g. paused reps, grip width, felt heavy…)"
                    value={ex.notes}
                    onChange={(e) => updateExercise(exIdx, "notes", e.target.value)}
                    style={{ fontSize: 12, color: "var(--ink-3)" }}
                  />
                </div>
              </div>
            ))}

            {/* Add exercise + session fields */}
            <button
              className="fit-btn"
              onClick={addExercise}
              style={{ width: "100%", justifyContent: "center", marginBottom: 12 }}
            >
              + Add Exercise
            </button>

            <div className="fit-card">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label className="fit-label">Session RPE (1–10)</label>
                  <input className="fit-input" type="number" min="1" max="10" placeholder="7" value={sessionRpe} onChange={(e) => setSessionRpe(e.target.value)} />
                </div>
                <div>
                  <label className="fit-label">Notes</label>
                  <input className="fit-input" placeholder="Felt strong today…" value={liftNotes} onChange={(e) => setLiftNotes(e.target.value)} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Run ── */}
        {tab === "run" && (
          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="fit-field">
                <label className="fit-label">Distance (km)</label>
                <input className="fit-input" type="number" step="0.1" placeholder="5.0" value={distKm} onChange={(e) => setDistKm(e.target.value)} />
              </div>
              <div className="fit-field">
                <label className="fit-label">Duration (min)</label>
                <input className="fit-input" type="number" placeholder="30" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} />
              </div>
              <div className="fit-field">
                <label className="fit-label">Avg Heart Rate (bpm)</label>
                <input className="fit-input" type="number" placeholder="155" value={avgHr} onChange={(e) => setAvgHr(e.target.value)} />
              </div>
              <div className="fit-field">
                <label className="fit-label">Notes</label>
                <input className="fit-input" placeholder="Morning run…" value={runNotes} onChange={(e) => setRunNotes(e.target.value)} />
              </div>
            </div>
            {distKm && durationMin && (
              <div style={{ marginTop: 8, padding: "10px 12px", background: "var(--bg-inset)", borderRadius: 8, fontSize: 13 }}>
                <span style={{ color: "var(--ink-4)" }}>Pace: </span>
                <span className="tab-num" style={{ color: "var(--run)" }}>
                  {(() => { const p = parseFloat(durationMin) / parseFloat(distKm); const m = Math.floor(p); const s = Math.round((p - m) * 60); return `${m}:${String(s).padStart(2, "0")}/km`; })()}
                </span>
              </div>
            )}
          </div>
        )}

        {/* ── Sport ── */}
        {tab === "sport" && (
          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="fit-field">
                <label className="fit-label">Sport</label>
                <select className="fit-select" value={sport} onChange={(e) => setSport(e.target.value)}>
                  {SPORTS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="fit-field">
                <label className="fit-label">Duration (min)</label>
                <input className="fit-input" type="number" placeholder="60" value={sportDur} onChange={(e) => setSportDur(e.target.value)} />
              </div>
              <div className="fit-field">
                <label className="fit-label">Intensity (RPE 1–10)</label>
                <input className="fit-input" type="number" min="1" max="10" placeholder="7" value={sportRpe} onChange={(e) => setSportRpe(e.target.value)} />
              </div>
              <div className="fit-field">
                <label className="fit-label">Score (optional)</label>
                <input className="fit-input" placeholder="21-15" value={sportScore} onChange={(e) => setSportScore(e.target.value)} />
              </div>
              <div className="fit-field" style={{ gridColumn: "span 2" }}>
                <label className="fit-label">Notes</label>
                <input className="fit-input" placeholder="Great match…" value={sportNotes} onChange={(e) => setSportNotes(e.target.value)} />
              </div>
            </div>
          </div>
        )}

        <button
          className="fit-btn primary"
          onClick={save}
          disabled={saving}
          style={{ width: "100%", justifyContent: "center", padding: "12px 16px", fontSize: 14 }}
        >
          {saving ? "Saving…" : "Save Workout"}
        </button>
      </div>
    </>
  );
}
