/**
 * Browser helper for calling the protected /api/ai/* routes.
 * The access password is kept in localStorage so it is only entered once per
 * device. It is URI-encoded because header values must be ASCII, and the
 * password may contain Chinese characters.
 */

export const AI_PASSWORD_HEADER = "x-ai-access-password";
/**
 * Marks a rejection from our own password check. The status alone can't, since
 * the routes also pass through a 401 from the Anthropic API (e.g. a bad key).
 */
export const AI_ACCESS_DENIED_CODE = "AI_ACCESS_DENIED";

const STORAGE_KEY = "ai-access-password";

export function getAiPassword(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAiPassword(password: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, password);
  } catch {
    // Storage is unavailable; the password just won't be remembered.
  }
}

function clearAiPassword(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** The request needs a password: none is saved, or the saved one was wrong. */
export class AiAccessError extends Error {
  wrongPassword: boolean;
  constructor(wrongPassword: boolean) {
    super("AI access password required.");
    this.wrongPassword = wrongPassword;
  }
}

export async function postAi<T>(
  path: string,
  body: unknown,
  fallbackError: string,
  validate: (value: unknown) => T
): Promise<T> {
  const password = getAiPassword();
  if (!password) throw new AiAccessError(false);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  let res: Response;
  let data: unknown;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [AI_PASSWORD_HEADER]: encodeURIComponent(password),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    data = await res.json().catch(() => null);
  } catch {
    if (controller.signal.aborted) throw new Error("The request timed out. Try again or use manual entry.");
    throw new Error("Network error. Check your connection and try again, or use manual entry.");
  } finally {
    clearTimeout(timeout);
  }
  if (controller.signal.aborted) {
    throw new Error("The request timed out. Try again or use manual entry.");
  }
  const problem = data as { error?: unknown; code?: unknown } | null;

  if (res.status === 401 && problem?.code === AI_ACCESS_DENIED_CODE) {
    clearAiPassword();
    throw new AiAccessError(true);
  }
  if (!res.ok || !data) {
    throw new Error(typeof problem?.error === "string" ? problem.error : fallbackError);
  }
  try {
    return validate(data);
  } catch {
    throw new Error(fallbackError);
  }
}
