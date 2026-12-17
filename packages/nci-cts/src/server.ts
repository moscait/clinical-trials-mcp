import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { NciCtsClient } from "./client.js";
import type { NciCtsClientOptions } from "./types.js";

function formatResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function formatError(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

export function createNciCtsServer(
  options: NciCtsClientOptions = {},
): McpServer {
  const client = new NciCtsClient(options);

  const server = new McpServer({
    name: "nci-cts",
    version: "1.0.0",
  });

  // 1. search_trials
  server.registerTool(
    "search_trials",
    {
      title: "Search NCI Cancer Clinical Trials",
      description:
        "Search cancer clinical trials from NCI's Clinical Trials Reporting Program (CTRP) database via the NCI CTS API v2 (POST /api/v2/trials). " +
        "Requires NCI_API_KEY. Use `search_diseases` or `search_interventions` first to find NCI Thesaurus C-codes (e.g. 'C4872' for Breast Cancer). " +
        "By default returns key summary fields; pass `include` or `fullRecord: true` for more detail.",
      inputSchema: {
        keyword: z
          .string()
          .optional()
          .describe("Full-text keyword search across trial fields (_fulltext)."),
        currentTrialStatus: z
          .array(z.string())
          .optional()
          .describe(
            "Filter by trial status (e.g. ['Active', 'Approved', 'In Review', 'Complete']).",
          ),
        primaryPurpose: z
          .array(z.string())
          .optional()
          .describe(
            "Filter by primary purpose (e.g. ['TREATMENT', 'PREVENTION', 'DIAGNOSTIC', 'SCREENING', 'SUPPORTIVE_CARE']).",
          ),
        phase: z
          .array(z.string())
          .optional()
          .describe("Filter by trial phase (e.g. ['I', 'I_II', 'II', 'III', 'IV'])."),
        studySource: z
          .array(z.string())
          .optional()
          .describe(
            "Filter by study source (e.g. ['National', 'Institutional', 'Externally Peer Reviewed', 'Industrial']).",
          ),
        diseaseCodes: z
          .array(z.string())
          .optional()
          .describe(
            "NCI Thesaurus disease concept IDs (diseases.nci_thesaurus_concept_id), e.g. ['C4872'].",
          ),
        maintype: z
          .array(z.string())
          .optional()
          .describe("NCI Thesaurus C-codes for main cancer types."),
        subtype: z
          .array(z.string())
          .optional()
          .describe("NCI Thesaurus C-codes for cancer subtypes."),
        stage: z
          .array(z.string())
          .optional()
          .describe("NCI Thesaurus C-codes for cancer stages."),
        interventionCodes: z
          .array(z.string())
          .optional()
          .describe(
            "NCI Thesaurus intervention/drug concept IDs (arms.interventions.nci_thesaurus_concept_id).",
          ),
        leadOrg: z
          .string()
          .optional()
          .describe("Lead organization name (lead_org)."),
        sitesOrgName: z
          .string()
          .optional()
          .describe("Participating site organization name (sites.org_name)."),
        sitesOrgCity: z
          .string()
          .optional()
          .describe("Participating site city (sites.org_city)."),
        sitesOrgStateOrProvince: z
          .string()
          .optional()
          .describe(
            "Participating site state/province code (sites.org_state_or_province), e.g. 'MD'.",
          ),
        sitesOrgCountry: z
          .string()
          .optional()
          .describe("Participating site country (sites.org_country), e.g. 'United States'."),
        sitesOrgPostalCode: z
          .string()
          .optional()
          .describe("Participating site postal/ZIP code (sites.org_postal_code)."),
        sitesOrgCoordinatesLat: z
          .number()
          .optional()
          .describe("Latitude for geographic proximity search."),
        sitesOrgCoordinatesLon: z
          .number()
          .optional()
          .describe("Longitude for geographic proximity search."),
        sitesOrgCoordinatesDist: z
          .string()
          .optional()
          .describe("Distance radius for proximity search, e.g. '50mi' or '100km'."),
        gender: z
          .enum(["MALE", "FEMALE", "BOTH"])
          .optional()
          .describe("Filter by eligible gender."),
        patientAge: z
          .number()
          .min(0)
          .max(120)
          .optional()
          .describe(
            "Filter trials eligible for a patient of this age in years (matches min_age <= age <= max_age).",
          ),
        include: z
          .array(z.string())
          .optional()
          .describe("Explicit list of trial fields to return."),
        exclude: z
          .array(z.string())
          .optional()
          .describe("List of trial fields to exclude."),
        fullRecord: z
          .boolean()
          .optional()
          .default(false)
          .describe(
            "When true and `include` is omitted, return full trial documents instead of default summary fields.",
          ),
        size: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .default(10)
          .describe("Number of trials per page (1-50, default 10)."),
        from: z
          .number()
          .int()
          .min(0)
          .optional()
          .default(0)
          .describe("Pagination offset (default 0)."),
        extraParams: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            "Additional raw NCI CTS API v2 query fields merged into the POST /trials request body.",
          ),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.searchTrials(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 2. get_trial
  server.registerTool(
    "get_trial",
    {
      title: "Get NCI Cancer Clinical Trial",
      description:
        "Retrieve a single cancer clinical trial by NCI ID (e.g. 'NCI-2020-00001') or NCT ID (e.g. 'NCT04852770') via GET /api/v2/trials/{id}.",
      inputSchema: {
        id: z
          .string()
          .min(1)
          .describe("NCI ID (e.g. 'NCI-2020-00001') or NCT ID (e.g. 'NCT04852770')."),
        include: z
          .array(z.string())
          .optional()
          .describe("Optional fields to include in the returned trial."),
        exclude: z
          .array(z.string())
          .optional()
          .describe("Optional fields to exclude from the returned trial."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.getTrial(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 3. aggregate_trials
  server.registerTool(
    "aggregate_trials",
    {
      title: "Aggregate NCI Cancer Clinical Trials",
      description:
        "Compute facet/count aggregations across NCI cancer clinical trials without returning full trial records (POST /api/v2/trials with agg_field & include=['none']).",
      inputSchema: {
        aggField: z
          .union([z.string(), z.array(z.string())])
          .describe(
            "Field(s) to aggregate by, e.g. 'current_trial_status', 'phase', or 'primary_purpose'.",
          ),
        aggName: z
          .string()
          .optional()
          .describe("Optional name for the aggregation."),
        filters: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            "Optional raw NCI CTS trial filters to apply before aggregating (e.g. { current_trial_status: ['Active'] }).",
          ),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.aggregateTrials(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 4. search_diseases
  server.registerTool(
    "search_diseases",
    {
      title: "Search NCI Diseases Dictionary",
      description:
        "Search NCI Thesaurus cancer disease terms and retrieve their C-codes (GET /api/v2/diseases) for use in `search_trials`.",
      inputSchema: {
        name: z
          .string()
          .optional()
          .describe("Substring to match disease names, e.g. 'breast cancer'."),
        type: z
          .array(z.string())
          .optional()
          .describe(
            "Filter by disease term type (e.g. ['maintype', 'subtype', 'stage', 'grade', 'finding']).",
          ),
        codes: z
          .array(z.string())
          .optional()
          .describe("Filter by specific NCI Thesaurus C-codes."),
        currentTrialStatus: z
          .array(z.string())
          .optional()
          .describe("Limit to diseases present in trials with these statuses."),
        size: z
          .number()
          .int()
          .min(0)
          .optional()
          .default(20)
          .describe("Number of results (default 20; pass 0 for full list)."),
        from: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Pagination offset."),
        sort: z.string().optional().describe("Field to sort by."),
        order: z.enum(["asc", "desc"]).optional().describe("Sort order."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.searchDiseases(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 5. search_interventions
  server.registerTool(
    "search_interventions",
    {
      title: "Search NCI Interventions Dictionary",
      description:
        "Search NCI Thesaurus cancer drugs, agents, and therapeutic interventions (GET /api/v2/interventions) to retrieve C-codes for `search_trials`.",
      inputSchema: {
        name: z
          .string()
          .optional()
          .describe("Substring to match intervention names, e.g. 'pembrolizumab'."),
        category: z
          .array(z.string())
          .optional()
          .describe("Filter by intervention category (e.g. ['agent', 'agent category', 'other'])."),
        codes: z
          .array(z.string())
          .optional()
          .describe("Filter by specific NCI Thesaurus C-codes."),
        currentTrialStatus: z
          .array(z.string())
          .optional()
          .describe("Limit to interventions in trials with these statuses."),
        size: z
          .number()
          .int()
          .min(0)
          .optional()
          .default(20)
          .describe("Number of results (default 20; pass 0 for full list)."),
        from: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Pagination offset."),
        sort: z.string().optional().describe("Field to sort by."),
        order: z.enum(["asc", "desc"]).optional().describe("Sort order."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.searchInterventions(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 6. search_organizations
  server.registerTool(
    "search_organizations",
    {
      title: "Search NCI Organizations & Sites",
      description:
        "Search participating organizations, cancer centers, and sponsors in NCI's CTRP database (GET /api/v2/organizations).",
      inputSchema: {
        name: z
          .string()
          .optional()
          .describe("Organization name substring, e.g. 'Mayo Clinic'."),
        orgCity: z.string().optional().describe("City filter (org_city)."),
        orgStateOrProvince: z
          .string()
          .optional()
          .describe("State or province filter (org_state_or_province), e.g. 'NY'."),
        orgCountry: z
          .string()
          .optional()
          .describe("Country filter (org_country), e.g. 'United States'."),
        orgPostalCode: z
          .string()
          .optional()
          .describe("Postal/ZIP code filter (org_postal_code)."),
        currentTrialStatus: z
          .array(z.string())
          .optional()
          .describe("Limit to organizations participating in trials with these statuses."),
        size: z
          .number()
          .int()
          .min(0)
          .optional()
          .default(20)
          .describe("Number of results (default 20)."),
        from: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Pagination offset."),
        sort: z.string().optional().describe("Field to sort by."),
        order: z.enum(["asc", "desc"]).optional().describe("Sort order."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.searchOrganizations(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // Resource template: nci-cts://trial/{id}
  server.registerResource(
    "trial",
    new ResourceTemplate("nci-cts://trial/{id}", { list: undefined }),
    {
      title: "NCI Cancer Clinical Trial Record",
      description: "Full JSON record for an NCI cancer clinical trial by NCI ID or NCT ID.",
      mimeType: "application/json",
    },
    async (uri, { id }) => {
      const trialId = Array.isArray(id) ? id[0] : id;
      const trial = await client.getTrial({ id: trialId });
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(trial, null, 2),
          },
        ],
      };
    },
  );

  return server;
}
