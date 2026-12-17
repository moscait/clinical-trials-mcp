import {
  ClinicalTrialsApiError,
  DEFAULT_CTG_BASE_URL,
  DEFAULT_SUMMARY_FIELDS,
  OPEN_OVERALL_STATUSES,
  type GetStudyParams,
  type SearchStudiesParams,
  type VersionResponse,
} from "./types.js";

export interface ClinicalTrialsClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export class ClinicalTrialsClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: ClinicalTrialsClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_CTG_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    path: string,
    query?: URLSearchParams,
    expectText = false,
  ): Promise<T> {
    const qs = query?.toString();
    const url = `${this.baseUrl}${path}${qs ? `?${qs}` : ""}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: expectText ? "text/csv, text/plain" : "application/json",
          "User-Agent": "clinicaltrials-gov-mcp/1.0.0",
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new ClinicalTrialsApiError({
          status: response.status,
          statusText: response.statusText,
          url,
          body,
        });
      }

      if (expectText) {
        return (await response.text()) as T;
      }
      return (await response.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  async getVersion(): Promise<VersionResponse> {
    return this.request<VersionResponse>("/version");
  }

  async searchStudies(params: SearchStudiesParams = {}): Promise<unknown> {
    const query = new URLSearchParams();

    if (params.queryCond) query.set("query.cond", params.queryCond);
    if (params.queryTerm) query.set("query.term", params.queryTerm);
    if (params.queryLocn) query.set("query.locn", params.queryLocn);
    if (params.queryTitles) query.set("query.titles", params.queryTitles);
    if (params.queryIntr) query.set("query.intr", params.queryIntr);
    if (params.queryOutc) query.set("query.outc", params.queryOutc);
    if (params.querySpons) query.set("query.spons", params.querySpons);
    if (params.queryLead) query.set("query.lead", params.queryLead);
    if (params.queryId) query.set("query.id", params.queryId);
    if (params.queryPatient) query.set("query.patient", params.queryPatient);

    if (params.filterOverallStatus?.length) {
      query.set("filter.overallStatus", params.filterOverallStatus.join(","));
    } else if (params.openOnly) {
      query.set("filter.overallStatus", OPEN_OVERALL_STATUSES.join(","));
    }
    if (params.filterGeo) query.set("filter.geo", params.filterGeo);
    if (params.filterIds?.length) {
      query.set("filter.ids", params.filterIds.join(","));
    }

    const advancedClauses: string[] = [];
    if (params.filterAdvanced) {
      advancedClauses.push(`(${params.filterAdvanced})`);
    }
    if (params.excludeOverallStatus?.length) {
      const excluded =
        params.excludeOverallStatus.length === 1
          ? params.excludeOverallStatus[0]
          : `(${params.excludeOverallStatus.join(" OR ")})`;
      advancedClauses.push(`NOT AREA[OverallStatus]${excluded}`);
    }
    if (advancedClauses.length === 1) {
      // Unwrap single user-supplied filterAdvanced without extra parens
      query.set(
        "filter.advanced",
        params.filterAdvanced && !params.excludeOverallStatus?.length
          ? params.filterAdvanced
          : advancedClauses[0],
      );
    } else if (advancedClauses.length > 1) {
      query.set("filter.advanced", advancedClauses.join(" AND "));
    }

    if (params.filterSynonyms?.length) {
      query.set("filter.synonyms", params.filterSynonyms.join(","));
    }

    const format = params.format ?? "json";
    query.set("format", format);

    if (params.markupFormat) {
      query.set("markupFormat", params.markupFormat);
    }

    if (params.fields?.length) {
      query.set("fields", params.fields.join(","));
    } else if (!params.fullRecord) {
      query.set("fields", DEFAULT_SUMMARY_FIELDS.join(","));
    }

    if (params.sort?.length) {
      query.set("sort", params.sort.join(","));
    }
    if (params.pageSize !== undefined) {
      query.set("pageSize", String(params.pageSize));
    }
    if (params.pageToken) {
      query.set("pageToken", params.pageToken);
    }
    if (params.countTotal !== undefined) {
      query.set("countTotal", String(params.countTotal));
    }

    return this.request<unknown>("/studies", query, format === "csv");
  }

  async getStudy(params: GetStudyParams): Promise<unknown> {
    const normalizedId = params.nctId.trim().toUpperCase();
    const query = new URLSearchParams();
    const format = params.format ?? "json";

    query.set("format", format);
    if (params.markupFormat) {
      query.set("markupFormat", params.markupFormat);
    }
    if (params.fields?.length) {
      query.set("fields", params.fields.join(","));
    }

    return this.request<unknown>(
      `/studies/${encodeURIComponent(normalizedId)}`,
      query,
      format === "csv",
    );
  }

  async getStudyMetadata(options?: {
    includeIndexedOnly?: boolean;
    includeHistoricOnly?: boolean;
  }): Promise<unknown> {
    const query = new URLSearchParams();
    if (options?.includeIndexedOnly !== undefined) {
      query.set("includeIndexedOnly", String(options.includeIndexedOnly));
    }
    if (options?.includeHistoricOnly !== undefined) {
      query.set("includeHistoricOnly", String(options.includeHistoricOnly));
    }
    return this.request<unknown>("/studies/metadata", query);
  }

  async getSearchAreas(): Promise<unknown> {
    return this.request<unknown>("/studies/search-areas");
  }

  async getEnums(enumType?: string): Promise<unknown> {
    const enums = await this.request<Array<{ type: string; values: unknown[] }>>(
      "/studies/enums",
    );
    if (!enumType) {
      return enums;
    }
    const needle = enumType.toLowerCase();
    return enums.filter((entry) => entry.type.toLowerCase().includes(needle));
  }

  async getStudySizeStats(): Promise<unknown> {
    return this.request<unknown>("/stats/size");
  }

  async getFieldValueStats(options?: {
    fields?: string[];
    types?: Array<"ENUM" | "STRING" | "DATE" | "INTEGER" | "NUMBER" | "BOOLEAN">;
  }): Promise<unknown> {
    const query = new URLSearchParams();
    if (options?.fields?.length) {
      query.set("fields", options.fields.join(","));
    }
    if (options?.types?.length) {
      query.set("types", options.types.join(","));
    }
    return this.request<unknown>("/stats/field/values", query);
  }

  async getFieldSizeStats(fields?: string[]): Promise<unknown> {
    const query = new URLSearchParams();
    if (fields?.length) {
      query.set("fields", fields.join(","));
    }
    return this.request<unknown>("/stats/field/sizes", query);
  }
}
