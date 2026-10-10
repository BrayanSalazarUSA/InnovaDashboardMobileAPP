import type { ReportEvidenceRule } from "@/types/reportEvidenceRule";

type EvidenceFile = {
  uri?: string;
  type?: string;
  name?: string;
};

type CaptureEvidence = {
  id: number;
  captureType: string;
};

export function countReportEvidence(
  files: EvidenceFile[] = [],
  captures: CaptureEvidence[] = [],
  rule: ReportEvidenceRule = { minPhotos: 2, minVideos: 2, minTotal: 4 },
) {
  let photos = 0;
  let videos = 0;

  for (const file of files) {
    if (!file.uri) continue;
    const type = file.type?.trim().toLowerCase();
    const name = (file.name || file.uri).split(/[?#]/)[0].toLowerCase();
    if (type?.startsWith("video/") || type === "video") {
      videos++;
    } else if (type?.startsWith("image/") || type === "image") {
      photos++;
    } else if (/\.(mp4|mov|m4v|webm|avi|3gp)$/.test(name)) {
      videos++;
    } else if (/\.(jpe?g|png|webp|heic|heif|gif|bmp)$/.test(name)) {
      photos++;
    }
  }

  const seenCaptureIds = new Set<number>();
  for (const capture of captures) {
    if (capture.id == null || seenCaptureIds.has(capture.id)) continue;
    seenCaptureIds.add(capture.id);
    if (capture.captureType === "IMAGE") photos++;
    if (capture.captureType === "VIDEO") videos++;
  }

  return { photos, videos, total: photos + videos, meetsMinimum: photos >= rule.minPhotos && videos >= rule.minVideos && photos + videos >= rule.minTotal };
}

export function evidenceRequirementText(rule: ReportEvidenceRule) {
  const photoText = `${rule.minPhotos} ${rule.minPhotos === 1 ? "foto" : "fotos"}`;
  const videoText = `${rule.minVideos} ${rule.minVideos === 1 ? "video" : "videos"}`;
  if (rule.minPhotos === 0 && rule.minVideos === 0) {
    if (rule.minTotal === 0) return "Las evidencias son opcionales para este reporte.";
    if (rule.minTotal === 1) return "Agrega al menos una foto o un video.";
    return `Agrega al menos ${rule.minTotal} evidencias: fotos o videos.`;
  }
  const parts = [];
  if (rule.minPhotos > 0) parts.push(photoText);
  if (rule.minVideos > 0) parts.push(videoText);
  const extra = rule.minTotal > rule.minPhotos + rule.minVideos ? `, con mínimo ${rule.minTotal} evidencias en total` : "";
  return `Agrega al menos ${parts.join(" y ")}${extra}.`;
}
