import { resolveApiBaseUrl } from "./apiBaseUrl";

let installationId: string | null = null;
let installationSecret: string | null = null;
let sessionToken: string | null = null;
const listeners = new Set<() => void>();
const sessionListeners = new Set<() => void>();

export function setInstallationCredentials(id: string, secret: string) {
  installationId = id;
  installationSecret = secret;
}
export function setControlledSessionToken(token: string | null) { sessionToken = token; }
export function onControlledAccessDenied(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function onControlledSessionExpired(listener: () => void) {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}
export function isOurApi(uri: string) {
  const base = resolveApiBaseUrl().replace(/\/$/, "");
  return uri === base || uri.startsWith(`${base}/`);
}
export function controlledHeaders(uri: string): Record<string, string> {
  if (!isOurApi(uri)) return {};
  return {
    ...(installationId && installationSecret ? {
      "X-Installation-Id": installationId,
      "X-Installation-Secret": installationSecret,
    } : {}),
    ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
  };
}
export function controlledMediaSource(uri: string) {
  return { uri, headers: controlledHeaders(uri) };
}
export async function controlledFetch(input: RequestInfo | URL, init?: RequestInit) {
  const uri = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const headers = new Headers(typeof input === "object" && "headers" in input ? input.headers : undefined);
  new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
  for (const [key, value] of Object.entries(controlledHeaders(uri))) {
    if (key !== "Authorization" || !headers.has(key)) headers.set(key, value);
  }
  const requestedSession = sessionToken;
  const response = await fetch(input, { ...init, headers });
  const base = resolveApiBaseUrl().replace(/\/$/, "");
  if (isOurApi(uri) && response.status === 401 && requestedSession && requestedSession === sessionToken
      && headers.get("Authorization") === `Bearer ${requestedSession}`
      && !uri.startsWith(`${base}/mobile-auth/`) && !uri.startsWith(`${base}/mobile-access/`)) {
    sessionListeners.forEach(listener => listener());
  }
  if (isOurApi(uri) && response.status === 403) listeners.forEach(listener => listener());
  return response;
}
