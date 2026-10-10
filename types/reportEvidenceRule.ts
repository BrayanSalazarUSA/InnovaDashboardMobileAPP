export type ReportEvidenceRule = {
  minPhotos: number;
  minVideos: number;
  minTotal: number;
  source?: "DEFAULT" | "ROLE" | "USER";
  ruleKey?: string;
  version?: number | null;
};
