import { ReportImage } from "@/app/(drawer)/new";
import { PcCapture } from "@/services/evidenceCaptures";

export type LocalDraftReport = {
  localId: string;
  createdAt: string;
  updatedAt: string;

  // Usuario que creo o reclamo el borrador en este dispositivo compartido.
  // Se mantienen opcionales para poder leer borradores creados por versiones
  // anteriores de la app sin perderlos.
  ownerUserId?: number | string;
  ownerUserName?: string;
  lastEditedByUserId?: number | string;
  lastEditedByUserName?: string;
  submittedReportId?: number | string;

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
