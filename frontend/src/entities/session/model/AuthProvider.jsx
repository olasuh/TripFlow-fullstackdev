import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import axios from "axios";
import { api, initializeCsrfCookie } from "../../../shared/api/client";
const AuthContext = createContext(null);

const authPrefix =
  import.meta.env.VITE_AUTH_PROXY === "true" ? "/api/auth" : "";

const authEndpoints = {
  login: `${authPrefix}/login`,
  register: `${authPrefix}/register`,
  logout: `${authPrefix}/logout`,
};
/** In-memory user identity only; httpOnly session cookie belongs to Laravel. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    let active = true;
    api
      .get("/api/v1/me")
      .then(({ data }) => {
        if (active) {
          setUser(data.data);
          setStatus("authenticated");
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setStatus("guest");
        }
      });
    return () => {
      active = false;
    };
  }, []);
  // On expiry never replay a POST automatically. Guarded screens redirect to login.
  useEffect(() => {
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        const url = error.config?.url ?? "";
        // A failed identity fetch also invalidates in-memory authenticated state.
        if (![authEndpoints.login, authEndpoints.register].includes(url)) {
          setUser(null);
          setStatus("guest");
        }
      }
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, []);
  const login = useCallback(async (credentials) => {
    await initializeCsrfCookie();
    const { data } = await api.post(authEndpoints.login, credentials);
    setUser(data.data);
    setStatus("authenticated");
    return data.data;
  }, []);
  const register = useCallback(async (payload) => {
    await initializeCsrfCookie();
    await api.post(authEndpoints.register, payload);
    // Deliberately guest: registration must redirect to login, no auto-login.
  }, []);
  const updateProfile = useCallback(async (payload) => {
    await initializeCsrfCookie();
    const { data } = await api.patch("/api/v1/me", payload);
    // Keep the current first-party session, update only the in-memory identity.
    setUser(data.data);
    setStatus("authenticated");
    return data.data;
  }, []);
  const logout = useCallback(async () => {
    await initializeCsrfCookie();
    await api.post(authEndpoints.logout);
    setUser(null);
    setStatus("guest");
  }, []);
  const deleteAccount = useCallback(async (payload) => {
    await initializeCsrfCookie();
    await api.delete("/api/v1/me", { data: payload });
    setUser(null);
    setStatus("guest");
  }, []);
  const value = useMemo(
    () => ({ status, user, login, register, logout, updateProfile, deleteAccount }),
    [status, user, login, register, logout, updateProfile, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus digunakan di dalam AuthProvider");
  return ctx;
}
