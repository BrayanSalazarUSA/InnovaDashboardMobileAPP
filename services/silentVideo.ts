import { NativeModules, Platform } from "react-native";

type UploadFile = { uri: string; type?: string; name?: string; file?: unknown };

export async function prepareSilentVideo(file: UploadFile, temporaryFiles: string[]): Promise<UploadFile> {
  if (Platform.OS !== "android" || !file.type?.startsWith("video/")) return file;
  const module = NativeModules.SilentVideo;
  if (!module) throw new Error("Actualiza la app para enviar videos del celular sin audio.");
  let result;
  try {
    result = await module.prepare(file.uri);
  } catch (error) {
    const label = file.name?.trim() || "el video seleccionado";
    const detail = error instanceof Error ? error.message : "No se pudo quitar el audio.";
    throw new Error(`${detail} Archivo: ${label}`);
  }
  if (!result?.uri) throw new Error("No se pudo preparar el video sin audio. Intenta nuevamente.");
  if (!result.temporary) return file;
  temporaryFiles.push(result.uri);
  const extension = result.type === "video/webm" ? "webm" : "mp4";
  return { uri: result.uri, type: result.type, name: `${(file.name || "video").replace(/\.[^.]+$/, "")}.${extension}` };
}

export async function cleanupSilentVideos(temporaryFiles: string[]) {
  await Promise.allSettled(temporaryFiles.map((uri) => NativeModules.SilentVideo.removeTemporary(uri)));
}
