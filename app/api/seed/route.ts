import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Generates a date N days ago at midnight UTC
function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

const EXERCISES = [
  { name: "Bench Press",          modality: "strength" as const, muscleGroup: "Chest",     unit: "lb" as const },
  { name: "Incline DB Press",     modality: "strength" as const, muscleGroup: "Chest",     unit: "lb" as const },
  { name: "Overhead Press",       modality: "strength" as const, muscleGroup: "Shoulders", unit: "lb" as const },
  { name: "Lateral Raise",        modality: "strength" as const, muscleGroup: "Shoulders", unit: "lb" as const },
  { name: "Tricep Pushdown",      modality: "strength" as const, muscleGroup: "Triceps",   unit: "lb" as const },
  { name: "Deadlift",             modality: "strength" as const, muscleGroup: "Back",      unit: "lb" as const },
  { name: "Barbell Row",          modality: "strength" as const, muscleGroup: "Back",      unit: "lb" as const },
  { name: "Pull-up",              modality: "strength" as const, muscleGroup: "Back",      unit: "lb" as const },
  { name: "Face Pull",            modality: "strength" as const, muscleGroup: "Shoulders", unit: "lb" as const },
  { name: "Bicep Curl",           modality: "strength" as const, muscleGroup: "Biceps",    unit: "lb" as const },
  { name: "Back Squat",           modality: "strength" as const, muscleGroup: "Legs",      unit: "lb" as const },
  { name: "Romanian Deadlift",    modality: "strength" as const, muscleGroup: "Legs",      unit: "lb" as const },
  { name: "Leg Press",            modality: "strength" as const, muscleGroup: "Legs",      unit: "lb" as const },
  { name: "Leg Curl",             modality: "strength" as const, muscleGroup: "Legs",      unit: "lb" as const },
  { name: "Calf Raise",           modality: "strength" as const, muscleGroup: "Legs",      unit: "lb" as const },
];

// Progressive weights across 10 weeks (index 0 = oldest)
const WEEK_WEIGHTS: Record<string, number[]> = {
  "Bench Press":       [175, 177.5, 180, 182.5, 185, 185, 187.5, 187.5, 190, 190],
  "Overhead Press":    [125, 127.5, 127.5, 130, 130, 132.5, 132.5, 135, 135, 135],
  "Deadlift":          [250, 255, 255, 260, 265, 265, 265, 270, 275, 275],
  "Barbell Row":       [155, 157.5, 160, 160, 162.5, 165, 165, 167.5, 170, 170],
  "Back Squat":        [205, 207.5, 210, 212.5, 215, 215, 217.5, 220, 222.5, 225],
  "Romanian Deadlift": [145, 150, 150, 155, 155, 157.5, 160, 160, 162.5, 165],
  "Incline DB Press":  [65,  65,  67.5, 67.5, 70,  70,  72.5, 72.5, 75,  75],
  "Leg Press":         [270, 275, 280, 285, 285, 290, 295, 295, 300, 305],
  "Leg Curl":          [110, 110, 115, 115, 117.5,120, 120, 122.5,125, 125],
  "Pull-up":           [0,   0,   0,   0,   0,   0,   0,   0,   0,   0],  // bodyweight
  "Tricep Pushdown":   [55,  57.5, 60, 60, 62.5, 65, 65, 67.5, 70, 70],
  "Bicep Curl":        [35,  37.5, 37.5, 40, 40, 42.5, 42.5, 45, 45, 47.5],
  "Face Pull":         [45,  47.5, 50, 50, 52.5, 52.5, 55, 55, 57.5, 57.5],
  "Lateral Raise":     [20,  20,  22.5, 22.5, 25, 25, 25, 27.5, 27.5, 30],
  "Calf Raise":        [135, 140, 140, 145, 145, 150, 150, 152.5,155, 155],
};

