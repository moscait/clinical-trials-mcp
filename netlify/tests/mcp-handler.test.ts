import { describe, expect, it, vi } from "vitest";
import { createClinicalTrialsServer } from "../../packages/clinicaltrials-gov/src/server.js";
import { createNciCtsServer } from "../../packages/nci-cts/src/server.js";
import { handleStatelessMcpRequest } from "../functions/_mcp-handler.js";

function makeMcpPost(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://example.netlify.app/mcp/clinicaltrials-gov", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("Netlify Stateless Streamable HTTP MCP Handler", () => {
  it("handles CORS preflight OPTIONS requests", async () => {
    const req = new Request(
      "https://example.netlify.app/mcp/clinicaltrials-gov",
      { method: "OPTIONS" },
    );
    const res = await handleStatelessMcpRequest(req, {
      createServer: () => createClinicalTrialsServer(),
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Access-Control-Allow-Methods")).toContain("POST");
  });

  it("enforces optional MCP_AUTH_TOKEN bearer authentication", async () => {
    const reqNoAuth = makeMcpPost({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
      params: {},
    });
    const res401 = await handleStatelessMcpRequest(reqNoAuth, {
      createServer: () => createClinicalTrialsServer(),
      authToken: "secret-token",
    });
    expect(res401.status).toBe(401);

    const reqWithAuth = makeMcpPost(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      },
      { Authorization: "Bearer secret-token" },
    );
    const res200 = await handleStatelessMcpRequest(reqWithAuth, {
      createServer: () => createClinicalTrialsServer(),
      authToken: "secret-token",
    });
    expect(res200.status).toBe(200);
    const json = (await res200.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    expect(json.result.tools.map((t) => t.name)).toContain("search_studies");
  });

  it("handles tools/call for ClinicalTrials.gov over Streamable HTTP", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          apiVersion: "2.0.5",
          dataTimestamp: "2026-12-16T10:00:05",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const req = makeMcpPost({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "get_version", arguments: {} },
    });

    const res = await handleStatelessMcpRequest(req, {
      createServer: () => createClinicalTrialsServer({ fetchImpl: fetchMock }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const json = (await res.json()) as {
      result: { content: Array<{ text: string }> };
    };
    expect(JSON.parse(json.result.content[0].text)).toEqual({
      apiVersion: "2.0.5",
      dataTimestamp: "2026-12-16T10:00:05",
    });
  });

  it("handles tools/list for NCI CTS over Streamable HTTP", async () => {
    const req = makeMcpPost({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/list",
      params: {},
    });

    const res = await handleStatelessMcpRequest(req, {
      createServer: () => createNciCtsServer({ apiKey: "test-key" }),
    });

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    expect(json.result.tools.map((t) => t.name)).toContain("search_trials");
  });
});
