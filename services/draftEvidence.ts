import { controlledFetch } from "@/utils/controlledTransport";
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import type { ReportImage } from "@/app/(drawer)/new";

const hydratedUrls = new Map<string, string>();
let database: Promise<IDBDatabase> | undefined;
function db() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("innova-draft-evidence", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}
async function blobOperation(key: string, action: "read" | "write" | "delete", blob?: Blob): Promise<Blob | undefined> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("files", action === "read" ? "readonly" : "readwrite");
    const store = tx.objectStore("files");
    const request = action === "write" ? store.put(blob, key) : action === "delete" ? store.delete(key) : store.get(key);
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("No se pudo guardar la evidencia."));
  });
}

export async function persistDraftEvidence(image: ReportImage, key: string): Promise<ReportImage> {
  if (image.isRemote) return image;
  const storageKey = image.storageKey || key;
  if (Platform.OS === "web") {
    let blob = await blobOperation(storageKey, "read");
    if (!blob) {
      if (image.file instanceof Blob) blob = image.file;
      else {
        const response = await controlledFetch(image.uri);
        if (!response.ok) throw new Error("No se pudo leer la evidencia. Vuelve a adjuntarla.");
        blob = await response.blob();
      }
      await blobOperation(storageKey, "write", blob);
    }
    return { ...image, file: undefined, uri: "", storageKey };
  }
  if (!FileSystem.documentDirectory) throw new Error("No hay almacenamiento disponible para evidencias.");
  const folder = `${FileSystem.documentDirectory}draft-evidence/`;
  await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
  const destination = `${folder}${storageKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  if (!(await FileSystem.getInfoAsync(destination)).exists) {
    await FileSystem.copyAsync({ from: image.uri, to: destination });
  }
  return { ...image, uri: destination, file: undefined, storageKey };
}

export async function hydrateDraftEvidence(image: ReportImage): Promise<ReportImage> {
  if (image.isRemote) return image;
  if (Platform.OS !== "web") return { ...image, missing: !(await FileSystem.getInfoAsync(image.uri)).exists };
  if (!image.storageKey) return { ...image, missing: true };
  const blob = await blobOperation(image.storageKey, "read");
  if (!blob) return { ...image, missing: true };
  let uri = hydratedUrls.get(image.storageKey);
  if (!uri) {
    uri = URL.createObjectURL(blob);
    hydratedUrls.set(image.storageKey, uri);
  }
  return { ...image, uri, file: blob };
}

export async function removeDraftEvidence(image: ReportImage) {
  if (!image.storageKey || image.isRemote) return;
  if (Platform.OS === "web") {
    await blobOperation(image.storageKey, "delete");
    const uri = hydratedUrls.get(image.storageKey);
    if (uri) URL.revokeObjectURL(uri);
    hydratedUrls.delete(image.storageKey);
  } else if (image.uri.startsWith(`${FileSystem.documentDirectory}draft-evidence/`)) {
    await FileSystem.deleteAsync(image.uri, { idempotent: true });
  }
}
