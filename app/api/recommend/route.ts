import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const PUSH_EXERCISES: Record<string, { sets: number; reps: string; muscles: string[] }> = {
  "Bench Press":      { sets: 4, reps: "5–6",  muscles: ["Chest"] },
  "Overhead Press":   { sets: 4, reps: "6–8",  muscles: ["Shoulders"] },
  "Incline DB Press": { sets: 3, reps: "8–10", muscles: ["Chest"] },
  "Lateral Raise":    { sets: 4, reps: "12–15",muscles: ["Shoulders"] },
  "Tricep Pushdown":  { sets: 3, reps: "10–12",muscles: ["Triceps"] },
};
const PULL_EXERCISES: Record<string, { sets: number; reps: string; muscles: string[] }> = {
  "Deadlift":   { sets: 4, reps: "4–5",  muscles: ["Back"] },
  "Barbell Row":{ sets: 4, reps: "6–8",  muscles: ["Back"] },
  "Pull-up":    { sets: 3, reps: "8–10", muscles: ["Back"] },
  "Face Pull":  { sets: 3, reps: "12–15",muscles: ["Shoulders"] },
  "Bicep Curl": { sets: 3, reps: "10–12",muscles: ["Biceps"] },
};
const LEG_EXERCISES: Record<string, { sets: number; reps: string; muscles: string[] }> = {
  "Back Squat":        { sets: 4, reps: "4–6",  muscles: ["Legs"] },
  "Romanian Deadlift": { sets: 3, reps: "8–10", muscles: ["Legs"] },
  "Leg Press":         { sets: 3, reps: "10–12",muscles: ["Legs"] },
  "Leg Curl":          { sets: 3, reps: "10–12",muscles: ["Legs"] },
  "Calf Raise":        { sets: 4, reps: "15–20",muscles: ["Legs"] },
};

