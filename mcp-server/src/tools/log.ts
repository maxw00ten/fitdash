import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const BASE = process.env.APP_BASE_URL ?? "http://localhost:3000";

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

const StrengthSetInput = z.object({
  exercise_name: z.string(),
  muscle_group: z.string().optional().describe("e.g. Chest, Back, Shoulders, Arms, Legs, Core"),
  set_index: z.number().int().min(1),
  weight_lb: z.number(),
  reps: z.number().int(),
  rpe: z.number().min(1).max(10).optional(),
  exercise_notes: z.string().optional().describe("Form cues, grip, tempo, etc. — stored per exercise block"),
});

const CardioSetInput = z.object({
  exercise_name: z.string(),
  set_index: z.number().int().min(1),
  distance_mi: z.number().optional().describe("Distance in miles"),
  duration_min: z.number(),
  avg_hr: z.number().int().optional(),
});

export function register(server: McpServer) {
  server.registerTool(
    "fitness_log_workout",
    {
      title: "Log workout",
      description:
        "Create a workout with all its sets in a single call. Pass strength_sets for lifting, cardio_sets for cardio, or both for mixed sessions. Date defaults to today if omitted.",
      inputSchema: {
        date: z.string().optional().describe("ISO date, e.g. 2025-06-10. Defaults to today."),
        notes: z.string().optional(),
        perceived_exertion: z.number().min(1).max(10).optional(),
        strength_sets: z.array(StrengthSetInput).default([]),
        cardio_sets: z.array(CardioSetInput).default([]),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ date, notes, perceived_exertion, strength_sets, cardio_sets }) => {
      const today = new Date().toISOString().slice(0, 10);
      const workoutDate = date ?? today;
      let workoutId = "unknown";
      let setsCreated = 0;

      if (strength_sets.length > 0) {
        const res = await fetch(`${BASE}/api/workouts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "lift",
            date: workoutDate,
            notes: notes ?? null,
            perceivedExertion: perceived_exertion ?? null,
            sets: strength_sets.map((s) => ({
              exerciseName: s.exercise_name,
              muscleGroup: s.muscle_group ?? null,
              setIndex: s.set_index,
              weightLb: s.weight_lb,
              reps: s.reps,
              rpe: s.rpe ?? null,
              exerciseNotes: s.exercise_notes ?? null,
            })),
          }),
        });
        if (!res.ok) throw new Error(`Failed to log lift: ${res.status} ${await res.text()}`);
        const data = await res.json();
        workoutId = data.id ?? "unknown";
        setsCreated += strength_sets.length;
      }

      for (const cs of cardio_sets) {
        const res = await fetch(`${BASE}/api/workouts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "run",
            date: workoutDate,
            distanceMi: cs.distance_mi ?? 0,
            durationMin: cs.duration_min,
            avgHr: cs.avg_hr ?? null,
            notes: notes ?? null,
          }),
        });
        if (!res.ok) throw new Error(`Failed to log cardio: ${res.status} ${await res.text()}`);
        const data = await res.json();
        if (workoutId === "unknown") workoutId = data.id ?? "unknown";
        setsCreated += 1;
      }

      return json({
        workout_id: workoutId,
        sets_created: setsCreated,
        message: `Logged ${setsCreated} sets on ${workoutDate}.`,
      });
    }
  );
}
