import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";
import { controlledFetch, setInstallationCredentials } from "@/utils/controlledTransport";

const KEY = "innova_installation_credentials_v1";
export const STABLE_DEVICE_KEY = "innova_official_device_identity_v1";
export type DeviceAccessStatus = {
  installationId: string;
  requestedName: string;
  status: "PENDING" | "APPROVED" | "REVOKED" | "REJECTED";
  equipmentId?: string;
  equipmentName?: string;
  stableDeviceId?: string;
};
let initialization: Promise<{ id: string; secret: string }> | null = null;
async function read(key: string) {
  return Platform.OS === "web" ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key);
}
async function write(key: string, value: string) {
  if (Platform.OS === "web") return AsyncStorage.setItem(key, value);
  return SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}
export function initializeInstallation() {
  if (!initialization) initialization = (async () => {
    const saved = await read(KEY);
    let credentials: { id: string; secret: string };
    if (saved) {
      credentials = JSON.parse(saved);
      if (!/^[a-f0-9-]{36}$/i.test(credentials.id) || !/^[a-f0-9]{64}$/i.test(credentials.secret)) {
        throw new Error("No se pudo leer la identidad de la app. Contacta al administrador.");
      }
    } else {
      const bytes = await Crypto.getRandomBytesAsync(32);
      credentials = { id: Crypto.randomUUID(), secret: Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("") };
      // Persist before sending: a lost response must not create another installation.
      await write(KEY, JSON.stringify(credentials));
    }
    setInstallationCredentials(credentials.id, credentials.secret);
    return credentials;
  })().catch(error => { initialization = null; throw error; });
  return initialization;
}
async function request(path: string, init?: RequestInit): Promise<DeviceAccessStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await controlledFetch(`${resolveApiBaseUrl()}/mobile-access/${path}`, { ...init, signal: controller.signal });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.message || "No pudimos conectar con el servidor. Intenta nuevamente.") as Error & { status?: number };
      error.status = response.status; throw error;
    }
    if (!data || !["PENDING", "APPROVED", "REVOKED", "REJECTED"].includes(data.status)) throw new Error("Respuesta de autorización inválida.");
    if (data.status === "APPROVED") {
      if (!data.stableDeviceId || !data.equipmentName) throw new Error("La configuración del equipo está incompleta.");
      await write(STABLE_DEVICE_KEY, JSON.stringify({ deviceId: data.stableDeviceId, deviceName: data.equipmentName }));
    }
    return data;
  } finally { clearTimeout(timer); }
}
export async function requestDeviceApproval(name: string) {
  const { id, secret } = await initializeInstallation();
  return request("installations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ installationId: id, secret, name: name.trim(), platform: Platform.OS }) });
}
export async function getDeviceAccessStatus() {
  await initializeInstallation();
  return request("status");
}
