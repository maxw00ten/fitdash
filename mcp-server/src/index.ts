import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "node:http";

import { register as registerWorkouts }   from "./tools/workouts";
import { register as registerGoals }      from "./tools/goals";
import { register as registerBodyweight } from "./tools/bodyweight";
import { register as registerLog }        from "./tools/log";
import { register as registerRecommend }  from "./tools/recommend";
import { register as registerSleep }      from "./tools/sleep";

function buildMcpServer() {
  const s = new McpServer({ name: "fitness-mcp-server", version: "1.0.0" });
  registerWorkouts(s);
  registerGoals(s);
  registerBodyweight(s);
  registerLog(s);
  registerRecommend(s);
  registerSleep(s);
  return s;
}

const httpPort = process.env.MCP_HTTP_PORT ? Number(process.env.MCP_HTTP_PORT) : null;

if (httpPort) {
  // Stateless mode: each HTTP request gets its own transport + server instance.
  const httpServer = createServer(async (req, res) => {
    if (req.url === "/mcp") {
      if (req.method === "GET") {
        res.writeHead(405, { Allow: "POST, DELETE" }).end();
        return;
      }
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      const server = buildMcpServer();
      await server.connect(transport);
      await transport.handleRequest(req, res);
      res.on("finish", () => transport.close());
    } else {
      res.writeHead(404).end();
    }
  });

  httpServer.listen(httpPort, () => {
    process.stderr.write(`MCP HTTP server listening on :${httpPort}\n`);
  });
} else {
  const transport = new StdioServerTransport();
  const server = buildMcpServer();
  await server.connect(transport);
}
