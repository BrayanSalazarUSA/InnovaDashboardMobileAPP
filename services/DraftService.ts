import type { LocalDraftReport } from "@/types/LocalDraftReport";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { hydrateDraftEvidence, persistDraftEvidence, removeDraftEvidence } from "./draftEvidence";

const STORAGE_KEY = "LOCAL_PENDING_REPORTS";
function evidenceKey(uri: string) {
  let hash = 2166136261;
  for (const character of uri) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return (hash >>> 0).toString(16);
}
let writes: Promise<unknown> = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = writes.catch(() => {}).then(operation);
  writes = result;
  return result;
}
async function read(): Promise<LocalDraftReport[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("No se pudieron leer los borradores. No se sobrescribieron los datos.");
  return parsed;
}

export const DraftService = {
  async flushPendingWrites() { await writes; },
  async getAll(): Promise<LocalDraftReport[]> {
    await writes.catch(() => {});
    const drafts = await read();
    return Promise.all(drafts.map(async draft => ({ ...draft, images: await Promise.all((draft.images || []).map(hydrateDraftEvidence)) })));
  },
  // Los borradores operativos se comparten dentro de este dispositivo.
  async getAllForUser(_userId: number | string, _includeUnassigned = false) { return this.getAll(); },
  async getById(localId: string) { return (await this.getAll()).find(draft => draft.localId === localId) || null; },
  async getByIdForUser(localId: string, _userId: number | string, _includeUnassigned = false) { return this.getById(localId); },
  async save(draft: LocalDraftReport) {
    return serialize(async () => {
      const all = await read();
      const index = all.findIndex(existing => existing.localId === draft.localId);
      const previous = index >= 0 ? all[index] : undefined;
      const images = await Promise.all(draft.images.map(image => persistDraftEvidence(image, `${draft.localId}-${image.evidenceId || evidenceKey(image.uri)}`)));
      const updated = {
        ...draft,
        createdAt: previous?.createdAt || draft.createdAt,
        ownerUserId: previous?.ownerUserId ?? draft.ownerUserId,
        ownerUserName: previous?.ownerUserName || draft.ownerUserName,
        submittedReportId: previous?.submittedReportId ?? draft.submittedReportId,
        updatedAt: new Date().toISOString(),
        images,
      };
      if (index >= 0) all[index] = updated;
      else all.push(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      return updated;
    });
  },
  async markSubmitted(localId: string, reportId: number | string) {
    await serialize(async () => {
      const all = await read();
      const draft = all.find(item => item.localId === localId);
      if (!draft) throw new Error("No se encontró el borrador del envío.");
      draft.submittedReportId = reportId;
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    });
  },
  async delete(localId: string) {
    await serialize(async () => {
      const all = await read();
      const draft = all.find(item => item.localId === localId);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all.filter(item => item.localId !== localId)));
      if (draft) await Promise.all(draft.images.map(image => removeDraftEvidence(image).catch(() => {})));
    });
  },
  async clearAll() {
    for (const draft of await this.getAll()) await this.delete(draft.localId);
  },
};
