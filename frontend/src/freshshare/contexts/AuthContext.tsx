import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { authApi } from "@/services/api/authApi";
import { AUTH_STORAGE_KEY } from "@/services/api/axiosClient";
import type { LoginFormValues, RegisterFormValues } from "@/lib/validators";
import type { User } from "@/types";

interface StoredAuth {
  token: string;
  user: User;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (values: LoginFormValues) => Promise<User>;
  register: (values: RegisterFormValues) => Promise<User>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredAuth(): StoredAuth | null {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = readStoredAuth();
    if (stored) {
      setUser(stored.user);
      setToken(stored.token);
    }
    setIsLoading(false);
  }, []);

  const persist = useCallback((nextToken: string, nextUser: User) => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: nextToken, user: nextUser }));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (values: LoginFormValues) => {
      const response = await authApi.login(values);
      persist(response.access_token, response.user);
      return response.user;
    },
    [persist],
  );

  const register = useCallback(
    async (values: RegisterFormValues) => {
      const response = await authApi.register(values);
      persist(response.access_token, response.user);
      return response.user;
    },
    [persist],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, isLoading, login, register, logout }),
    [user, token, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
