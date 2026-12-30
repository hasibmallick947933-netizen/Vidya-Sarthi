import { ApiResponse } from "@vidya-sarthi/shared";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1";

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers ?? {}),
      },
    });
  } catch {
    throw new Error(
      `Unable to reach Vidya Sarthi server (${API_BASE_URL}). Please refresh or try again in a moment.`
    );
  }

  const payload = (await res.json()) as ApiResponse<T>;
  if (!res.ok || !payload.success) {
    const message = payload.success
      ? `Request failed with status ${res.status}`
      : payload.error.message;
    throw new Error(message);
  }

  return payload.data;
}
