import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "INNOVA_INTENCION_TURNO";

/** Media hora: mas viejo que eso ya no es "se acaba de cerrar la app". */
const MAX_MINUTES = 30;

export type PunchIntent = {
  /**
   * pre-clock-in: la camara se abrio ANTES de registrar el turno (el turno NO
   * quedo guardado). clock-in / clock-out: el turno ya esta registrado y lo que
   * falta es la selfie.
   */
  kind: "pre-clock-in" | "clock-in" | "clock-out";
  employeeName: string;
  sessionId?: number;
  savedAt: string;
};

/**
 * Lo que la app estaba haciendo cuando abrio la camara.
 *
 * Android puede matar la app mientras la camara esta al frente (pasa en
 * celulares de poca memoria: el agente toma la foto y "se cierra la app").
 * No es un error de JavaScript, por eso no aparece en Diagnostico: el proceso
 * simplemente desaparece.
 *
 * Como no se puede impedir del todo, se deja anotado que ibamos a hacer. Al
 * volver a abrir, la pantalla de asistencia lee esto y dice exactamente que
 * paso: si el turno quedo registrado y falta la foto, o si no quedo nada.
 */
export async function savePunchIntent(intent: Omit<PunchIntent, "savedAt">) {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...intent, savedAt: new Date().toISOString() }),
    );
  } catch {
    // Si no se puede guardar, el flujo normal sigue igual.
  }
}

export async function clearPunchIntent() {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nada que hacer.
  }
}

/** Devuelve la intencion pendiente (y solo si es reciente). */
export async function readPunchIntent(): Promise<PunchIntent | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as PunchIntent;
    if (!parsed?.kind || !parsed?.savedAt) return null;

    const minutos = (Date.now() - new Date(parsed.savedAt).getTime()) / 60000;
    if (minutos > MAX_MINUTES) {
      await clearPunchIntent();
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