export async function POST() {
  try {
    // Clear existing data
    await prisma.$transaction([
      prisma.strengthSet.deleteMany(),
      prisma.cardioSet.deleteMany(),
      prisma.workout.deleteMany(),
      prisma.run.deleteMany(),
      prisma.sportSession.deleteMany(),
      prisma.bodyweight.deleteMany(),
      prisma.goal.deleteMany(),
      prisma.userProfile.deleteMany(),
      prisma.exercise.deleteMany(),
    ]);

    // Create user profile
    await prisma.userProfile.create({
      data: {
        displayName: "Max",
        heightIn: 73,        // 6'1"
        weightLb: 183,
        vo2Max: 48,
        restingHr: 58,
        trainingGoals: JSON.stringify(["Build strength", "Run a 5K under 25 min", "Lose 10 lb by end of year"]),
        preferredSplit: "Push / Pull / Legs",
        daysPerWeek: 5,
      },
    });

    // Create exercises
    const exMap: Record<string, string> = {};
    for (const ex of EXERCISES) {
      const created = await prisma.exercise.create({ data: ex });
      exMap[ex.name] = created.id;
    }

    // Body weight (weekly, trending down 187 → 183)
    const bwStart = 187;
    const bwEnd = 183;
    for (let wk = 0; wk < 10; wk++) {
      const weight = bwStart - ((bwStart - bwEnd) * wk) / 9;
      await prisma.bodyweight.create({ data: { date: daysAgo(70 - wk * 7), weightLb: +weight.toFixed(1) } });
    }
    // Today's bodyweight
    await prisma.bodyweight.create({ data: { date: daysAgo(0), weightLb: 183 } });

    // Goals
    await prisma.goal.createMany({ data: [
      { description: "Bench Press 225 lb", targetMetric: "weightLb", targetValue: 225, targetDate: daysAgo(-60), status: "active" },
      { description: "Squat 275 lb", targetMetric: "weightLb", targetValue: 275, targetDate: daysAgo(-90), status: "active" },
      { description: "Run a 5K under 25 min", targetMetric: "durationMin", targetValue: 25, targetDate: daysAgo(-30), status: "active" },
    ]});

    // Generate 10 weeks of workouts (Push/Pull/Legs × 3, Run × 1-2, Sport × 1)
    const sports = ["Pickleball", "Squash", "Basketball", "Pickleball", "Squash", "Pickleball", "Basketball", "Squash", "Pickleball", "Basketball"];
    const runDistances = [4.2, 5.0, 4.8, 5.5, 5.8, 6.0, 6.2, 6.5, 7.0, 7.1];
    const runPaces = [6.5, 6.3, 6.4, 6.2, 6.1, 6.0, 5.9, 5.8, 5.6, 5.55]; // min/km

    for (let wk = 0; wk < 10; wk++) {
      const wkIdx = wk; // 0 = oldest
      const base = 70 - wk * 7; // days ago for Monday of this week

      // Monday: Pull day
      const pullWorkout = await prisma.workout.create({ data: { date: daysAgo(base - 0), perceivedExertion: 7 + (wk > 7 ? 1 : 0) } });
      await addSets(pullWorkout.id, exMap, [
        { name: "Deadlift",    sets: 4, reps: 5,  wkIdx },
        { name: "Barbell Row", sets: 4, reps: 8,  wkIdx },
        { name: "Pull-up",     sets: 3, reps: 10, wkIdx, bw: true },
        { name: "Face Pull",   sets: 3, reps: 15, wkIdx },
        { name: "Bicep Curl",  sets: 3, reps: 12, wkIdx },
      ]);

      // Wednesday: Push day
      const pushWorkout = await prisma.workout.create({ data: { date: daysAgo(base - 2), perceivedExertion: 7 } });
      await addSets(pushWorkout.id, exMap, [
        { name: "Bench Press",       sets: 4, reps: 6,  wkIdx },
        { name: "Overhead Press",    sets: 4, reps: 8,  wkIdx },
        { name: "Incline DB Press",  sets: 3, reps: 10, wkIdx },
        { name: "Lateral Raise",     sets: 4, reps: 15, wkIdx },
        { name: "Tricep Pushdown",   sets: 3, reps: 12, wkIdx },
      ]);

      // Friday: Leg day
      const legWorkout = await prisma.workout.create({ data: { date: daysAgo(base - 4), perceivedExertion: 8 } });
      await addSets(legWorkout.id, exMap, [
        { name: "Back Squat",        sets: 4, reps: 5,  wkIdx },
        { name: "Romanian Deadlift", sets: 3, reps: 10, wkIdx },
        { name: "Leg Press",         sets: 3, reps: 12, wkIdx },
        { name: "Leg Curl",          sets: 3, reps: 12, wkIdx },
        { name: "Calf Raise",        sets: 4, reps: 20, wkIdx },
      ]);

      // Thursday: Run
      const dist = runDistances[wkIdx];
      const pace = runPaces[wkIdx];
      await prisma.run.create({ data: { date: daysAgo(base - 3), distance: dist, distanceUnit: "km", durationMin: +(dist * pace).toFixed(1), avgHr: 152 + Math.round(wkIdx * 0.5) } });

      // Optional second run (weeks 5+)
      if (wkIdx >= 5) {
        await prisma.run.create({ data: { date: daysAgo(base - 6), distance: +(dist * 0.7).toFixed(1), distanceUnit: "km", durationMin: +(dist * 0.7 * (pace + 0.3)).toFixed(1), avgHr: 142 } });
      }

      // Saturday: Sport
      await prisma.sportSession.create({ data: { date: daysAgo(base - 5), sport: sports[wkIdx], durationMin: wkIdx % 2 === 0 ? 90 : 60, intensity: 6 + (wkIdx % 3) } });
    }

    return NextResponse.json({ ok: true, message: "Seed data created — 10 weeks of workouts, runs, and sports." });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

async function addSets(workoutId: string, exMap: Record<string, string>, exercises: { name: string; sets: number; reps: number; wkIdx: number; bw?: boolean }[]) {
  let setIdx = 0;
  for (const ex of exercises) {
    const weight = ex.bw ? 0 : (WEEK_WEIGHTS[ex.name]?.[ex.wkIdx] ?? 100);
    for (let s = 0; s < ex.sets; s++) {
      await prisma.strengthSet.create({ data: { workoutId, exerciseId: exMap[ex.name], setIndex: setIdx++, weightLb: weight, reps: ex.reps, rpe: ex.bw ? null : 7 + (s === ex.sets - 1 ? 1 : 0) } });
    }
  }
}
