import type { ImagePickerAsset } from "expo-image-picker";
import * as Crypto from "expo-crypto";

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  heic: "image/heic", heif: "image/heif", gif: "image/gif",
  mp4: "video/mp4", mov: "video/quicktime", m4v: "video/x-m4v",
  webm: "video/webm", avi: "video/x-msvideo", "3gp": "video/3gpp",
};

export function galleryEvidence(asset: ImagePickerAsset, index: number) {
  const extension = (asset.fileName || asset.uri).split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  const declared = asset.mimeType?.toLowerCase();
  const type = declared && /^(image|video)\//.test(declared)
    ? declared
    : (extension && MIME_BY_EXTENSION[extension]) || (asset.type === "video" ? "video/mp4" : "image/jpeg");
  const fallbackExtension = Object.keys(MIME_BY_EXTENSION).find((key) => MIME_BY_EXTENSION[key] === type)
    || (type.startsWith("video/") ? "mp4" : "jpg");
  return {
    evidenceId: Crypto.randomUUID(),
    uri: asset.uri,
    type,
    name: asset.fileName || `evidence_${Date.now()}_${index}.${fallbackExtension}`,
    file: asset.file,
    isRemote: false,
  };
}
