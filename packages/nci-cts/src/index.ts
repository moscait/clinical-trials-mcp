#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createNciCtsServer } from "./server.js";

async function main() {
  const apiKey = process.env.NCI_API_KEY;
  const baseUrl = process.env.NCI_CTS_API_BASE_URL;

  if (!apiKey) {
    console.error(
      "Warning: NCI_API_KEY is not set. Tool calls will return an authentication error until NCI_API_KEY is configured.",
    );
  }

  const server = createNciCtsServer({
    apiKey: apiKey || undefined,
    baseUrl: baseUrl || undefined,
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("NCI CTS API v2 MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error starting NCI CTS MCP server:", err);
  process.exit(1);
});
