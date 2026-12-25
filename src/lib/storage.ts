import type {
  AlarmItem,
  CalendarEvent,
  ChatMessage,
  FridaySettings,
  MemoryItem,
  NoteItem,
  ReminderItem,
  SmartDevice,
} from '../types/friday';
import { DEFAULT_SETTINGS, INITIAL_DEVICES } from './defaults';

const KEYS = {
  settings: 'friday_v2_settings',
  messages: 'friday_v2_messages',
  notes: 'friday_v2_notes',
  alarms: 'friday_v2_alarms',
  reminders: 'friday_v2_reminders',
  events: 'friday_v2_events',
  memories: 'friday_v2_memories',
  devices: 'friday_v2_devices',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or unavailable in private browser window
  }
}

export function loadSettings(): FridaySettings {
  return { ...DEFAULT_SETTINGS, ...readJson<Partial<FridaySettings>>(KEYS.settings, {}) };
}

export function saveSettings(settings: FridaySettings): void {
  writeJson(KEYS.settings, settings);
}

export function loadMessages(): ChatMessage[] {
  const data = readJson<ChatMessage[]>(KEYS.messages, []);
  return Array.isArray(data) ? data.slice(-80) : [];
}

export function saveMessages(messages: ChatMessage[]): void {
  // Strip large inline image data URLs before persisting so localStorage stays lean
  const lean = messages.slice(-80).map((msg) => {
    if (msg.attachmentPreview && msg.attachmentPreview.length > 40000) {
      return { ...msg, attachmentPreview: undefined };
    }
    return msg;
  });
  writeJson(KEYS.messages, lean);
}

export function loadNotes(): NoteItem[] {
  const data = readJson<NoteItem[]>(KEYS.notes, []);
  return Array.isArray(data) ? data : [];
}

export function saveNotes(notes: NoteItem[]): void {
  writeJson(KEYS.notes, notes);
}

export function loadAlarms(): AlarmItem[] {
  const data = readJson<AlarmItem[]>(KEYS.alarms, []);
  return Array.isArray(data) ? data : [];
}

export function saveAlarms(alarms: AlarmItem[]): void {
  writeJson(KEYS.alarms, alarms);
}

export function loadReminders(): ReminderItem[] {
  const data = readJson<ReminderItem[]>(KEYS.reminders, []);
  return Array.isArray(data) ? data : [];
}

export function saveReminders(reminders: ReminderItem[]): void {
  writeJson(KEYS.reminders, reminders);
}

export function loadEvents(): CalendarEvent[] {
  const data = readJson<CalendarEvent[]>(KEYS.events, []);
  return Array.isArray(data) ? data : [];
}

export function saveEvents(events: CalendarEvent[]): void {
  writeJson(KEYS.events, events);
}

export function loadMemories(): MemoryItem[] {
  const data = readJson<MemoryItem[]>(KEYS.memories, []);
  return Array.isArray(data) ? data : [];
}

export function saveMemories(memories: MemoryItem[]): void {
  writeJson(KEYS.memories, memories);
}

export function loadDevices(): SmartDevice[] {
  const data = readJson<SmartDevice[]>(KEYS.devices, INITIAL_DEVICES);
  return Array.isArray(data) && data.length > 0 ? data : INITIAL_DEVICES;
}

export function saveDevices(devices: SmartDevice[]): void {
  writeJson(KEYS.devices, devices);
}

export function clearAllFridayData(): void {
  try {
    Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }
}

export function exportFridayData(): string {
  const bundle = {
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    memories: loadMemories(),
    notes: loadNotes(),
    alarms: loadAlarms(),
    reminders: loadReminders(),
    calendarEvents: loadEvents(),
    devices: loadDevices(),
  };
  return JSON.stringify(bundle, null, 2);
}
