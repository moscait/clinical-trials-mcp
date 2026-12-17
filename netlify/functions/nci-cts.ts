import type { Config } from "@netlify/functions";
import { createNciCtsServer } from "../../packages/nci-cts/src/server.js";
import { handleStatelessMcpRequest } from "./_mcp-handler.js";

export default async function handler(req: Request): Promise<Response> {
  return handleStatelessMcpRequest(req, {
    createServer: () =>
      createNciCtsServer({
        apiKey: process.env.NCI_API_KEY || undefined,
        baseUrl: process.env.NCI_CTS_API_BASE_URL || undefined,
      }),
    authToken: process.env.MCP_AUTH_TOKEN || undefined,
  });
}

export const config: Config = {
  path: "/mcp/nci-cts",
};
