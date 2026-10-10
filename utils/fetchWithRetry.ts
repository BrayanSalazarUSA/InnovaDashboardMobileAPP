import { controlledFetch } from "@/utils/controlledTransport";
const RETRYABLE_METHODS = new Set(["GET", "HEAD"]);

type FetchRetryOptions = {
  retries?: number;
  retryDelayMs?: number;
  /**
   * Reintentar tambien POST/PUT. Solo para operaciones que el servidor puede
   * recibir dos veces sin dano: el inicio de turno devuelve el turno abierto
   * en vez de crear otro, y subir la selfie dos veces solo reemplaza el
   * archivo. Sin esto, un parpadeo de red pierde el registro.
   */
  retryUnsafeMethods?: boolean;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeMethod(method?: string) {
  return (method || "GET").toUpperCase();
}

export function isRetryableNetworkError(error: unknown) {
  const message =
    error instanceof Error ? error.message : String(error ?? "");

  return /network request failed|failed to fetch|networkerror|load failed/i.test(
    message,
  );
}

export async function fetchWithRetry(
  input: RequestInfo | URL,
  init?: RequestInit,
  options?: FetchRetryOptions,
) {
  const method = normalizeMethod(init?.method);
  const shouldRetry =
    RETRYABLE_METHODS.has(method) || Boolean(options?.retryUnsafeMethods);
  const retries = shouldRetry ? (options?.retries ?? 2) : 0;
  const retryDelayMs = options?.retryDelayMs ?? 700;

  let attempt = 0;

  while (true) {
    try {
      return await controlledFetch(input, init);
    } catch (error) {
      if (
        !shouldRetry ||
        attempt >= retries ||
        !isRetryableNetworkError(error)
      ) {
        throw error;
      }

      attempt += 1;
      await sleep(retryDelayMs * attempt);
    }
  }
}
