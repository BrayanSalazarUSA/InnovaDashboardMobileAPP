import AsyncStorage from "@react-native-async-storage/async-storage";

import { AttendanceApi } from "./attendance";

const STORAGE_KEY = "INNOVA_SELFIES_PENDIENTES";

export type PendingSelfie = {
  sessionId: number;
  uri: string;
  employeeName: string;
  kind: "clock-in" | "clock-out";
  savedAt: string;
};

/**
 * Selfies de turno que no se pudieron subir.
 *
 * El turno se registra siempre, pase lo que pase con la foto. Pero la foto no
 * se tira: queda aqui guardada y se reintenta sola cuando la app vuelve a
 * abrirse con señal. Asi la empresa termina teniendo su respaldo sin que el
 * agente tenga que acordarse de nada.
 */
async function readAll(): Promise<PendingSelfie[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeAll(items: PendingSelfie[]) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    // Si no se puede guardar, no hay nada mas que hacer: el turno ya esta.
  }
}

export async function rememberPendingSelfie(item: Omit<PendingSelfie, "savedAt">) {
  const actuales = await readAll();
  const sinDuplicado = actuales.filter(
    (p) => !(p.sessionId === item.sessionId && p.kind === item.kind),
  );

  await writeAll([{ ...item, savedAt: new Date().toISOString() }, ...sinDuplicado]);
}

export async function countPendingSelfies() {
  return (await readAll()).length;
}

/**
 * Reintenta las que quedaron pendientes. Devuelve cuantas se subieron.
 * Se puede llamar sin miedo: lo que falla se queda para la proxima.
 */
export async function flushPendingSelfies(): Promise<number> {
  const pendientes = await readAll();
  if (pendientes.length === 0) return 0;

  const quedan: PendingSelfie[] = [];
  let subidas = 0;

  for (const item of pendientes) {
    try {
      if (item.kind === "clock-out") {
        await AttendanceApi.uploadClockOutSelfie(item.sessionId, item.uri);
      } else {
        await AttendanceApi.uploadClockInSelfie(item.sessionId, item.uri);
      }
      subidas += 1;
    } catch {
      // El archivo temporal del celular puede haberse borrado; en ese caso no
      // tiene sentido seguir reintentando para siempre.
      const dias =
        (Date.now() - new Date(item.savedAt).getTime()) / (1000 * 60 * 60 * 24);
      if (dias < 3) quedan.push(item);
    }
  }

  await writeAll(quedan);
  return subidas;
}
