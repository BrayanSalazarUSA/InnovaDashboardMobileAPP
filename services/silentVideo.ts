import { NativeModules, Platform } from "react-native";
import { recordDiagnostic } from "@/utils/diagnostics";

type UploadFile = { uri: string; type?: string; name?: string; file?: unknown };

export async function prepareSilentVideo(file: UploadFile, temporaryFiles: string[]): Promise<UploadFile> {
  if (Platform.OS !== "android" || !file.type?.startsWith("video/")) return file;
  try {
    const module = NativeModules.SilentVideo;
    if (typeof module?.prepare !== "function") {
      throw new Error("El procesador de video sin audio no está disponible.");
    }
    const result = await module.prepare(file.uri);
    if (typeof result?.uri !== "string" || !result.uri.trim()) {
      throw new Error("El procesador no devolvió un video válido.");
    }
    if (!result.temporary || result.uri === file.uri) return file;
    temporaryFiles.push(result.uri);
    if (result.type !== "video/mp4" && result.type !== "video/webm") {
      throw new Error("El procesador devolvió un formato de video inválido.");
    }
    const extension = result.type === "video/webm" ? "webm" : "mp4";
    return { uri: result.uri, type: result.type, name: `${(file.name || "video").replace(/\.[^.]+$/, "")}.${extension}` };
  } catch (error) {
    // Audio removal is optional: never discard the gallery evidence on failure.
    recordDiagnostic({
      level: "warning",
      source: "silent-video",
      message: "No se pudo quitar el audio; se enviará el video original.",
      error,
      extra: { name: file.name, type: file.type },
    });
    return file;
  }
}

export async function cleanupSilentVideos(temporaryFiles: string[]) {
  if (typeof NativeModules.SilentVideo?.removeTemporary !== "function") return;
  await Promise.allSettled(
    [...new Set(temporaryFiles)].map((uri) =>
      Promise.resolve().then(() => NativeModules.SilentVideo.removeTemporary(uri)),
    ),
  );
}
