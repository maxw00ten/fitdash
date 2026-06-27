import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const name = req.nextUrl.searchParams.get("name") ?? "";
    const limit = parseInt(req.nextUrl.searchParams.get("limit") ?? "20");

    const exercise = await prisma.exercise.findFirst({
      where: { name: { contains: name, mode: "insensitive" } },
    });

    if (!exercise) {
      return NextResponse.json({ exercise_name: name, history: [], pr_weight_lb: null, pr_date: null });
    }

    const sets = await prisma.strengthSet.findMany({
      where: { exerciseId: exercise.id },
      include: { workout: true },
      orderBy: { workout: { date: "desc" } },
      take: limit * 10,
    });

    // Group by workout date
    const byWorkout = new Map<string, { date: string; sets: typeof sets }>();
    for (const s of sets) {
      const key = s.workout.date.toISOString().slice(0, 10);
      if (!byWorkout.has(key)) byWorkout.set(key, { date: key, sets: [] });
      byWorkout.get(key)!.sets.push(s);
    }

    const history = [...byWorkout.values()]
      .slice(0, limit)
      .map(({ date, sets: ws }) => ({
        date,
        sets: ws
          .sort((a, b) => a.setIndex - b.setIndex)
          .map((s) => ({ set_index: s.setIndex, weight_lb: s.weightLb, reps: s.reps, rpe: s.rpe })),
      }));

    const pr = sets.reduce<{ w: number; date: string } | null>((best, s) => {
      if (!best || s.weightLb > best.w) return { w: s.weightLb, date: s.workout.date.toISOString().slice(0, 10) };
      return best;
    }, null);

    return NextResponse.json({ exercise_name: exercise.name, history, pr_weight_lb: pr?.w ?? null, pr_date: pr?.date ?? null });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
