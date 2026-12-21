import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { authApi, type LoginInput, type RegisterInput, type User } from "../api/auth";
import { FORBIDDEN_EVENT, TOKEN_KEY, UNAUTHORIZED_EVENT, isUnauthorizedError, tokenStorage } from "../api/client";
import { clearQueries } from "../lib/queryCache";
import { useToast } from "../toast/ToastContext";

type LogoutReason = "user" | "expired" | "other-tab";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  sessionKey: number;
  sessionEnded: boolean;
  restoreError: unknown;
  restore: () => Promise<void>;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: (reason?: LogoutReason) => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => tokenStorage.get() !== null);
  const [sessionKey, setSessionKey] = useState(0);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [restoreError, setRestoreError] = useState<unknown>(null);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const resetSession = useCallback(() => {
    tokenStorage.clear();
    clearQueries();
    toast.clear();
    setSessionEnded(true);
    setRestoreError(null);
    setUser(null);
    setSessionKey((k) => k + 1);
  }, [toast]);

  const logout = useCallback(
    (reason: LogoutReason = "user") => {
      const hadUser = userRef.current !== null;
      resetSession();
      navigate("/login", { replace: true });
      if (!hadUser) return;
      if (reason === "user") toast.info("Você saiu da conta", { description: "Até a próxima sessão de estudo." });
      if (reason === "expired") toast.error("Sua sessão expirou", { description: "Entre novamente para continuar." });
      if (reason === "other-tab") toast.info("Sessão encerrada em outra aba");
    },
    [resetSession, navigate, toast],
  );

  const restore = useCallback(async () => {
    const token = tokenStorage.get();
    if (!token) {
      setLoading(false);
      return;
    }
    setRestoreError(null);
    setLoading(true);
    try {
      const { user } = await authApi.me();
      if (tokenStorage.get() === token) setUser(user);
    } catch (error) {
      if (tokenStorage.get() === token && !isUnauthorizedError(error)) setRestoreError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => void restore(), [restore]);

  useEffect(() => {
    const onForbidden = () => {
      authApi
        .me()
        .then(({ user }) => setUser((current) => (current?.id === user.id ? user : current)))
        .catch(() => {});
    };
    window.addEventListener(FORBIDDEN_EVENT, onForbidden);
    return () => window.removeEventListener(FORBIDDEN_EVENT, onForbidden);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      if (userRef.current) logout("expired");
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [logout]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== TOKEN_KEY) return;
      if (event.newValue === null && userRef.current) {
        logout("other-tab");
      } else if (event.newValue && event.newValue !== event.oldValue) {
        setSessionKey((k) => k + 1);
        clearQueries();
        setUser(null);
        void restore();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [logout, restore]);

  const startSession = useCallback((token: string, nextUser: User) => {
    clearQueries();
    tokenStorage.set(token);
    setSessionEnded(false);
    setRestoreError(null);
    setSessionKey((k) => k + 1);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (input: LoginInput) => {
      const { token, user } = await authApi.login(input);
      startSession(token, user);
      return user;
    },
    [startSession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const { token, user } = await authApi.register(input);
      startSession(token, user);
      return user;
    },
    [startSession],
  );

  const value = useMemo(
    () => ({ user, loading, sessionKey, sessionEnded, restoreError, restore, login, register, logout }),
    [user, loading, sessionKey, sessionEnded, restoreError, restore, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
