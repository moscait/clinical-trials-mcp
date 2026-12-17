export const DEFAULT_NCI_CTS_BASE_URL =
  "https://clinicaltrialsapi.cancer.gov/api/v2";

export const DEFAULT_TRIAL_SUMMARY_FIELDS = [
  "nci_id",
  "nct_id",
  "brief_title",
  "current_trial_status",
  "phase",
  "primary_purpose",
  "study_source",
  "lead_org",
  "start_date",
  "completion_date",
  "diseases",
  "principal_investigator",
] as const;

export interface NciCtsClientOptions {
  apiKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface SearchTrialsParams {
  keyword?: string;
  currentTrialStatus?: string[];
  primaryPurpose?: string[];
  phase?: string[];
  studySource?: string[];
  diseaseCodes?: string[];
  maintype?: string[];
  subtype?: string[];
  stage?: string[];
  interventionCodes?: string[];
  leadOrg?: string;
  sitesOrgName?: string;
  sitesOrgCity?: string;
  sitesOrgStateOrProvince?: string;
  sitesOrgCountry?: string;
  sitesOrgPostalCode?: string;
  sitesOrgCoordinatesLat?: number;
  sitesOrgCoordinatesLon?: number;
  sitesOrgCoordinatesDist?: string;
  gender?: string;
  patientAge?: number;
  include?: string[];
  exclude?: string[];
  fullRecord?: boolean;
  size?: number;
  from?: number;
  extraParams?: Record<string, unknown>;
}

export interface AggregateTrialsParams {
  aggField: string | string[];
  aggName?: string;
  filters?: Record<string, unknown>;
}

export interface GetTrialParams {
  id: string;
  include?: string[];
  exclude?: string[];
}

export interface SearchDiseasesParams {
  name?: string;
  type?: string[];
  codes?: string[];
  currentTrialStatus?: string[];
  size?: number;
  from?: number;
  sort?: string;
  order?: "asc" | "desc";
}

export interface SearchInterventionsParams {
  name?: string;
  category?: string[];
  codes?: string[];
  currentTrialStatus?: string[];
  size?: number;
  from?: number;
  sort?: string;
  order?: "asc" | "desc";
}

export interface SearchOrganizationsParams {
  name?: string;
  orgCity?: string;
  orgStateOrProvince?: string;
  orgCountry?: string;
  orgPostalCode?: string;
  currentTrialStatus?: string[];
  size?: number;
  from?: number;
  sort?: string;
  order?: "asc" | "desc";
}

export class NciCtsApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly url: string;
  public readonly body: string;

  constructor(details: {
    status: number;
    statusText: string;
    url: string;
    body: string;
  }) {
    super(
      `NCI CTS API error (${details.status} ${details.statusText}): ${details.body || "No response body"}`,
    );
    this.name = "NciCtsApiError";
    this.status = details.status;
    this.statusText = details.statusText;
    this.url = details.url;
    this.body = details.body;
  }
}

export class MissingApiKeyError extends Error {
  constructor() {
    super(
      "NCI_API_KEY is not configured. Register for a free developer API key at https://clinicaltrialsapi.cancer.gov and set the NCI_API_KEY environment variable.",
    );
    this.name = "MissingApiKeyError";
  }
}
