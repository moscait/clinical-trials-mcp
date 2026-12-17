#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClinicalTrialsServer } from "./server.js";

async function main() {
  const baseUrl = process.env.CLINICALTRIALS_API_BASE_URL;
  const server = createClinicalTrialsServer({
    baseUrl: baseUrl || undefined,
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ClinicalTrials.gov API v2 MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error starting ClinicalTrials.gov MCP server:", err);
  process.exit(1);
});
