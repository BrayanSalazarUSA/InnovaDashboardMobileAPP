import { ReportImage } from "@/app/(drawer)/new";
import { PcCapture } from "@/services/evidenceCaptures";

export type LocalDraftReport = {
  localId: string;
  createdAt: string;
  updatedAt: string;

  // IDs (para submit)
  propertyId: string;
  incidentId: string;
  monitorId: string;

  // 🔥 NOMBRES (para UI offline)
  propertyName?: string;
  incidentLabel?: string;
  monitorName?: string;

  startTime: string;
  endTime: string;
  description: string;

  images: ReportImage[];
  /** Capturas elegidas desde los PCs de monitoreo (solo referencias). */
  pcCaptures?: PcCapture[];
  followings: any[];
  incidentLocations: any[];

  isHighPriority: boolean;
  policeFirstResponderNotified?: boolean;
  policeFirstResponderScene?: string;
  status: "draft" | "ready";
};
