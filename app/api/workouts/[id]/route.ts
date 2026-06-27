import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const workout = await prisma.workout.findUnique({
      where: { id },
      include: {
        strengthSets: {
          include: { exercise: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!workout) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Group sets by exercise, preserving the order each exercise first appeared
    const order: string[] = [];
    const byExercise: Record<string, {
      exerciseName: string;
      muscleGroup: string | null;
      exerciseNotes: string;
      sets: { setIndex: number; weightLb: number; reps: number; rpe: number | null }[];
    }> = {};

    for (const s of workout.strengthSets) {
      const name = s.exercise.name;
      if (!byExercise[name]) {
        order.push(name);
        byExercise[name] = {
          exerciseName: name,
          muscleGroup: s.exercise.muscleGroup,
          exerciseNotes: s.notes ?? "",
          sets: [],
        };
      }
      byExercise[name].sets.push({
        setIndex: s.setIndex,
        weightLb: s.weightLb,
        reps: s.reps,
        rpe: s.rpe ?? null,
      });
    }

    return NextResponse.json({
      id: workout.id,
      date: workout.date.toISOString().slice(0, 10),
      notes: workout.notes,
      perceivedExertion: workout.perceivedExertion,
      exercises: order.map((name) => byExercise[name]),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { date, notes, perceivedExertion, sets } = body as {
      date: string;
      notes: string | null;
      perceivedExertion: number | null;
      sets: { exerciseName: string; muscleGroup: string | null; weightLb: number; reps: number; rpe: number | null; setIndex: number; exerciseNotes: string }[];
    };

    await prisma.$transaction(async (tx) => {
      // Check workout exists
      const workout = await tx.workout.findUnique({ where: { id } });
      if (!workout) throw new Error("NOT_FOUND");

      // Update metadata
      await tx.workout.update({
        where: { id },
        data: {
          date: new Date(date),
          notes: notes ?? null,
          perceivedExertion: perceivedExertion ?? null,
        },
      });

      // Wipe existing sets
      await tx.strengthSet.deleteMany({ where: { workoutId: id } });

      // Recreate sets — find-or-create exercises, updating muscle group if it changed
      for (const s of sets ?? []) {
        let exercise = await tx.exercise.findFirst({
          where: { name: { equals: s.exerciseName, mode: "insensitive" } },
        });
        if (!exercise) {
          exercise = await tx.exercise.create({
            data: {
              name: s.exerciseName,
              modality: "strength",
              muscleGroup: s.muscleGroup ?? null,
              unit: "lb",
            },
          });
        } else if (s.muscleGroup && exercise.muscleGroup !== s.muscleGroup) {
          exercise = await tx.exercise.update({
            where: { id: exercise.id },
            data: { muscleGroup: s.muscleGroup },
          });
        }
        await tx.strengthSet.create({
          data: {
            workoutId: id,
            exerciseId: exercise.id,
            setIndex: s.setIndex,
            weightLb: s.weightLb,
            reps: s.reps,
            rpe: s.rpe ?? null,
            notes: s.exerciseNotes || null,
          },
        });
      }
    });

    return NextResponse.json({ id });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
