import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const BASE = process.env.APP_BASE_URL ?? "http://localhost:3000";

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function register(server: McpServer) {
  server.registerTool(
    "fitness_recommend_workout",
    {
      title: "Recommend workout",
      description:
        "Given target muscle groups or modality, available time, and equipment, return a structured workout recommendation based on recent history, recovery status, and active goals.",
      inputSchema: {
        target_muscles: z
          .array(z.string())
          .optional()
          .describe("e.g. ['chest', 'triceps'] or omit for auto-selection based on recovery"),
        modality: z
          .enum(["strength", "cardio", "mixed"])
          .default("strength"),
        available_time_min: z.number().int().min(10).max(180).default(60),
        equipment: z
          .array(z.string())
          .optional()
          .describe("e.g. ['barbell', 'dumbbells', 'cable machine']"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ target_muscles, modality, available_time_min, equipment }) => {
      const res = await fetch(`${BASE}/api/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_muscles: target_muscles ?? [],
          modality,
          available_time_min,
          equipment: equipment ?? [],
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Recommendation failed: ${res.status} ${err}`);
      }

      const data = await res.json();
      return json(data);
    }
  );
}
