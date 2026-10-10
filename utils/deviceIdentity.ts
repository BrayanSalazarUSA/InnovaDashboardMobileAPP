import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const STABLE_DEVICE_KEY = "innova_official_device_identity_v1";

const DEVICE_ID_KEY = "innova_device_id";
const DEVICE_NAME_KEY = "innova_device_name";

async function readDeviceValue(key: string) {
  return Platform.OS === "web"
    ? AsyncStorage.getItem(key)
    : SecureStore.getItemAsync(key);
}

async function writeDeviceValue(key: string, value: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, value);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

function normalizeDeviceName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export async function getStoredDeviceIdAsync() {
  return readDeviceValue(DEVICE_ID_KEY);
}

export async function getOrCreateDeviceIdAsync() {
  const official = await readDeviceValue(STABLE_DEVICE_KEY);
  if (official) return JSON.parse(official).deviceId as string;
  const stored = await getStoredDeviceIdAsync();
  if (stored && stored.trim()) {
    return stored.trim();
  }

  const deviceId = Crypto.randomUUID();
  await writeDeviceValue(DEVICE_ID_KEY, deviceId);
  return deviceId;
}

export async function getStoredDeviceNameAsync() {
  const official = await readDeviceValue(STABLE_DEVICE_KEY);
  if (official) return JSON.parse(official).deviceName as string;
  const value = await readDeviceValue(DEVICE_NAME_KEY);
  const normalized = value ? normalizeDeviceName(value) : null;
  return normalized && normalized.length > 0 ? normalized : null;
}

export async function storeDeviceNameAsync(deviceName: string) {
  const normalized = normalizeDeviceName(deviceName);
  if (!normalized) {
    throw new Error("Device name is required");
  }

  const deviceId = await getOrCreateDeviceIdAsync();
  await writeDeviceValue(DEVICE_NAME_KEY, normalized);

  return {
    deviceId,
    deviceName: normalized,
  };
}

export async function getDeviceIdentityAsync() {
  const deviceId = await getOrCreateDeviceIdAsync();
  const deviceName = await getStoredDeviceNameAsync();

  return {
    deviceId,
    deviceName,
  };
}
