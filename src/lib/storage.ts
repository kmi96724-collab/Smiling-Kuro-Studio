import type { ChatMessage, GeneratedAudioItem, SavedVideoProject } from "../types";

const DB_NAME = "smiling_kuro_studio_db";
const DB_VERSION = 1;
const AUDIO_STORE = "audio_blobs";

const KEYS = {
  audioItems: "sks_audio_items_v1",
  videoProjects: "sks_video_projects_v1",
  chatMessages: "sks_chat_messages_v1",
  draftText: "sks_draft_text_v1",
  selectedVoice: "sks_selected_voice_v1",
} as const;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
  });
}

export async function saveAudioBlob(id: string, blob: Blob): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, "readwrite");
      tx.objectStore(AUDIO_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Audio blob save failed"));
    });
    db.close();
  } catch (err) {
    console.error("Failed to save audio blob:", err);
  }
}

export async function getAudioBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, "readonly");
      const req = tx.objectStore(AUDIO_STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error || new Error("Audio blob read failed"));
    });
    db.close();
    return result;
  } catch (err) {
    console.error("Failed to read audio blob:", err);
    return null;
  }
}

export async function deleteAudioBlob(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, "readwrite");
      tx.objectStore(AUDIO_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Audio blob delete failed"));
    });
    db.close();
  } catch (err) {
    console.error("Failed to delete audio blob:", err);
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error("localStorage write failed:", err);
  }
}

export function loadAudioItems(): GeneratedAudioItem[] {
  return readJson<GeneratedAudioItem[]>(KEYS.audioItems, []);
}

export function saveAudioItems(items: GeneratedAudioItem[]): void {
  writeJson(KEYS.audioItems, items.slice(0, 60));
}

export function loadVideoProjects(): SavedVideoProject[] {
  return readJson<SavedVideoProject[]>(KEYS.videoProjects, []);
}

export function saveVideoProjects(projects: SavedVideoProject[]): void {
  writeJson(KEYS.videoProjects, projects.slice(0, 40));
}

export function loadChatMessages(): ChatMessage[] {
  return readJson<ChatMessage[]>(KEYS.chatMessages, []);
}

export function saveChatMessages(messages: ChatMessage[]): void {
  writeJson(KEYS.chatMessages, messages.slice(-80));
}

export function loadDraftText(): string {
  return readJson<string>(KEYS.draftText, "");
}

export function saveDraftText(text: string): void {
  writeJson(KEYS.draftText, text);
}

export interface StudioBackupPayload {
  app: "Smiling Kuro Studio";
  version: 1;
  exportedAt: number;
  audioItems: GeneratedAudioItem[];
  videoProjects: SavedVideoProject[];
  chatMessages: ChatMessage[];
}

export function createBackupPayload(
  audioItems: GeneratedAudioItem[],
  videoProjects: SavedVideoProject[],
  chatMessages: ChatMessage[]
): StudioBackupPayload {
  return {
    app: "Smiling Kuro Studio",
    version: 1,
    exportedAt: Date.now(),
    audioItems,
    videoProjects,
    chatMessages,
  };
}
