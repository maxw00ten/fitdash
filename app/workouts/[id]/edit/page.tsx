"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";

const MUSCLE_GROUPS = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core"];

interface SetRow { weightLb: string; reps: string; rpe: string }
interface ExerciseBlock { exerciseName: string; muscleGroup: string; sets: SetRow[]; notes: string }

function emptyExercise(): ExerciseBlock {
  return { exerciseName: "", muscleGroup: "Chest", sets: [{ weightLb: "", reps: "", rpe: "" }], notes: "" };
}

export default function EditWorkoutPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [exercises, setExercises] = useState<ExerciseBlock[]>([]);
  const [sessionRpe, setSessionRpe] = useState("");
  const [liftNotes, setLiftNotes] = useState("");

  useEffect(() => {
    fetch(`/api/workouts/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setDate(data.date ?? new Date().toISOString().slice(0, 10));
        setSessionRpe(data.perceivedExertion != null ? String(data.perceivedExertion) : "");
        setLiftNotes(data.notes ?? "");
        setExercises(
          data.exercises?.length
            ? data.exercises.map((ex: {
                exerciseName: string;
                muscleGroup: string | null;
                exerciseNotes: string;
                sets: { weightLb: number; reps: number; rpe: number | null }[];
              }) => ({
                exerciseName: ex.exerciseName,
                muscleGroup: ex.muscleGroup ?? "Chest",
                notes: ex.exerciseNotes ?? "",
                sets: ex.sets.map((s) => ({
                  weightLb: String(s.weightLb),
                  reps: String(s.reps),
                  rpe: s.rpe != null ? String(s.rpe) : "",
                })),
              }))
            : [emptyExercise()]
        );
        setLoading(false);
      })
      .catch(() => { setError("Failed to load workout."); setLoading(false); });
  }, [id]);

  const addExercise = () => setExercises((ex) => [...ex, emptyExercise()]);
  const removeExercise = (i: number) => setExercises((ex) => ex.filter((_, idx) => idx !== i));
  const updateExercise = (i: number, k: "exerciseName" | "muscleGroup" | "notes", v: string) =>
    setExercises((ex) => ex.map((b, idx) => idx === i ? { ...b, [k]: v } : b));

  const addSet = (exIdx: number) =>
    setExercises((ex) => ex.map((b, i) => i === exIdx
      ? { ...b, sets: [...b.sets, { weightLb: "", reps: "", rpe: "" }] }
      : b));
  const removeSet = (exIdx: number, setIdx: number) =>
    setExercises((ex) => ex.map((b, i) => i === exIdx
      ? { ...b, sets: b.sets.filter((_, si) => si !== setIdx) }
      : b));
  const updateSet = (exIdx: number, setIdx: number, k: keyof SetRow, v: string) =>
    setExercises((ex) => ex.map((b, i) => i === exIdx
      ? { ...b, sets: b.sets.map((s, si) => si === setIdx ? { ...s, [k]: v } : s) }
      : b));

  const save = async () => {
    setError(null);
    setSaving(true);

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

    try {
      const res = await fetch(`/api/workouts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          sets,
          notes: liftNotes,
          perceivedExertion: sessionRpe ? parseFloat(sessionRpe) : null,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Save failed (${res.status})`);
        setSaving(false);
        return;
      }

      router.push("/workouts");
    } catch {
      setError("Network error — changes not saved.");
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="fit-empty" style={{ marginTop: 80 }}><strong>Loading…</strong></div>;
  }

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs">
          <span>FitDash</span><span className="dim">/</span>
          <span style={{ color: "var(--ink-2)" }}>Edit Workout</span>
        </div>
        <button onClick={() => router.back()} className="fit-btn ghost">Cancel</button>
      </div>

      <div style={{ maxWidth: 640 }}>
        {error && (
          <div style={{ marginBottom: 12, padding: "10px 14px", background: "oklch(0.65 0.26 30 / 0.12)", border: "1px solid oklch(0.65 0.26 30 / 0.4)", borderRadius: 8, fontSize: 13, color: "oklch(0.65 0.26 30)" }}>
            {error}
          </div>
        )}

        {/* Date */}
        <div className="fit-card" style={{ marginBottom: 16 }}>
          <div className="fit-field" style={{ marginBottom: 0 }}>
            <label className="fit-label">Date</label>
            <input className="fit-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        {/* Exercise blocks */}
        {exercises.map((ex, exIdx) => (
          <div key={exIdx} className="fit-card" style={{ marginBottom: 12 }}>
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

            <div style={{ fontSize: 10, color: "var(--ink-5)", display: "grid", gridTemplateColumns: "28px 1fr 1fr 70px 20px", gap: 6, paddingBottom: 6, marginBottom: 6, borderBottom: "1px solid var(--line-soft)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              <span>#</span><span>Weight (lb)</span><span>Reps</span><span>RPE</span><span />
            </div>

            {ex.sets.map((s, setIdx) => (
              <div key={setIdx} style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr 70px 20px", gap: 6, marginBottom: 6, alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "var(--ink-5)", fontFamily: "var(--mono)", textAlign: "center" }}>{setIdx + 1}</span>
                <input className="fit-input" placeholder="lb" type="number" value={s.weightLb} onChange={(e) => updateSet(exIdx, setIdx, "weightLb", e.target.value)} style={{ fontSize: 13 }} />
                <input className="fit-input" placeholder="reps" type="number" value={s.reps} onChange={(e) => updateSet(exIdx, setIdx, "reps", e.target.value)} style={{ fontSize: 13 }} />
                <input className="fit-input" placeholder="1–10" type="number" min="1" max="10" value={s.rpe} onChange={(e) => updateSet(exIdx, setIdx, "rpe", e.target.value)} style={{ fontSize: 13 }} />
                <button
                  onClick={() => ex.sets.length > 1 && removeSet(exIdx, setIdx)}
                  style={{ color: ex.sets.length > 1 ? "var(--ink-5)" : "transparent", fontSize: 16, lineHeight: 1, cursor: ex.sets.length > 1 ? "pointer" : "default" }}
                >×</button>
              </div>
            ))}

            <button className="fit-btn ghost" onClick={() => addSet(exIdx)} style={{ fontSize: 12, marginTop: 4, width: "100%", justifyContent: "center" }}>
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

        <button className="fit-btn" onClick={addExercise} style={{ width: "100%", justifyContent: "center", marginBottom: 12 }}>
          + Add Exercise
        </button>

        <div className="fit-card" style={{ marginBottom: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label className="fit-label">Session RPE (1–10)</label>
              <input className="fit-input" type="number" min="1" max="10" placeholder="7" value={sessionRpe} onChange={(e) => setSessionRpe(e.target.value)} />
            </div>
            <div>
              <label className="fit-label">Session Notes</label>
              <input className="fit-input" placeholder="Felt strong today…" value={liftNotes} onChange={(e) => setLiftNotes(e.target.value)} />
            </div>
          </div>
        </div>

        <button className="fit-btn primary" onClick={save} disabled={saving} style={{ width: "100%", justifyContent: "center", padding: "12px 16px", fontSize: 14 }}>
          {saving ? "Saving…" : "Save Changes"}
        </button>
      </div>
    </>
  );
}
