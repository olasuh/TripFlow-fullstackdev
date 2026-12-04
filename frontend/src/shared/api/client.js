import axios from "axios";
/**
 * Local development uses Vite's same-origin proxy. Never store bearer tokens
 * in localStorage: first-party Sanctum uses Laravel session cookies + CSRF.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/",
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN",
  headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
  timeout: 10000,
});
/** Call before any future login / mutation; required for session-based login, registration, and logout. */
export async function initializeCsrfCookie() {
  await api.get("/sanctum/csrf-cookie");
}
export const getServiceHealth = async (signal) => {
  const response = await api.get("/api/v1/health", { signal });
  return response.data;
};
export const getDatabaseHealth = async (signal) => {
  const response = await api.get("/api/v1/health/database", { signal });
  return response.data;
};
/** Extracts safe, server-provided 422 field errors without exposing cookies/tokens. */
export function describeHttpError(
  error,
  fallback = "Terjadi kesalahan. Silakan coba lagi.",
) {
  if (!axios.isAxiosError(error)) return { message: fallback, errors: {} };
  const e = error;
  const status = e.response?.status;
  if (status >= 500) {
    return {
      message:
        status === 503
          ? "Server sedang tidak tersedia."
          : "Server sedang mengalami gangguan. Silakan coba lagi.",
      errors: {},
      status,
    };
  }
  const fieldErrors = {};
  for (const [key, values] of Object.entries(e.response?.data?.errors ?? {})) {
    if (Array.isArray(values) && values[0]) fieldErrors[key] = values[0];
  }
  const defaults = {
    401: "Sesi tidak tersedia atau sudah berakhir. Silakan masuk kembali.",
    419: "Sesi keamanan sudah berakhir. Coba kembali setelah memuat ulang halaman.",
    429: "Terlalu banyak percobaan. Coba lagi beberapa saat.",
    503: "Server sedang tidak tersedia.",
  };
  return {
    message:
      (status && defaults[status]) ||
      e.response?.data?.message ||
      (e.response
        ? fallback
        : "Tidak dapat terhubung ke server. Periksa Laravel dan koneksi internet."),
    errors: fieldErrors,
    status,
  };
}