export async function POST(req: NextRequest) {
  try {
    const { target_muscles = [], modality = "strength", available_time_min = 60, equipment = [] } = await req.json();
    const targets: string[] = Array.isArray(target_muscles) ? target_muscles : [];

    // Pull recent workout history (last 7 days) to avoid overtraining
    const since = new Date();
    since.setDate(since.getDate() - 7);

    const [recentWorkouts, allSets, goals] = await Promise.all([
      prisma.workout.findMany({
        where: { date: { gte: since } },
        include: { strengthSets: { include: { exercise: true } } },
        orderBy: { date: "desc" },
      }),
      prisma.strengthSet.findMany({
        include: { exercise: true, workout: true },
        orderBy: { workout: { date: "desc" } },
        take: 200,
      }),
      prisma.goal.findMany({ where: { status: "active" } }),
    ]);

    // Figure out what muscle groups were hit in the last 3 days
    const recentMuscles = new Set<string>();
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    for (const w of recentWorkouts) {
      if (w.date >= threeDaysAgo) {
        for (const s of w.strengthSets) {
          if (s.exercise.muscleGroup) recentMuscles.add(s.exercise.muscleGroup);
        }
      }
    }

    // Get last weight for each exercise
    const lastWeight = new Map<string, number>();
    for (const s of allSets) {
      if (!lastWeight.has(s.exercise.name)) lastWeight.set(s.exercise.name, s.weightLb);
    }

    const setsPerHour = 12; // roughly 12 working sets/hour
    const maxSets = Math.round((available_time_min / 60) * setsPerHour);

    // Determine exercise pool based on targets / modality
    let pool: Record<string, { sets: number; reps: string; muscles: string[] }> = {};

    if (modality === "cardio") {
      const run = await prisma.run.findFirst({ orderBy: { date: "desc" } });
      const lastDist = run?.distance ?? 5;
      const lastPace = run ? run.durationMin / run.distance : 6;
      const lastUnit = run?.distanceUnit ?? "km";
      const suggestedDist = +(lastDist * 1.05).toFixed(1);
      const targetTime = Math.round(suggestedDist * (lastPace * 0.98));

      return NextResponse.json({
        recommendation: {
          summary: `${suggestedDist} ${lastUnit} easy run targeting ${Math.floor(lastPace * 0.98)}:${String(Math.round((lastPace * 0.98 % 1) * 60)).padStart(2, "0")}/${lastUnit} pace`,
          exercises: [{ name: "Running", sets: 1, reps_or_duration: `${targetTime} min`, suggested_weight_lb: null, rationale: `5% distance increase from last run (${lastDist} ${lastUnit}). Slight pace improvement target.` }],
          recovery_notes: null,
          goal_alignment: goals.find((g) => g.description.toLowerCase().includes("run")) ? "Aligns with your running goal." : null,
        },
      });
    }

    if (targets.some((t: string) => ["chest", "shoulders", "push", "triceps"].some((k) => t.toLowerCase().includes(k)))) {
      pool = PUSH_EXERCISES;
    } else if (targets.some((t: string) => ["back", "pull", "biceps", "deadlift"].some((k) => t.toLowerCase().includes(k)))) {
      pool = PULL_EXERCISES;
    } else if (targets.some((t: string) => ["legs", "quads", "hamstrings", "squat"].some((k) => t.toLowerCase().includes(k)))) {
      pool = LEG_EXERCISES;
    } else {
      // Auto-select based on what's most rested
      const pushRested = !["Chest", "Shoulders", "Triceps"].some((m) => recentMuscles.has(m));
      const pullRested = !["Back", "Biceps"].some((m) => recentMuscles.has(m));
      const legsRested = !["Legs"].some((m) => recentMuscles.has(m));
      if (legsRested) pool = LEG_EXERCISES;
      else if (pullRested) pool = PULL_EXERCISES;
      else if (pushRested) pool = PUSH_EXERCISES;
      else pool = PUSH_EXERCISES; // default
    }

    // Filter by equipment if specified
    let exercises = Object.entries(pool);
    if (equipment.length > 0) {
      const hasBarbell = equipment.some((e: string) => e.toLowerCase().includes("barbell"));
      const hasDumbbells = equipment.some((e: string) => e.toLowerCase().includes("dumbbell"));
      if (!hasBarbell) exercises = exercises.filter(([name]) => !["Deadlift", "Barbell Row", "Back Squat", "Bench Press", "Overhead Press"].includes(name));
      if (!hasDumbbells) exercises = exercises.filter(([name]) => !name.includes("DB") && !name.includes("Dumbbell"));
    }

    // Cap to time budget
    let totalSets = 0;
    const selected: { name: string; sets: number; reps_or_duration: string; suggested_weight_lb: number | null; rationale: string }[] = [];
    for (const [name, info] of exercises) {
      if (totalSets + info.sets > maxSets) break;
      const lastW = lastWeight.get(name);
      // Nudge weight up 2.5lb from last session if it exists
      const suggested = lastW != null && lastW > 0 ? lastW + 2.5 : null;
      selected.push({ name, sets: info.sets, reps_or_duration: info.reps, suggested_weight_lb: suggested, rationale: lastW != null ? `Last session: ${lastW} lb. Trying ${suggested ?? lastW} lb (+2.5 lb progression).` : "No prior data — start conservatively and note the weight for next time." });
      totalSets += info.sets;
    }

    const recentlyHit = [...recentMuscles].filter((m) =>
      selected.some((ex) => pool[ex.name]?.muscles.includes(m))
    );
    const recoveryNote = recentlyHit.length > 0
      ? `${recentlyHit.join(", ")} were trained in the last 3 days. Consider keeping intensity moderate.`
      : null;

    const goalAlignment = goals.length > 0
      ? `Working toward: ${goals.map((g) => g.description).join("; ")}.`
      : null;

    const summary = `${modality === "strength" ? "Strength" : "Mixed"} session · ${selected.length} exercises · ~${Math.round(totalSets * 3)} min`;

    return NextResponse.json({
      recommendation: {
        summary,
        exercises: selected,
        recovery_notes: recoveryNote,
        goal_alignment: goalAlignment,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
