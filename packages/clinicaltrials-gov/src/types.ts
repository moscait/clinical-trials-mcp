export const DEFAULT_CTG_BASE_URL = "https://clinicaltrials.gov/api/v2";

export const OVERALL_STATUS_VALUES = [
  "ACTIVE_NOT_RECRUITING",
  "COMPLETED",
  "ENROLLING_BY_INVITATION",
  "NOT_YET_RECRUITING",
  "RECRUITING",
  "SUSPENDED",
  "TERMINATED",
  "WITHDRAWN",
  "AVAILABLE",
  "NO_LONGER_AVAILABLE",
  "TEMPORARILY_NOT_AVAILABLE",
  "APPROVED_FOR_MARKETING",
  "WITHHELD",
  "UNKNOWN",
] as const;

export type OverallStatus = (typeof OVERALL_STATUS_VALUES)[number];

/** Statuses where a patient may be able to enroll or access a study. */
export const OPEN_OVERALL_STATUSES: readonly OverallStatus[] = [
  "RECRUITING",
  "NOT_YET_RECRUITING",
  "ENROLLING_BY_INVITATION",
  "AVAILABLE",
];

export const DEFAULT_SUMMARY_FIELDS = [
  "NCTId",
  "BriefTitle",
  "OverallStatus",
  "Phase",
  "StudyType",
  "Condition",
  "InterventionName",
  "LeadSponsorName",
  "EnrollmentCount",
  "StartDate",
  "PrimaryCompletionDate",
  "LastUpdatePostDate",
] as const;

export interface SearchStudiesParams {
  queryCond?: string;
  queryTerm?: string;
  queryLocn?: string;
  queryTitles?: string;
  queryIntr?: string;
  queryOutc?: string;
  querySpons?: string;
  queryLead?: string;
  queryId?: string;
  queryPatient?: string;
  filterOverallStatus?: OverallStatus[];
  excludeOverallStatus?: OverallStatus[];
  openOnly?: boolean;
  filterGeo?: string;
  filterIds?: string[];
  filterAdvanced?: string;
  filterSynonyms?: string[];
  fields?: string[];
  sort?: string[];
  pageSize?: number;
  pageToken?: string;
  countTotal?: boolean;
  format?: "json" | "csv";
  markupFormat?: "markdown" | "legacy";
  fullRecord?: boolean;
}

export interface GetStudyParams {
  nctId: string;
  format?: "json" | "csv";
  fields?: string[];
  markupFormat?: "markdown" | "legacy";
}

export interface VersionResponse {
  apiVersion: string;
  dataTimestamp: string;
}

export interface ClinicalTrialsApiErrorDetails {
  status: number;
  statusText: string;
  url: string;
  body: string;
}

export class ClinicalTrialsApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly url: string;
  public readonly body: string;

  constructor(details: ClinicalTrialsApiErrorDetails) {
    super(
      `ClinicalTrials.gov API error (${details.status} ${details.statusText}): ${details.body || "No response body"}`,
    );
    this.name = "ClinicalTrialsApiError";
    this.status = details.status;
    this.statusText = details.statusText;
    this.url = details.url;
    this.body = details.body;
  }
}
