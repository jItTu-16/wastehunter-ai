import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import { authApi } from "../services/api/authApi";
import { TOKEN_KEY } from "../services/api/axiosClient";

export interface StoreLocation {
  latitude: number;
  longitude: number;
}

export interface AuthUser {
  storeName: string;
  ownerName: string;
  email: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export interface RegistrationInput {
  storeName: string;
  ownerName: string;
  email: string;
  password: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface AuthValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  register: (input: RegistrationInput) => Promise<void>;
}

const AuthContext = createContext<AuthValue | undefined>(undefined);

const toAuthUser = (user: {
  email: string;
  store_name: string | null;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
}): AuthUser => ({
  email: user.email,
  storeName: user.store_name ?? "",
  ownerName: user.name,
  address: user.address ?? "",
  latitude: user.latitude,
  longitude: user.longitude,
});

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    authApi
      .me()
      .then((account) => setUser(toAuthUser(account)))
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const completeAuthentication = async (accessToken: string) => {
    localStorage.setItem(TOKEN_KEY, accessToken);
    const account = await authApi.me();
    setUser(toAuthUser(account));
    setToken(accessToken);
  };

  const value = useMemo<AuthValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      loading,
      login: async (email, password) => {
        const response = await authApi.login({ email, password });
        await completeAuthentication(response.access_token);
      },
      logout: () => {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
        setToken(null);
      },
      register: async (input) => {
        const response = await authApi.register({
          name: input.ownerName,
          store_name: input.storeName,
          address: input.address,
          email: input.email,
          password: input.password,
          latitude: input.latitude,
          longitude: input.longitude,
        });
        await completeAuthentication(response.access_token);
      },
    }),
    [user, token, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
