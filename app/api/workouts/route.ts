import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

function parseWeek(week: string | null): { start: Date; end: Date } {
  const today = new Date();
  if (week) {
    const [yearStr, wkStr] = week.split("-W");
    const year = parseInt(yearStr);
    const wk = parseInt(wkStr);
    // ISO week: week 1 contains the first Thursday of the year
    const jan4 = new Date(year, 0, 4);
    const jan4Day = jan4.getDay() === 0 ? 7 : jan4.getDay();
    const w1Mon = new Date(jan4);
    w1Mon.setDate(jan4.getDate() - jan4Day + 1);
    const start = new Date(w1Mon);
    start.setDate(w1Mon.getDate() + (wk - 1) * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start, end };
  }
  // Default to current week
  const day = today.getDay() === 0 ? 7 : today.getDay();
  const start = new Date(today);
  start.setDate(today.getDate() - day + 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start, end };
}

export async function GET(req: NextRequest) {
  try {
    const week = req.nextUrl.searchParams.get("week");
    const { start, end } = parseWeek(week);

    const [workouts, runs, sports] = await Promise.all([
      prisma.workout.findMany({
        where: { date: { gte: start, lte: end } },
        include: { strengthSets: { include: { exercise: true } }, cardioSets: { include: { exercise: true } } },
        orderBy: { date: "asc" },
      }),
      prisma.run.findMany({ where: { date: { gte: start, lte: end } }, orderBy: { date: "asc" } }),
      prisma.sportSession.findMany({ where: { date: { gte: start, lte: end } }, orderBy: { date: "asc" } }),
    ]);

    // Build day map
    const days: Record<string, { workouts: typeof workouts; runs: typeof runs; sports: typeof sports }> = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days[d.toISOString().slice(0, 10)] = { workouts: [], runs: [], sports: [] };
    }
    workouts.forEach((w) => { const k = w.date.toISOString().slice(0, 10); if (days[k]) days[k].workouts.push(w); });
    runs.forEach((r) => { const k = r.date.toISOString().slice(0, 10); if (days[k]) days[k].runs.push(r); });
    sports.forEach((s) => { const k = s.date.toISOString().slice(0, 10); if (days[k]) days[k].sports.push(s); });

    return NextResponse.json({ week: week ?? currentWeekStr(), start: start.toISOString(), end: end.toISOString(), days });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { type, date } = body;

    if (type === "lift") {
      const { sets, notes, perceivedExertion } = body;
      const workout = await prisma.workout.create({
        data: {
          date: new Date(date),
          notes: notes ?? null,
          perceivedExertion: perceivedExertion ?? null,
        },
      });
      for (const set of sets ?? []) {
        let exercise = await prisma.exercise.findFirst({ where: { name: { equals: set.exerciseName, mode: "insensitive" } } });
        if (!exercise) {
          exercise = await prisma.exercise.create({ data: { name: set.exerciseName, modality: "strength", muscleGroup: set.muscleGroup ?? null, unit: "lb" } });
        } else if (set.muscleGroup && exercise.muscleGroup !== set.muscleGroup) {
          exercise = await prisma.exercise.update({ where: { id: exercise.id }, data: { muscleGroup: set.muscleGroup } });
        }
        await prisma.strengthSet.create({
          data: { workoutId: workout.id, exerciseId: exercise.id, setIndex: set.setIndex, weightLb: set.weightLb, reps: set.reps, rpe: set.rpe ?? null, notes: set.exerciseNotes || null },
        });
      }
      return NextResponse.json({ id: workout.id });
    }

    if (type === "run") {
      const { distanceMi, distanceKm, durationMin, avgHr, notes } = body;
      const distance = distanceMi ?? distanceKm ?? 0;
      const distanceUnit = distanceMi != null ? "mi" : "km";
      const run = await prisma.run.create({ data: { date: new Date(date), distance, distanceUnit, durationMin, avgHr: avgHr ?? null, notes: notes ?? null } });
      return NextResponse.json({ id: run.id });
    }

    if (type === "sport") {
      const { sport, durationMin, intensity, notes, score } = body;
      const session = await prisma.sportSession.create({ data: { date: new Date(date), sport, durationMin, intensity: intensity ?? null, notes: notes ?? null, score: score ?? null } });
      return NextResponse.json({ id: session.id });
    }

    return NextResponse.json({ error: "Unknown type" }, { status: 400 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

function currentWeekStr() {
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
