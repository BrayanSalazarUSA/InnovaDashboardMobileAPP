import { controlledHeaders } from "@/utils/controlledTransport";
// expo-file-system/legacy: en SDK 54 el import principal expone la API nueva
// (File / Paths) y downloadAsync vive en la ruta legacy.
import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library";
import * as Sharing from "expo-sharing";

import {
  PcCapture,
  captureFileName,
  captureFileUrl,
  captureMimeType,
} from "./evidenceCaptures";

/**
 * Descarga una evidencia del backend a un archivo temporal del telefono y
 * devuelve su URI local.
 */
async function downloadToCache(capture: PcCapture): Promise<string> {
  const target = `${FileSystem.cacheDirectory}${captureFileName(capture)}`;
  const result = await FileSystem.downloadAsync(captureFileUrl(capture.id), target, { headers: controlledHeaders(captureFileUrl(capture.id)) });

  if (result.status !== 200) {
    throw new Error(`No se pudo descargar la evidencia (HTTP ${result.status}).`);
  }

  return result.uri;
}

/**
 * Guarda las evidencias en la galeria del celular, para poder adjuntarlas en
 * WhatsApp seleccionandolas todas de una vez.
 */
export async function saveCapturesToGallery(
  captures: PcCapture[],
): Promise<{ saved: number; failed: number }> {
  // Android 14 puede conceder acceso parcial ("Seleccionar fotos"): sirve
  // igual para guardar, asi que no se trata como denegado.
  const permission = await MediaLibrary.requestPermissionsAsync(true);
  const puedeGuardar =
    permission.granted || permission.accessPrivileges === "limited";

  if (!puedeGuardar) {
    throw new Error(
      "Se necesita permiso para guardar en la galería. Actívalo en los ajustes del teléfono.",
    );
  }

  let saved = 0;
  let failed = 0;

  for (const capture of captures) {
    try {
      const uri = await downloadToCache(capture);
      await MediaLibrary.saveToLibraryAsync(uri);
      saved += 1;
    } catch (error) {
      console.error("No se pudo guardar la evidencia", capture.id, error);
      failed += 1;
    }
  }

  return { saved, failed };
}

/**
 * Abre el menu de compartir de Android con la evidencia ya descargada.
 * Solo admite un archivo a la vez: es una limitacion del sistema, no nuestra.
 */
export async function shareCapture(capture: PcCapture): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Este teléfono no permite compartir archivos desde la app.");
  }

  const uri = await downloadToCache(capture);

  const mime = captureMimeType(capture);

  await Sharing.shareAsync(uri, {
    mimeType: mime,
    dialogTitle: "Enviar evidencia",
    UTI: mime.startsWith("video/")
      ? "public.movie"
      : mime === "image/png"
        ? "public.png"
        : "public.jpeg",
  });
}
