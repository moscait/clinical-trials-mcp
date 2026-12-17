import { describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ClinicalTrialsClient } from "../src/client.js";
import { createClinicalTrialsServer } from "../src/server.js";
import {
  ClinicalTrialsApiError,
  DEFAULT_SUMMARY_FIELDS,
  OPEN_OVERALL_STATUSES,
} from "../src/types.js";

function mockJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("ClinicalTrialsClient", () => {
  it("builds search_studies query parameters with default summary fields", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      mockJsonResponse({ totalCount: 1, studies: [] }),
    );
    const client = new ClinicalTrialsClient({ fetchImpl: fetchMock });

    await client.searchStudies({
      queryCond: "lung cancer",
      queryIntr: "Pembrolizumab",
      filterOverallStatus: ["RECRUITING", "NOT_YET_RECRUITING"],
      pageSize: 5,
      countTotal: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(calledUrl.origin + calledUrl.pathname).toBe(
      "https://clinicaltrials.gov/api/v2/studies",
    );
    expect(calledUrl.searchParams.get("query.cond")).toBe("lung cancer");
    expect(calledUrl.searchParams.get("query.intr")).toBe("Pembrolizumab");
    expect(calledUrl.searchParams.get("filter.overallStatus")).toBe(
      "RECRUITING,NOT_YET_RECRUITING",
    );
    expect(calledUrl.searchParams.get("pageSize")).toBe("5");
    expect(calledUrl.searchParams.get("countTotal")).toBe("true");
    expect(calledUrl.searchParams.get("fields")).toBe(
      DEFAULT_SUMMARY_FIELDS.join(","),
    );
  });

  it("omits fields when fullRecord is true and supports CSV format", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response("NCT Number,Study Title\nNCT04852770,Example\n", {
          status: 200,
          headers: { "Content-Type": "text/csv" },
        }),
      );
    const client = new ClinicalTrialsClient({ fetchImpl: fetchMock });

    const csv = await client.searchStudies({
      queryCond: "asthma",
      format: "csv",
      fullRecord: true,
    });

    expect(typeof csv).toBe("string");
    expect(csv).toContain("NCT04852770");
    const calledUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(calledUrl.searchParams.get("format")).toBe("csv");
    expect(calledUrl.searchParams.get("fields")).toBeNull();
  });

  it("normalizes NCT ID to uppercase and surfaces API errors", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Study not found", { status: 404 }));
    const client = new ClinicalTrialsClient({ fetchImpl: fetchMock });

    await expect(client.getStudy({ nctId: "nct00000001" })).rejects.toThrow(
      ClinicalTrialsApiError,
    );
    const calledUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(calledUrl.pathname).toBe("/api/v2/studies/NCT00000001");
  });

  it("supports excludeOverallStatus, openOnly, and combining with filterAdvanced", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () =>
        mockJsonResponse({ totalCount: 0, studies: [] }),
      );
    const client = new ClinicalTrialsClient({ fetchImpl: fetchMock });

    await client.searchStudies({
      queryCond: "breast cancer",
      excludeOverallStatus: ["COMPLETED", "TERMINATED", "WITHDRAWN"],
      filterAdvanced: "AREA[StartDate]RANGE[2024-01-01,MAX]",
    });

    const firstUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(firstUrl.searchParams.get("filter.advanced")).toBe(
      "(AREA[StartDate]RANGE[2024-01-01,MAX]) AND NOT AREA[OverallStatus](COMPLETED OR TERMINATED OR WITHDRAWN)",
    );

    await client.searchStudies({
      queryCond: "breast cancer",
      openOnly: true,
    });

    const secondUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(secondUrl.searchParams.get("filter.overallStatus")).toBe(
      OPEN_OVERALL_STATUSES.join(","),
    );
  });

  it("filters enums by substring", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      mockJsonResponse([
        { type: "Phase", values: [{ value: "PHASE1" }] },
        { type: "OverallStatus", values: [{ value: "RECRUITING" }] },
      ]),
    );
    const client = new ClinicalTrialsClient({ fetchImpl: fetchMock });

    const filtered = (await client.getEnums("phase")) as Array<{ type: string }>;
    expect(filtered).toHaveLength(1);
    expect(filtered[0].type).toBe("Phase");
  });
});

describe("ClinicalTrials.gov MCP Server", () => {
  it("lists tools and handles get_version and clinicaltrials://version resource", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () =>
      mockJsonResponse({
        apiVersion: "2.0.5",
        dataTimestamp: "2026-12-16T10:00:05",
      }),
    );

    const server = createClinicalTrialsServer({ fetchImpl: fetchMock });
    const client = new Client({ name: "test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    const { tools } = await client.listTools();
    const toolNames = tools.map((t) => t.name);
    expect(toolNames).toContain("search_studies");
    expect(toolNames).toContain("get_study");
    expect(toolNames).toContain("get_version");
    expect(toolNames).toContain("get_field_value_stats");

    const result = await client.callTool({ name: "get_version", arguments: {} });
    expect(result.isError).toBeFalsy();
    const textContent = (result.content as Array<{ type: string; text: string }>)[0];
    expect(JSON.parse(textContent.text)).toEqual({
      apiVersion: "2.0.5",
      dataTimestamp: "2026-12-16T10:00:05",
    });

    const resource = await client.readResource({
      uri: "clinicaltrials://version",
    });
    expect(resource.contents[0]).toMatchObject({
      uri: "clinicaltrials://version",
      mimeType: "application/json",
    });

    await client.close();
    await server.close();
  });
});
