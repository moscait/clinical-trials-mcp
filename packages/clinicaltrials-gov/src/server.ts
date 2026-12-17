import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  ClinicalTrialsClient,
  type ClinicalTrialsClientOptions,
} from "./client.js";
import { OVERALL_STATUS_VALUES } from "./types.js";

function formatResult(data: unknown, isRawText = false) {
  return {
    content: [
      {
        type: "text" as const,
        text: isRawText ? String(data) : JSON.stringify(data, null, 2),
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

export function createClinicalTrialsServer(
  options: ClinicalTrialsClientOptions = {},
): McpServer {
  const client = new ClinicalTrialsClient(options);

  const server = new McpServer({
    name: "clinicaltrials-gov",
    version: "1.0.0",
  });

  // 1. search_studies
  server.registerTool(
    "search_studies",
    {
      title: "Search ClinicalTrials.gov Studies",
      description:
        "Search clinical studies from ClinicalTrials.gov API v2 (GET /api/v2/studies). " +
        "Supports condition, intervention, location, sponsor, status, geo-distance, Essie advanced filters, pagination, and JSON/CSV output. " +
        "By default returns key summary fields to keep responses concise; pass `fields` to select specific fields or `fullRecord: true` for complete study records.",
      inputSchema: {
        queryCond: z
          .string()
          .optional()
          .describe("Conditions or diseases query (query.cond), e.g. 'lung cancer'."),
        queryTerm: z
          .string()
          .optional()
          .describe("General full-text search terms (query.term)."),
        queryLocn: z
          .string()
          .optional()
          .describe("Location terms (query.locn), e.g. 'Boston, Massachusetts'."),
        queryTitles: z
          .string()
          .optional()
          .describe("Title or acronym query (query.titles)."),
        queryIntr: z
          .string()
          .optional()
          .describe("Intervention or treatment query (query.intr), e.g. 'Pembrolizumab'."),
        queryOutc: z
          .string()
          .optional()
          .describe("Outcome measure query (query.outc)."),
        querySpons: z
          .string()
          .optional()
          .describe("Sponsor or collaborator query (query.spons)."),
        queryLead: z
          .string()
          .optional()
          .describe("Lead sponsor name query (query.lead)."),
        queryId: z
          .string()
          .optional()
          .describe("Study identifier query (query.id)."),
        queryPatient: z
          .string()
          .optional()
          .describe("Patient-friendly search query (query.patient)."),
        filterOverallStatus: z
          .array(z.enum(OVERALL_STATUS_VALUES))
          .optional()
          .describe(
            "Allow-list of overall recruitment statuses (filter.overallStatus). Cannot contain negations; use `excludeOverallStatus` or `openOnly` to exclude closed studies.",
          ),
        excludeOverallStatus: z
          .array(z.enum(OVERALL_STATUS_VALUES))
          .optional()
          .describe(
            "Exclude one or more statuses (e.g. ['COMPLETED', 'TERMINATED', 'WITHDRAWN', 'SUSPENDED']). Translated into an Essie `NOT AREA[OverallStatus](...)` clause in `filter.advanced`.",
          ),
        openOnly: z
          .boolean()
          .optional()
          .describe(
            "Convenience filter for studies a patient may be able to enter (RECRUITING, NOT_YET_RECRUITING, ENROLLING_BY_INVITATION, AVAILABLE). Ignored if `filterOverallStatus` is explicitly provided.",
          ),
        filterGeo: z
          .string()
          .optional()
          .describe(
            "Geographic distance filter (filter.geo), e.g. 'distance(39.0035707,-77.1013313,50mi)'.",
          ),
        filterIds: z
          .array(z.string())
          .optional()
          .describe("Filter to specific NCT IDs (filter.ids)."),
        filterAdvanced: z
          .string()
          .optional()
          .describe(
            "Essie expression advanced filter (filter.advanced), e.g. 'AREA[StartDate]RANGE[2024-01-01,MAX]'.",
          ),
        filterSynonyms: z
          .array(z.string())
          .optional()
          .describe("Filter by area:synonym_id pairs (filter.synonyms)."),
        fields: z
          .array(z.string())
          .optional()
          .describe(
            "Specific fields/modules to return (e.g. ['NCTId', 'BriefTitle', 'EligibilityModule']).",
          ),
        fullRecord: z
          .boolean()
          .optional()
          .default(false)
          .describe(
            "When true and `fields` is omitted, return complete study records instead of default summary fields.",
          ),
        sort: z
          .array(z.string())
          .optional()
          .describe("Sort directives, e.g. ['LastUpdatePostDate:desc']."),
        pageSize: z
          .number()
          .int()
          .min(1)
          .max(1000)
          .optional()
          .default(10)
          .describe("Number of studies per page (1-1000, default 10)."),
        pageToken: z
          .string()
          .optional()
          .describe("Pagination token from a previous search's `nextPageToken`."),
        countTotal: z
          .boolean()
          .optional()
          .default(true)
          .describe("Include total matching study count in response."),
        format: z
          .enum(["json", "csv"])
          .optional()
          .default("json")
          .describe("Response format: 'json' (default) or 'csv'."),
        markupFormat: z
          .enum(["markdown", "legacy"])
          .optional()
          .describe("Markup format for rich text fields."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.searchStudies(args);
        return formatResult(result, args.format === "csv");
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 2. get_study
  server.registerTool(
    "get_study",
    {
      title: "Get ClinicalTrials.gov Study",
      description:
        "Retrieve a single clinical study record by NCT ID (GET /api/v2/studies/{nctId}).",
      inputSchema: {
        nctId: z
          .string()
          .regex(/^NCT\d{8}$/i, "Must be a valid NCT ID such as NCT04852770")
          .describe("ClinicalTrials.gov study identifier (e.g. 'NCT04852770')."),
        fields: z
          .array(z.string())
          .optional()
          .describe(
            "Optional subset of fields/modules to return (e.g. ['ProtocolSection', 'ResultsSection']).",
          ),
        format: z
          .enum(["json", "csv"])
          .optional()
          .default("json")
          .describe("Response format: 'json' (default) or 'csv'."),
        markupFormat: z
          .enum(["markdown", "legacy"])
          .optional()
          .describe("Markup format for rich text fields."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.getStudy(args);
        return formatResult(result, args.format === "csv");
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 3. get_version
  server.registerTool(
    "get_version",
    {
      title: "Get ClinicalTrials.gov API Version & Data Timestamp",
      description:
        "Check the ClinicalTrials.gov API version and `dataTimestamp` of the latest data refresh (Monday–Friday, generally by 9 a.m. ET).",
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      try {
        const result = await client.getVersion();
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 4. get_study_metadata
  server.registerTool(
    "get_study_metadata",
    {
      title: "Get Study Data Model Metadata",
      description:
        "Retrieve the ClinicalTrials.gov study data model field definitions (GET /api/v2/studies/metadata).",
      inputSchema: {
        includeIndexedOnly: z
          .boolean()
          .optional()
          .describe("Include indexed-only fields."),
        includeHistoricOnly: z
          .boolean()
          .optional()
          .describe("Include historic-only fields."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.getStudyMetadata(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 5. get_search_areas
  server.registerTool(
    "get_search_areas",
    {
      title: "Get Search Areas",
      description:
        "Retrieve the searchable areas and field mappings supported by ClinicalTrials.gov (GET /api/v2/studies/search-areas).",
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      try {
        const result = await client.getSearchAreas();
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 6. get_enums
  server.registerTool(
    "get_enums",
    {
      title: "Get Controlled Vocabulary Enums",
      description:
        "Retrieve controlled vocabulary enumerations from ClinicalTrials.gov (GET /api/v2/studies/enums). Optionally filter by enum type name.",
      inputSchema: {
        enumType: z
          .string()
          .optional()
          .describe(
            "Optional case-insensitive substring to filter enum types (e.g. 'Phase', 'Status', 'Intervention').",
          ),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async ({ enumType }) => {
      try {
        const result = await client.getEnums(enumType);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 7. get_study_size_stats
  server.registerTool(
    "get_study_size_stats",
    {
      title: "Get Study Size Statistics",
      description:
        "Retrieve total study count and JSON size distribution statistics across ClinicalTrials.gov (GET /api/v2/stats/size).",
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      try {
        const result = await client.getStudySizeStats();
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 8. get_field_value_stats
  server.registerTool(
    "get_field_value_stats",
    {
      title: "Get Field Value Statistics",
      description:
        "Retrieve value distribution statistics for study fields (GET /api/v2/stats/field/values).",
      inputSchema: {
        fields: z
          .array(z.string())
          .optional()
          .describe("Field names or piece names, e.g. ['OverallStatus', 'Phase']."),
        types: z
          .array(z.enum(["ENUM", "STRING", "DATE", "INTEGER", "NUMBER", "BOOLEAN"]))
          .optional()
          .describe("Filter statistics by field data types."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.getFieldValueStats(args);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // 9. get_field_size_stats
  server.registerTool(
    "get_field_size_stats",
    {
      title: "Get Field List Size Statistics",
      description:
        "Retrieve list/array size statistics for study fields (GET /api/v2/stats/field/sizes).",
      inputSchema: {
        fields: z
          .array(z.string())
          .optional()
          .describe("Field names to inspect list sizes for."),
      },
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
    },
    async ({ fields }) => {
      try {
        const result = await client.getFieldSizeStats(fields);
        return formatResult(result);
      } catch (err) {
        return formatError(err);
      }
    },
  );

  // Resource: clinicaltrials://version
  server.registerResource(
    "version",
    "clinicaltrials://version",
    {
      title: "ClinicalTrials.gov API Version & Data Timestamp",
      description: "Current API version and dataTimestamp of the last data refresh.",
      mimeType: "application/json",
    },
    async (uri) => {
      const version = await client.getVersion();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(version, null, 2),
          },
        ],
      };
    },
  );

  // Resource template: clinicaltrials://study/{nctId}
  server.registerResource(
    "study",
    new ResourceTemplate("clinicaltrials://study/{nctId}", { list: undefined }),
    {
      title: "ClinicalTrials.gov Study Record",
      description: "Full JSON record for a ClinicalTrials.gov study by NCT ID.",
      mimeType: "application/json",
    },
    async (uri, { nctId }) => {
      const id = Array.isArray(nctId) ? nctId[0] : nctId;
      const study = await client.getStudy({ nctId: id, format: "json" });
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(study, null, 2),
          },
        ],
      };
    },
  );

  return server;
}
