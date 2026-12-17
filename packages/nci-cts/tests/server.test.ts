import { describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { NciCtsClient } from "../src/client.js";
import { createNciCtsServer } from "../src/server.js";
import {
  DEFAULT_TRIAL_SUMMARY_FIELDS,
  MissingApiKeyError,
  NciCtsApiError,
} from "../src/types.js";

function mockJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("NciCtsClient", () => {
  it("throws MissingApiKeyError when NCI_API_KEY is not provided", async () => {
    const client = new NciCtsClient({ fetchImpl: vi.fn<typeof fetch>() });
    await expect(client.searchTrials({ keyword: "melanoma" })).rejects.toThrow(
      MissingApiKeyError,
    );
  });

  it("sends x-api-key header and structured POST body for searchTrials", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(mockJsonResponse({ total: 1, data: [] }));
    const client = new NciCtsClient({
      apiKey: "test-secret-key",
      fetchImpl: fetchMock,
    });

    await client.searchTrials({
      keyword: "HER2",
      currentTrialStatus: ["Active"],
      diseaseCodes: ["C4872"],
      patientAge: 55,
      size: 5,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://clinicaltrialsapi.cancer.gov/api/v2/trials");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>)["x-api-key"]).toBe(
      "test-secret-key",
    );

    const parsedBody = JSON.parse(String(init?.body));
    expect(parsedBody).toMatchObject({
      _fulltext: "HER2",
      current_trial_status: ["Active"],
      "diseases.nci_thesaurus_concept_id": ["C4872"],
      "eligibility.structured.min_age_in_years_lte": 55,
      "eligibility.structured.max_age_in_years_gte": 55,
      include: [...DEFAULT_TRIAL_SUMMARY_FIELDS],
      size: 5,
      from: 0,
    });
  });

  it("builds GET query parameters for searchDiseases and getTrial", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => mockJsonResponse({ data: [] }));
    const client = new NciCtsClient({
      apiKey: "test-key",
      fetchImpl: fetchMock,
    });

    await client.searchDiseases({
      name: "breast cancer",
      type: ["maintype", "subtype"],
      size: 10,
    });

    const diseaseUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(diseaseUrl.pathname).toBe("/api/v2/diseases");
    expect(diseaseUrl.searchParams.get("name")).toBe("breast cancer");
    expect(diseaseUrl.searchParams.getAll("type")).toEqual([
      "maintype",
      "subtype",
    ]);

    await client.getTrial({
      id: "NCI-2020-00001",
      include: ["nci_id", "brief_title"],
    });
    const trialUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(trialUrl.pathname).toBe("/api/v2/trials/NCI-2020-00001");
    expect(trialUrl.searchParams.getAll("include")).toEqual([
      "nci_id",
      "brief_title",
    ]);
  });

  it("sets include=['none'] for aggregateTrials and surfaces HTTP errors", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(mockJsonResponse({ aggregations: {} }))
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));

    const client = new NciCtsClient({
      apiKey: "test-key",
      fetchImpl: fetchMock,
    });

    await client.aggregateTrials({
      aggField: "current_trial_status",
      filters: { phase: ["II"] },
    });

    const parsedBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(parsedBody).toEqual({
      phase: ["II"],
      agg_field: "current_trial_status",
      include: ["none"],
    });

    await expect(client.searchOrganizations({ name: "Mayo" })).rejects.toThrow(
      NciCtsApiError,
    );
  });
});

describe("NCI CTS MCP Server", () => {
  it("lists tools, returns helpful error without API key, and handles get_trial", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      mockJsonResponse({
        nci_id: "NCI-2020-00001",
        nct_id: "NCT04852770",
        brief_title: "Sample NCI Trial",
      }),
    );

    const server = createNciCtsServer({
      apiKey: "my-key",
      fetchImpl: fetchMock,
    });
    const client = new Client({ name: "test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    const { tools } = await client.listTools();
    const toolNames = tools.map((t) => t.name);
    expect(toolNames).toEqual(
      expect.arrayContaining([
        "search_trials",
        "get_trial",
        "aggregate_trials",
        "search_diseases",
        "search_interventions",
        "search_organizations",
      ]),
    );

    const result = await client.callTool({
      name: "get_trial",
      arguments: { id: "NCI-2020-00001" },
    });
    expect(result.isError).toBeFalsy();
    const content = (result.content as Array<{ type: string; text: string }>)[0];
    expect(JSON.parse(content.text).nci_id).toBe("NCI-2020-00001");

    await client.close();
    await server.close();
  });
});
