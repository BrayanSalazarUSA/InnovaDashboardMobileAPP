import { controlledFetch } from "@/utils/controlledTransport";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

const API_URL = resolveApiBaseUrl();
const REQUEST_TIMEOUT_MS = 15000;

export type PcCapture = {
  id: number;
  clientCaptureId?: string;
  stationCode: string;
  stationName?: string;
  captureType: "IMAGE" | "VIDEO";
  /** Formato del backend: "yyyy-MM-dd HH:mm:ss" en hora de Bogota. */
  capturedAt: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  durationSeconds?: number;
  /** "image/jpeg", "image/png" o "video/mp4", segun lo que mando el PC. */
  mimeType?: string;
  status: "AVAILABLE" | "LINKED" | "ARCHIVED";
  pendingReportId?: number | null;
};

/**
 * El archivo completo. Solo para ver una evidencia en grande, descargarla o
 * compartirla.
 */
export function captureFileUrl(captureId: number): string {
  return `${API_URL}/evidence-captures/${captureId}/file`;
}

/**
 * La miniatura. Es lo que debe usar cualquier cuadricula: una captura de
 * pantalla pesa varios MB, y pintar veinte recuadros con el archivo completo
 * son decenas de MB de datos en el celular del agente.
 */
export function captureThumbnailUrl(captureId: number): string {
  return `${API_URL}/evidence-captures/${captureId}/thumbnail`;
}

/**
 * Tipo real del archivo. La app de escritorio paso de PNG a JPEG, asi que dar
 * el formato por sentado ya no vale: un archivo llamado .png que por dentro es
 * JPEG lo rechazan algunos destinos al compartirlo.
 */
export function captureMimeType(capture: PcCapture): string {
  const declarado = String(capture.mimeType || "").toLowerCase();
  if (declarado.startsWith("image/") || declarado.startsWith("video/")) {
    return declarado;
  }

  return capture.captureType === "VIDEO" ? "video/mp4" : "image/jpeg";
}

export function captureExtension(capture: PcCapture): string {
  const mime = captureMimeType(capture);

  if (mime === "video/mp4") return "mp4";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";

  return mime.startsWith("video/") ? "mp4" : "jpg";
}

export function captureFileName(capture: PcCapture): string {
  const stamp = String(capture.capturedAt ?? "")
    .replace(/[^0-9]/g, "")
    .slice(0, 14);
  const station = (capture.stationCode || "PC").replace(/[^A-Za-z0-9_-]/g, "");
  return `innova_${station}_${stamp || capture.id}.${captureExtension(capture)}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await controlledFetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
    });

    const text = await response.text();
    const payload = text ? JSON.parse(text) : null;

    if (!response.ok) {
      const message =
        payload?.error || payload?.message || `Error HTTP ${response.status}`;
      throw new Error(message);
    }

    return payload as T;
  } catch (error: any) {
    if (error?.name === "AbortError") {
      throw new Error("El servidor tardó demasiado en responder.");
    }
    if (/network request failed|failed to fetch/i.test(String(error?.message))) {
      throw new Error(
        "No se pudo conectar con el servidor. Revisa la conexión e intenta de nuevo.",
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** Los PCs de monitoreo que han subido evidencia alguna vez. */
export async function listCaptureStations(): Promise<string[]> {
  const stations = await request<string[]>("/evidence-captures/stations");
  return Array.isArray(stations) ? stations : [];
}

export async function listRecentCaptures(options?: {
  station?: string | null;
  minutes?: number;
}): Promise<PcCapture[]> {
  const params = new URLSearchParams();
  params.set("minutes", String(options?.minutes ?? 60));
  if (options?.station) {
    params.set("station", options.station);
  }

  const captures = await request<PcCapture[]>(
    `/evidence-captures/recent?${params.toString()}`,
  );
  return Array.isArray(captures) ? captures : [];
}

/**
 * Vincula capturas ya subidas a un reporte. Solo viajan los IDs: el archivo
 * nunca se vuelve a subir desde el celular, asi que conserva la calidad
 * original y el envio es instantaneo.
 */
export async function linkCapturesToReport(
  reportId: number | string,
  captureIds: number[],
  userId?: number | string | null,
): Promise<{ linkedCount: number }> {
  if (!captureIds.length) {
    return { linkedCount: 0 };
  }

  return request<{ linkedCount: number }>(
    `/pending-reports/${reportId}/link-captures`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Userid: String(userId ?? 0),
      },
      body: JSON.stringify({ captureIds }),
    },
  );
}

/** "2026-09-16 14:32:05" -> "14:32" */
export function captureTime(capturedAt?: string): string {
  if (!capturedAt) return "--:--";
  const match = String(capturedAt).match(/(\d{2}):(\d{2})/);
  return match ? `${match[1]}:${match[2]}` : String(capturedAt);
}

/** "2026-09-16 14:32:05" -> "2026-09-16" */
export function captureDay(capturedAt?: string): string {
  if (!capturedAt) return "sin fecha";
  const match = String(capturedAt).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : String(capturedAt).slice(0, 10);
}

export function captureDayLabel(day: string): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const local = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate(),
    ).padStart(2, "0")}`;

  if (day === local(today) || day === iso(today)) return "Hoy";
  if (day === local(yesterday) || day === iso(yesterday)) return "Ayer";
  return day;
}
