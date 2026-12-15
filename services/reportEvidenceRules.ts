import type { AuthSession } from "@/types/auth";
import type { ReportEvidenceRule } from "@/types/reportEvidenceRule";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";
import { fetchWithRetry } from "@/utils/fetchWithRetry";
import { MobileAuthError } from "./mobileAuth";

export function reportAuthorization(session: AuthSession | null | undefined) {
  if (!session?.reportToken || !session.reportTokenExpiresAt
      || !Number.isFinite(new Date(session.reportTokenExpiresAt).getTime())
      || !Number.isFinite(new Date(session.expiresAt).getTime())
      || new Date(session.reportTokenExpiresAt).getTime() <= Date.now()
      || new Date(session.expiresAt).getTime() <= Date.now()) {
    throw new MobileAuthError("Tu sesión terminó. Vuelve a ingresar para enviar el reporte; tu borrador permanece en este celular.", "REPORT_SESSION_EXPIRED", 401);
  }
  return `Bearer ${session.reportToken}`;
}

export function parseEvidenceRule(value: unknown): ReportEvidenceRule {
  const rule = value as ReportEvidenceRule | null;
  if (!rule || !Number.isInteger(rule.minPhotos) || !Number.isInteger(rule.minVideos)
      || !Number.isInteger(rule.minTotal) || rule.minPhotos < 0 || rule.minPhotos > 100
      || rule.minVideos < 0 || rule.minVideos > 100 || rule.minTotal < rule.minPhotos + rule.minVideos
      || rule.minTotal > 200) {
    throw new Error("No se pudieron leer los requisitos de evidencias. Intenta nuevamente.");
  }
  return rule;
}

export const ReportEvidenceRulesService = {
  async getEffective(session: AuthSession | null | undefined): Promise<ReportEvidenceRule> {
    const authorization = reportAuthorization(session);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetchWithRetry(`${resolveApiBaseUrl().replace(/\/$/, "")}/report-evidence-rules/effective`, {
        headers: { Accept: "application/json", Authorization: authorization },
        signal: controller.signal,
      });
      if (response.status === 401) {
        throw new MobileAuthError("Tu sesión ya no es válida. Vuelve a ingresar; tu borrador permanece guardado en este celular.", "REPORT_SESSION_EXPIRED", 401);
      }
      if (response.status === 403) {
        throw Object.assign(new Error("El servidor no permitió consultar los requisitos con los permisos de esta sesión."), { status: 403, stage: "rules" });
      }
      if (!response.ok) throw new Error("No se pudieron consultar los requisitos de evidencias. Intenta nuevamente.");
      return parseEvidenceRule(await response.json());
    } catch (error) {
      if (error instanceof MobileAuthError) throw error;
      if (error instanceof Error && /network|fetch|abort/i.test(error.message)) {
        throw new Error("No se pudieron consultar los requisitos. Revisa tu conexión e intenta nuevamente. Puedes continuar el borrador.");
      }
      throw error;
    } finally { clearTimeout(timer); }
  },
};
