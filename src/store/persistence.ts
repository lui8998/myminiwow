import { del, get, set } from 'idb-keyval';
import type { SerializedGameState } from '../sim/types';

const SAVE_KEY = 'sunspire_chronicles_save_v1';

export async function loadSavedState(): Promise<SerializedGameState | null> {
  try {
    const idbVal = await get<SerializedGameState>(SAVE_KEY);
    if (idbVal && typeof idbVal === 'object' && idbVal.version === 1) {
      return idbVal;
    }
  } catch {
    // Fallback to localStorage if IndexedDB is blocked in private mode
  }

  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedGameState;
    if (parsed && parsed.version === 1) return parsed;
  } catch {
    return null;
  }
  return null;
}

export async function persistSavedState(state: SerializedGameState): Promise<void> {
  try {
    await set(SAVE_KEY, state);
  } catch {
    // fallback below
  }
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export async function clearSavedState(): Promise<void> {
  try {
    await del(SAVE_KEY);
  } catch {
    // ignore
  }
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function encodeSaveString(state: SerializedGameState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeSaveString(encoded: string): SerializedGameState | null {
  try {
    const cleaned = encoded.trim();
    if (!cleaned) return null;
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as SerializedGameState;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1 || !Array.isArray(parsed.party)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
