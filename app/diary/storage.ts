import type { DiaryEntry, DiaryMeta } from "./types";
import {
  base64ToSalt,
  decrypt,
  encrypt,
  generateSalt,
  saltToBase64,
} from "./crypto";

const SALT_KEY = "pld_diary_salt_v1";
const CIPHER_KEY = "pld_diary_cipher_v1";
const META_KEY = "pld_diary_meta_v1";
const LOCK_KEY = "pld_diary_lock_v1";

function getItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(key);
}

function setItem(key: string, value: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, value);
}

function removeItem(key: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(key);
}

/** Returns stored salt as base64, or null if none. */
export function getStoredSalt(): string | null {
  return getItem(SALT_KEY);
}

/** Store salt (base64). Used when setting password or from import. */
export function setStoredSalt(base64: string): void {
  setItem(SALT_KEY, base64);
}

/** Returns stored cipher (base64), or null. */
export function getStoredCipher(): string | null {
  return getItem(CIPHER_KEY);
}

/** Store encrypted payload (base64). */
export function setStoredCipher(base64: string): void {
  setItem(CIPHER_KEY, base64);
}

export function getMeta(): DiaryMeta {
  const raw = getItem(META_KEY);
  if (!raw) return {};
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    return typeof o?.lastUpdated === "string" ? { lastUpdated: o.lastUpdated } : {};
  } catch {
    return {};
  }
}

export function setMeta(meta: DiaryMeta): void {
  setItem(META_KEY, JSON.stringify(meta));
}

/** True if diary is considered locked (no key in memory / reload). */
export function getLockState(): boolean {
  const raw = getItem(LOCK_KEY);
  return raw === "1";
}

export function setLockState(locked: boolean): void {
  if (locked) setItem(LOCK_KEY, "1");
  else removeItem(LOCK_KEY);
}

function parseEntriesJson(json: string): DiaryEntry[] {
  const parsed = JSON.parse(json) as unknown;
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (x): x is DiaryEntry =>
      x &&
      typeof x === "object" &&
      typeof x.id === "string" &&
      typeof x.dateISO === "string" &&
      typeof x.content === "string" &&
      (x.title === undefined || typeof x.title === "string") &&
      typeof x.updatedAt === "string" &&
      typeof x.createdAt === "string"
  );
}

/**
 * Load and decrypt diary entries. Throws on wrong password or corrupt data.
 */
export async function loadEntries(password: string): Promise<DiaryEntry[]> {
  const saltB64 = getStoredSalt();
  const cipherB64 = getStoredCipher();
  if (!saltB64 && !cipherB64) return [];
  if (!saltB64 || !cipherB64) throw new Error("Incomplete diary vault.");
  const salt = base64ToSalt(saltB64);
  const plaintext = await decrypt(cipherB64, password, salt);
  return parseEntriesJson(plaintext);
}

/**
 * Encrypt and save diary entries. If no salt exists, generates one (first-time set password).
 */
export async function saveEntries(
  password: string,
  entries: DiaryEntry[],
  expectedCipher = getStoredCipher()
): Promise<string> {
  const previousSalt = getStoredSalt();
  const previousCipher = getStoredCipher();
  if (previousCipher !== expectedCipher) throw new Error("Diary changed while editing.");
  let saltB64 = previousSalt;
  if (!saltB64) {
    const salt = generateSalt();
    saltB64 = saltToBase64(salt);
  }
  const salt = base64ToSalt(saltB64);
  const plaintext = JSON.stringify(entries);
  const cipherB64 = await encrypt(plaintext, password, salt);
  await commitVault(saltB64, cipherB64, previousSalt, previousCipher);
  return cipherB64;
}

/** Check if a vault exists (salt or cipher present). */
export function hasVault(): boolean {
  return !!(getStoredSalt() || getStoredCipher());
}

/**
 * Set or change password: re-encrypt current data with new password.
 * If no current data, just store new salt and empty cipher.
 */
export async function setPassword(
  newPassword: string,
  currentPassword?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const previousSalt = getStoredSalt();
    const previousCipher = getStoredCipher();
    let entries: DiaryEntry[] = [];
    if (hasVault()) {
      if (!currentPassword) return { success: false, error: "Enter the current diary password." };
      entries = await loadEntries(currentPassword);
    }
    const salt = generateSalt();
    const plaintext = JSON.stringify(entries);
    const cipherB64 = await encrypt(plaintext, newPassword, salt);
    await commitVault(saltToBase64(salt), cipherB64, previousSalt, previousCipher);
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Unknown error",
    };
  }
}

/** Export backup: { salt, cipher } as JSON (base64 strings). */
export function exportBackup(): string {
  const salt = getStoredSalt();
  const cipher = getStoredCipher();
  return JSON.stringify({ salt: salt ?? "", cipher: cipher ?? "" });
}

/** Verify that the original export can be decrypted before replacing the vault. */
export async function importBackup(json: string, password: string): Promise<{ success: boolean; error?: string }> {
  const previousSalt = getStoredSalt();
  const previousCipher = getStoredCipher();
  let salt: string;
  let cipher: string;
  try {
    const value = JSON.parse(json);
    if (typeof value?.salt !== "string" || typeof value?.cipher !== "string") {
      throw new Error("Invalid backup");
    }
    ({ salt, cipher } = value);
    if (base64ToSalt(salt).length !== 16 || base64ToSalt(cipher).length < 28) {
      throw new Error("Invalid backup");
    }
  } catch {
    return { success: false, error: "Invalid diary backup file." };
  }

  try {
    const plaintext = await decrypt(cipher, password, base64ToSalt(salt));
    const decoded: unknown = JSON.parse(plaintext);
    if (!Array.isArray(decoded) || parseEntriesJson(plaintext).length !== decoded.length) {
      throw new Error("Invalid entries");
    }
  } catch {
    return { success: false, error: "Wrong backup password or damaged diary data." };
  }

  try {
    await commitVault(salt, cipher, previousSalt, previousCipher);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof VaultChangedError
        ? "The local diary changed during verification. Review it and retry."
        : "Could not save the restored diary. Check browser storage and retry.",
    };
  }
}

class VaultChangedError extends Error {
  constructor() {
    super("Diary changed while saving.");
  }
}

async function commitVault(salt: string, cipher: string, previousSalt: string | null, previousCipher: string | null) {
  const commit = () => {
    if (getStoredSalt() !== previousSalt || getStoredCipher() !== previousCipher) throw new VaultChangedError();
    writeVault(salt, cipher, previousSalt);
  };
  // Serialize cooperating tabs where Web Locks are available.
  const locks = typeof window === "undefined" ? undefined : window.navigator?.locks;
  if (locks) {
    await locks.request("pld-diary-vault", commit);
  } else {
    commit();
  }
}

function writeVault(salt: string, cipher: string, previousSalt: string | null): void {
  if (salt !== previousSalt) setStoredSalt(salt);
  try {
    setStoredCipher(cipher);
  } catch (error) {
    if (previousSalt === null) removeItem(SALT_KEY);
    else if (salt !== previousSalt) setStoredSalt(previousSalt);
    throw error;
  }
  try {
    setMeta({ lastUpdated: new Date().toISOString() });
  } catch {
    // The timestamp is optional, and the vault was already saved.
  }
}
