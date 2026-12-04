const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export class ApiError extends Error {
  status: number;
  details?: string[];

  constructor(message: string, status: number, details?: string[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), init);
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let details: string[] | undefined;
    try {
      const payload = await response.json();
      if (typeof payload?.detail === "string") {
        message = payload.detail;
      } else if (payload?.detail?.message) {
        message = payload.detail.message;
        details = payload.detail.errors;
      }
    } catch {
      // Ignore JSON parse error for non-JSON error responses
    }
    throw new ApiError(message, response.status, details);
  }
  return (await response.json()) as T;
}
