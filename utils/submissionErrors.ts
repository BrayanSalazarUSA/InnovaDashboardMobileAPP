type Failure = { message?: string; status?: number; code?: string; stage?: string; fileName?: string };
type Context = { isEditMode?: boolean; reportId?: string | number; submissionId?: string | null; kind?: "report" | "support" };

export function submissionFailureFeedback(error: Failure, context: Context = {}) {
  const raw = error?.message || "";
  const entity = context.kind === "support" ? "caso de soporte" : "reporte";
  const retained = error?.stage === "draft"
    ? "La información sigue en este formulario. No cierres la app hasta poder guardarla."
    : context.isEditMode || context.kind === "support" || error?.stage === "rules"
    ? "Conservamos lo pendiente en este formulario."
    : "El borrador y sus evidencias siguen guardados en este celular.";
  const file = error?.fileName ? `El archivo «${error.fileName}» no se pudo subir. ` : "";
  const operation = error?.stage === "draft" ? "guardar el borrador"
    : error?.stage === "rules" ? "comprobar los requisitos de evidencias"
    : error?.stage === "prepare" ? "preparar las evidencias"
    : error?.stage === "upload" ? "subir las evidencias"
    : error?.stage === "link" ? "adjuntar las capturas del PC"
    : context.isEditMode ? `actualizar el ${entity}` : `enviar el ${entity}`;
  const base = { actionLabel: `Volver al ${entity}`, icon: "alert-circle-outline" as const };
  if (error?.stage === "draft") {
    const reason = /disk full|no space|sin espacio|espacio insuficiente/i.test(raw)
      ? "No hay espacio suficiente en el celular para guardar el borrador. Libera espacio y vuelve a guardar."
      : "No se pudo guardar una copia local del borrador o sus evidencias. Revisa que los archivos sigan disponibles e intenta de nuevo.";
    return { ...base, title: "No se pudo guardar el borrador", message: `${reason} ${retained}` };
  }
  if (error?.status === 413 || /maximum upload size|MaxUploadSizeExceeded/i.test(raw)) {
    return { ...base, title: "Las evidencias superan el tamaño permitido", message: `${file}El envío supera el tamaño que admite el servidor. ${retained} Reduce el tamaño de los archivos o selecciona una versión más liviana.` };
  }
  if (error?.status === 401 || (error?.code === "REPORT_SESSION_EXPIRED" && error?.status !== 403)) {
    return { ...base, title: "Vuelve a ingresar", message: `La sesión terminó. ${retained} Ingresa de nuevo para continuar.`, actionLabel: "Volver a ingresar", reauthenticate: true };
  }
  if (/network request failed|failed to fetch|networkerror|no se pudo conectar|sin conexión/i.test(raw)) {
    return { ...base, title: "Se interrumpió la conexión", message: `${file}No se pudo ${operation} por un problema de conexión. ${retained} Revisa el WiFi o los datos móviles y vuelve a intentar.` };
  }
  if (/timeout|timed out|aborted|tardó demasiado/i.test(raw)) {
    return { ...base, title: "El envío tardó demasiado", message: `${file}No recibimos la confirmación a tiempo al ${operation}. ${retained} Revisa la conexión antes de reintentar.` };
  }
  if (error?.status === 403) {
    return { ...base, title: "El servidor no permitió esta acción", message: `No se pudo ${operation} con los permisos de esta sesión. ${retained} Copia la información para soporte; no necesitas quitar fotos ni videos.` };
  }
  if (/hibernate|could not execute|SQL\s*\[|DataException|restricción de datos|Data too long/i.test(raw)) {
    return { ...base, title: "El servidor rechazó un dato del reporte", message: `${retained} Copia la información para soporte para identificar qué campo necesita corregirse. No elimines las evidencias.` };
  }
  if (/captura.*(archivada|no disponible|no existe|ya no)|capturas.*ya no/i.test(raw)) {
    return { ...base, title: "Revisa las capturas del PC", message: `${raw} ${retained}`, actionLabel: "Revisar capturas" };
  }
  const technical = /<!doctype|<html|stacktrace|Exception:|Error HTTP|HTTP\s*5\d\d|FileSystem|java\.|org\.|Internal Server Error|Bad Gateway|Service Unavailable/i.test(raw);
  const reason = raw && !technical ? raw : `El servidor no pudo ${operation}. Copia la información para soporte si vuelve a ocurrir.`;
  return { ...base, title: error?.fileName ? "Una evidencia no se pudo subir" : error?.stage === "draft" ? "No se pudo guardar el borrador" : error?.stage === "rules" ? "No se pudieron comprobar los requisitos" : "No se pudo completar el envío", message: `${file}${reason} ${retained}` };
}

export function submissionSupportDetails(entry: { id: string; timestamp: string; appVersion: string }, error: Failure, context: Context = {}) {
  return [
    `Innova ${entry.appVersion}`,
    `Referencia: ${entry.id}`,
    `Fecha: ${entry.timestamp}`,
    `Operación: ${error.stage || "envío"}`,
    `Reporte: ${context.reportId || "sin confirmación"}`,
    `Envío: ${context.submissionId || "sin identificador"}`,
    error.fileName ? `Archivo: ${error.fileName}` : "",
    error.status ? `Respuesta del servidor: ${error.status}` : "",
    `Detalle: ${(error.message || "Sin detalle adicional").slice(0, 2500)}`,
  ].filter(Boolean).join("\n");
}
