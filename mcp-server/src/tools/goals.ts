import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const BASE = process.env.APP_BASE_URL ?? "http://localhost:3000";

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function register(server: McpServer) {
  server.registerTool(
    "fitness_list_goals",
    {
      title: "List goals",
      description:
        "Return active fitness goals and their current progress. Used by the recommendation tool to tailor suggestions.",
      inputSchema: {
        status: z
          .enum(["active", "completed", "all"])
          .default("active")
          .describe("Filter by goal status"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ status }) => {
      const res = await fetch(`${BASE}/api/goals?status=${status}`);
      const data = await res.json();
      return json(data);
    }
  );
}
