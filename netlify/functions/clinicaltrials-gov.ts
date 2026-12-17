import type { Config } from "@netlify/functions";
import { createClinicalTrialsServer } from "../../packages/clinicaltrials-gov/src/server.js";
import { handleStatelessMcpRequest } from "./_mcp-handler.js";

export default async function handler(req: Request): Promise<Response> {
  return handleStatelessMcpRequest(req, {
    createServer: () =>
      createClinicalTrialsServer({
        baseUrl: process.env.CLINICALTRIALS_API_BASE_URL || undefined,
      }),
    authToken: process.env.MCP_AUTH_TOKEN || undefined,
  });
}

export const config: Config = {
  path: "/mcp/clinicaltrials-gov",
};
