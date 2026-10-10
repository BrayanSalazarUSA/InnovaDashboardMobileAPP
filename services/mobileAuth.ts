import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import type {
  AppRoleName,
  AuthSession,
  AuthenticatedUser,
  LoginUser,
} from "@/types/auth";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";
import { fetchWithRetry } from "@/utils/fetchWithRetry";

import { shiftSessionTimes } from "@/utils/shiftSession";

const API_URL = resolveApiBaseUrl().replace(/\/$/, "");
const SESSION_STORAGE_KEY = "innova_authenticated_user_v1";
const LOGIN_USERS_CACHE_KEY = "innova_login_users_v1";
const ALLOWED_ROLES = new Set<AppRoleName>(["Monitor", "Supervisor"]);

function normalizeRoleName(value?: string): AppRoleName | null {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "monitor" || normalized === "agente" || normalized === "agent") {
    return "Monitor";
  }
  if (normalized === "supervisor") {
    return "Supervisor";
  }
  return null;
}

function normalizeUser(value: any): AuthenticatedUser | null {
  const id = Number(value?.id);
  const name = String(value?.name || "").trim();
  const roleName = normalizeRoleName(value?.rol?.rolName || value?.roleName);

  if (!Number.isFinite(id) || !name || !roleName || !ALLOWED_ROLES.has(roleName)) {
    return null;
  }

  return {
    id,
    name,
    email: value?.email ? String(value.email) : undefined,
    image: value?.image ? String(value.image) : undefined,
    employeeCode: value?.employeeCode
      ? String(value.employeeCode)
      : undefined,
    rol: value?.rol,
    roleName,
    passwordConfigured: value?.passwordConfigured === true,
  };
}

export class MobileAuthError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = "MobileAuthError";
    this.code = code;
    this.status = status;
  }
}

async function readSessionValue() {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(SESSION_STORAGE_KEY);
  }
  return SecureStore.getItemAsync(SESSION_STORAGE_KEY);
}

async function writeSessionValue(value: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(SESSION_STORAGE_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(SESSION_STORAGE_KEY, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

async function deleteSessionValue() {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
}

async function parseResponse(response: Response) {
  const raw = await response.text();
  let payload: any = raw;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = raw;
  }

  if (!response.ok) {
    const serverMessage =
      typeof payload === "string"
        ? payload
        : payload?.message || payload?.error || payload?.details;

    throw new MobileAuthError(
      serverMessage || "No se pudo conectar con el servicio de acceso.",
      typeof payload === "object" ? payload?.code : undefined,
      response.status,
    );
  }

  return payload;
}

function sortUsers(users: LoginUser[]) {
  return [...users].sort((left, right) =>
    left.name.localeCompare(right.name, "es", { sensitivity: "base" }),
  );
}

function createSession(authenticated: AuthenticatedUser, payload: any): AuthSession {
  const authenticatedAt = new Date();
  const tokenExpiresAt = new Date(payload?.reportTokenExpiresAt).getTime();
  if (typeof payload?.reportToken !== "string" || !payload.reportToken
      || !Number.isFinite(tokenExpiresAt) || tokenExpiresAt <= authenticatedAt.getTime()) {
    throw new MobileAuthError("El servidor no entregó una sesión válida. Intenta ingresar nuevamente.", "REPORT_TOKEN_REQUIRED");
  }
  const times = shiftSessionTimes(authenticatedAt);
  return {
    version: 1,
    user: authenticated,
    authenticatedAt: authenticatedAt.toISOString(),
    ...times,
    reportToken: payload.reportToken,
    reportTokenExpiresAt: payload.reportTokenExpiresAt,
    expiresAt: new Date(Math.min(new Date(times.expiresAt).getTime(), tokenExpiresAt)).toISOString(),
  };
}

export const MobileAuthService = {
  async listUsers(): Promise<LoginUser[]> {
    try {
      const response = await fetchWithRetry(`${API_URL}/mobile-auth/users`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      const payload = await parseResponse(response);
      const users = (Array.isArray(payload) ? payload : [])
        .filter((item) => item?.deleted !== true)
        .map(normalizeUser)
        .filter(Boolean) as AuthenticatedUser[];

      const sorted = sortUsers(users);
      await AsyncStorage.setItem(LOGIN_USERS_CACHE_KEY, JSON.stringify(sorted));
      return sorted;
    } catch (error) {
      const cached = await AsyncStorage.getItem(LOGIN_USERS_CACHE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return sortUsers(
              parsed.map(normalizeUser).filter(Boolean) as AuthenticatedUser[],
            );
          }
        } catch {
          // Continue with the original network error.
        }
      }
      throw error;
    }
  },

  async authenticate(
    selectedUser: LoginUser,
    password: string,
  ): Promise<AuthSession> {
    if (!password) {
      throw new MobileAuthError("Ingresa tu contraseña.", "PASSWORD_REQUIRED");
    }

    const response = await fetchWithRetry(`${API_URL}/mobile-auth/login`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId: selectedUser.id,
        password,
      }),
    });

    const payload = await parseResponse(response);
    const authenticated = normalizeUser(payload);
    if (!authenticated || authenticated.id !== Number(selectedUser.id)) {
      throw new Error("La identidad devuelta por el servidor no es válida.");
    }

    return createSession(authenticated, payload);
  },

  async setupPassword(
    selectedUser: LoginUser,
    password: string,
    passwordConfirmation: string,
  ): Promise<AuthSession> {
    const response = await fetchWithRetry(
      `${API_URL}/mobile-auth/setup-password`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: selectedUser.id,
          password,
          passwordConfirmation,
        }),
      },
    );

    const payload = await parseResponse(response);
    const authenticated = normalizeUser(payload);
    if (!authenticated || authenticated.id !== Number(selectedUser.id)) {
      throw new MobileAuthError(
        "La identidad devuelta por el servidor no es válida.",
        "INVALID_SERVER_IDENTITY",
      );
    }

    return createSession(authenticated, payload);
  },

  async changePassword(userId: number, currentPassword: string, password: string, passwordConfirmation: string) {
    const response = await fetchWithRetry(`${API_URL}/mobile-auth/change-password`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ userId, currentPassword, password, passwordConfirmation }),
    });
    await parseResponse(response);
  },

  async restoreSession(): Promise<AuthSession | null> {
    const raw = await readSessionValue();
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw) as AuthSession;
      const user = normalizeUser(parsed?.user);
      const times = parsed?.shiftEndsAt ? { shiftEndsAt: parsed.shiftEndsAt, expiresAt: parsed.expiresAt } : shiftSessionTimes(parsed.authenticatedAt);
      const expiresAt = new Date(times.expiresAt).getTime();
      if (
        parsed?.version !== 1 ||
        !user ||
        typeof parsed.reportToken !== "string" || !parsed.reportToken ||
        !Number.isFinite(new Date(parsed.reportTokenExpiresAt).getTime()) ||
        new Date(parsed.reportTokenExpiresAt).getTime() <= Date.now() ||
        !Number.isFinite(expiresAt) ||
        expiresAt <= Date.now()
      ) {
        await deleteSessionValue();
        return null;
      }
      return { ...parsed, ...times, user };
    } catch {
      await deleteSessionValue();
      return null;
    }
  },

  async saveSession(session: AuthSession) {
    await writeSessionValue(JSON.stringify(session));
  },

  async clearSession() {
    await deleteSessionValue();
  },
};
