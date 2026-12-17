import {
  DEFAULT_NCI_CTS_BASE_URL,
  DEFAULT_TRIAL_SUMMARY_FIELDS,
  MissingApiKeyError,
  NciCtsApiError,
  type AggregateTrialsParams,
  type GetTrialParams,
  type NciCtsClientOptions,
  type SearchDiseasesParams,
  type SearchInterventionsParams,
  type SearchOrganizationsParams,
  type SearchTrialsParams,
} from "./types.js";

function appendArrayParam(
  query: URLSearchParams,
  key: string,
  values?: string[],
) {
  if (!values?.length) return;
  for (const val of values) {
    query.append(key, val);
  }
}

export class NciCtsClient {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: NciCtsClientOptions = {}) {
    this.apiKey = options.apiKey?.trim() || undefined;
    this.baseUrl = (options.baseUrl ?? DEFAULT_NCI_CTS_BASE_URL).replace(
      /\/+$/,
      "",
    );
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private getRequiredApiKey(): string {
    if (!this.apiKey) {
      throw new MissingApiKeyError();
    }
    return this.apiKey;
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    options?: {
      query?: URLSearchParams;
      body?: Record<string, unknown>;
    },
  ): Promise<T> {
    const apiKey = this.getRequiredApiKey();
    const qs = options?.query?.toString();
    const url = `${this.baseUrl}${path}${qs ? `?${qs}` : ""}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "x-api-key": apiKey,
        "User-Agent": "nci-cts-mcp/1.0.0",
      };
      if (method === "POST") {
        headers["Content-Type"] = "application/json";
      }

      const response = await this.fetchImpl(url, {
        method,
        headers,
        body: options?.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new NciCtsApiError({
          status: response.status,
          statusText: response.statusText,
          url,
          body: text,
        });
      }

      return (await response.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  async searchTrials(params: SearchTrialsParams = {}): Promise<unknown> {
    const body: Record<string, unknown> = {
      ...(params.extraParams ?? {}),
    };

    if (params.keyword) body._fulltext = params.keyword;
    if (params.currentTrialStatus?.length) {
      body.current_trial_status = params.currentTrialStatus;
    }
    if (params.primaryPurpose?.length) {
      body.primary_purpose = params.primaryPurpose;
    }
    if (params.phase?.length) body.phase = params.phase;
    if (params.studySource?.length) body.study_source = params.studySource;

    if (params.diseaseCodes?.length) {
      body["diseases.nci_thesaurus_concept_id"] = params.diseaseCodes;
    }
    if (params.maintype?.length) body.maintype = params.maintype;
    if (params.subtype?.length) body.subtype = params.subtype;
    if (params.stage?.length) body.stage = params.stage;

    if (params.interventionCodes?.length) {
      body["arms.interventions.nci_thesaurus_concept_id"] =
        params.interventionCodes;
    }

    if (params.leadOrg) body.lead_org = params.leadOrg;
    if (params.sitesOrgName) body["sites.org_name"] = params.sitesOrgName;
    if (params.sitesOrgCity) body["sites.org_city"] = params.sitesOrgCity;
    if (params.sitesOrgStateOrProvince) {
      body["sites.org_state_or_province"] = params.sitesOrgStateOrProvince;
    }
    if (params.sitesOrgCountry) {
      body["sites.org_country"] = params.sitesOrgCountry;
    }
    if (params.sitesOrgPostalCode) {
      body["sites.org_postal_code"] = params.sitesOrgPostalCode;
    }

    if (
      params.sitesOrgCoordinatesLat !== undefined &&
      params.sitesOrgCoordinatesLon !== undefined
    ) {
      body["sites.org_coordinates_lat"] = params.sitesOrgCoordinatesLat;
      body["sites.org_coordinates_lon"] = params.sitesOrgCoordinatesLon;
      if (params.sitesOrgCoordinatesDist) {
        body["sites.org_coordinates_dist"] = params.sitesOrgCoordinatesDist;
      }
    }

    if (params.gender) body["eligibility.structured.gender"] = params.gender;
    if (params.patientAge !== undefined) {
      body["eligibility.structured.min_age_in_years_lte"] = params.patientAge;
      body["eligibility.structured.max_age_in_years_gte"] = params.patientAge;
    }

    if (params.include?.length) {
      body.include = params.include;
    } else if (!params.fullRecord) {
      body.include = [...DEFAULT_TRIAL_SUMMARY_FIELDS];
    }

    if (params.exclude?.length) {
      body.exclude = params.exclude;
    }

    body.size = params.size ?? 10;
    body.from = params.from ?? 0;

    return this.request<unknown>("POST", "/trials", { body });
  }

  async getTrial(params: GetTrialParams): Promise<unknown> {
    const id = params.id.trim();
    const query = new URLSearchParams();
    appendArrayParam(query, "include", params.include);
    appendArrayParam(query, "exclude", params.exclude);

    return this.request<unknown>(
      "GET",
      `/trials/${encodeURIComponent(id)}`,
      { query },
    );
  }

  async aggregateTrials(params: AggregateTrialsParams): Promise<unknown> {
    const body: Record<string, unknown> = {
      ...(params.filters ?? {}),
      agg_field: params.aggField,
      include: ["none"],
    };
    if (params.aggName) {
      body.agg_name = params.aggName;
    }
    return this.request<unknown>("POST", "/trials", { body });
  }

  async searchDiseases(params: SearchDiseasesParams = {}): Promise<unknown> {
    const query = new URLSearchParams();
    if (params.name) query.set("name", params.name);
    appendArrayParam(query, "type", params.type);
    appendArrayParam(query, "codes", params.codes);
    appendArrayParam(query, "current_trial_status", params.currentTrialStatus);
    if (params.size !== undefined) query.set("size", String(params.size));
    if (params.from !== undefined) query.set("from", String(params.from));
    if (params.sort) query.set("sort", params.sort);
    if (params.order) query.set("order", params.order);

    return this.request<unknown>("GET", "/diseases", { query });
  }

  async searchInterventions(
    params: SearchInterventionsParams = {},
  ): Promise<unknown> {
    const query = new URLSearchParams();
    if (params.name) query.set("name", params.name);
    appendArrayParam(query, "category", params.category);
    appendArrayParam(query, "codes", params.codes);
    appendArrayParam(query, "current_trial_status", params.currentTrialStatus);
    if (params.size !== undefined) query.set("size", String(params.size));
    if (params.from !== undefined) query.set("from", String(params.from));
    if (params.sort) query.set("sort", params.sort);
    if (params.order) query.set("order", params.order);

    return this.request<unknown>("GET", "/interventions", { query });
  }

  async searchOrganizations(
    params: SearchOrganizationsParams = {},
  ): Promise<unknown> {
    const query = new URLSearchParams();
    if (params.name) query.set("name", params.name);
    if (params.orgCity) query.set("org_city", params.orgCity);
    if (params.orgStateOrProvince) {
      query.set("org_state_or_province", params.orgStateOrProvince);
    }
    if (params.orgCountry) query.set("org_country", params.orgCountry);
    if (params.orgPostalCode) {
      query.set("org_postal_code", params.orgPostalCode);
    }
    appendArrayParam(query, "current_trial_status", params.currentTrialStatus);
    if (params.size !== undefined) query.set("size", String(params.size));
    if (params.from !== undefined) query.set("from", String(params.from));
    if (params.sort) query.set("sort", params.sort);
    if (params.order) query.set("order", params.order);

    return this.request<unknown>("GET", "/organizations", { query });
  }
}
