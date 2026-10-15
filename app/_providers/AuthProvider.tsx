import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";

import { setControlledSessionToken, onControlledSessionExpired } from "@/utils/controlledTransport";
import { MobileAuthService } from "@/services/mobileAuth";
import type { AuthSession, AuthenticatedUser, LoginUser } from "@/types/auth";

type AuthContextValue = {
  user: AuthenticatedUser | null;
  session: AuthSession | null;
  isRestoring: boolean;
  signIn: (selectedUser: LoginUser, password: string) => Promise<void>;
  completeFirstAccess: (
    selectedUser: LoginUser,
    password: string,
    passwordConfirmation: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  renewSession: (password: string) => Promise<void>;
  registerBeforeSignOut: (save: () => Promise<void>) => () => void;
  holdSessionForUpload: () => () => void;
  closingError: string | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const signOutInProgress = useRef<Promise<void> | null>(null);
  const beforeSignOut = useRef(new Set<() => Promise<void>>());
  const activeUploads = useRef(new Set<Promise<void>>());
  const [closingError, setClosingError] = useState<string | null>(null);
  const registerBeforeSignOut = useCallback((save: () => Promise<void>) => {
    beforeSignOut.current.add(save);
    return () => { beforeSignOut.current.delete(save); };
  }, []);
  const holdSessionForUpload = useCallback(() => {
    let release!: () => void;
    const promise = new Promise<void>(resolve => { release = resolve; });
    activeUploads.current.add(promise);
    return () => { activeUploads.current.delete(promise); release(); };
  }, []);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  useEffect(() => { setControlledSessionToken(session?.reportToken ?? null); }, [session]);

  useEffect(() => {
    let mounted = true;

    const restore = async () => {
      try {
        const restored = await MobileAuthService.restoreSession();
        if (mounted) { setControlledSessionToken(restored?.reportToken ?? null); setSession(restored); }
      } finally {
        if (mounted) setIsRestoring(false);
      }
    };

    void restore();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (selectedUser: LoginUser, password: string) => {
    const authenticated = await MobileAuthService.authenticate(
      selectedUser,
      password,
    );
    await MobileAuthService.saveSession(authenticated);
    setControlledSessionToken(authenticated.reportToken ?? null);
    setSession(authenticated);
  }, []);

  const completeFirstAccess = useCallback(
    async (
      selectedUser: LoginUser,
      password: string,
      passwordConfirmation: string,
    ) => {
      const authenticated = await MobileAuthService.setupPassword(
        selectedUser,
        password,
        passwordConfirmation,
      );
      await MobileAuthService.saveSession(authenticated);
      setControlledSessionToken(authenticated.reportToken ?? null);
    setSession(authenticated);
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (signOutInProgress.current) return signOutInProgress.current;
    const closing = (async () => {
      await Promise.all([...activeUploads.current]);
      for (const save of beforeSignOut.current) await save();
      await MobileAuthService.clearSession();
      setClosingError(null);
      setControlledSessionToken(null);
      setSession(null);
    })();
    signOutInProgress.current = closing;
    try { await closing; } finally { signOutInProgress.current = null; }
  }, []);

  useEffect(() => onControlledSessionExpired(() => {
    void signOut().catch(() => setClosingError("No se pudo guardar el borrador antes de cerrar la sesión. Conserva la app abierta e intenta nuevamente."));
  }), [signOut]);

  const renewSession = useCallback(async (password: string) => {
    if (!session) throw new Error("Vuelve a ingresar con tu nueva contraseña.");
    const renewed = await MobileAuthService.authenticate(session.user, password);
    const updated = { ...renewed, authenticatedAt: session.authenticatedAt, shiftEndsAt: session.shiftEndsAt,
      expiresAt: new Date(Math.min(new Date(session.expiresAt).getTime(), new Date(renewed.expiresAt).getTime())).toISOString() };
    await MobileAuthService.saveSession(updated);
    setControlledSessionToken(updated.reportToken ?? null);
    setSession(updated);
  }, [session]);

  const refreshProfile = useCallback(async () => {
    const users = await MobileAuthService.listUsers();
    setSession((current) => {
      if (!current) return current;
      const latest = users.find((candidate) => candidate.id === current.user.id);
      if (!latest) return current;
      return {
        ...current,
        user: { ...current.user, name: latest.name, image: latest.image },
      };
    });
  }, []);

  useEffect(() => {
    if (!session) return;

    const expireIfNeeded = () => {
      if (new Date(session.expiresAt).getTime() <= Date.now()) {
        void signOut().catch(() => setClosingError("No se pudo guardar el borrador o cerrar la sesión. Conserva la app abierta e intenta nuevamente."));
      }
    };

    const delay = Math.max(
      new Date(session.expiresAt).getTime() - Date.now(),
      0,
    );
    const timer = setTimeout(expireIfNeeded, delay);
    const retry = setInterval(expireIfNeeded, 30_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") expireIfNeeded();
    });

    return () => {
      clearTimeout(timer);
      clearInterval(retry);
      subscription.remove();
    };
  }, [session, signOut]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      isRestoring,
      signIn,
      completeFirstAccess,
      signOut,
      refreshProfile,
      renewSession,
      registerBeforeSignOut,
      holdSessionForUpload,
      closingError,
    }),
    [completeFirstAccess, isRestoring, renewSession, refreshProfile, registerBeforeSignOut, holdSessionForUpload, closingError, session, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
