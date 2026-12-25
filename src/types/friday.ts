export type LanguageCode = 'en-IN' | 'mr-IN' | 'hi-IN';

export type PersonalityMode = 'friendly' | 'professional' | 'funny';

export type AssistantStatus = 'ready' | 'listening' | 'thinking' | 'speaking' | 'error';

export type ActiveTab = 'assistant' | 'workspace' | 'memory' | 'routines' | 'settings';

export type RiskLevel = 'low' | 'medium' | 'high';

export type MemoryCategory = 'preference' | 'relationship' | 'personal' | 'task';

export type VoiceEngine = 'gemini' | 'browser';

export type GeminiVoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon';

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface WeatherData {
  city: string;
  country?: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
  precipitationProbability?: number;
  weatherCode: number;
  conditionLabel: string;
  updatedAt: number;
}

export interface AlarmItem {
  id: string;
  time: string; // HH:MM (24-hour)
  label: string;
  repeat: 'once' | 'daily' | 'weekdays' | 'weekends';
  enabled: boolean;
  triggeredToday?: string; // YYYY-MM-DD
  createdAt: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: 'general' | 'shopping' | 'study' | 'idea';
  createdAt: number;
  updatedAt: number;
}

export interface ReminderItem {
  id: string;
  text: string;
  dueAt?: string; // ISO or human string
  contextTag?: string; // e.g. "location", "recurring", "contact"
  completed: boolean;
  createdAt: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  notes?: string;
  createdAt: number;
}

export interface MemoryItem {
  id: string;
  key: string;
  value: string;
  category: MemoryCategory;
  createdAt: number;
}

export interface SmartDevice {
  id: string;
  name: string;
  nameMr: string;
  nameHi: string;
  room: string;
  type: 'light' | 'fan' | 'ac' | 'tv' | 'plug' | 'curtains' | 'lock';
  isOn: boolean;
  level?: number; // brightness %, speed 1-5, temp 16-30
  highRisk?: boolean;
}

export interface RoutineDefinition {
  id: 'good_morning' | 'good_night' | 'study_mode' | 'driving_mode' | 'movie_mode';
  title: string;
  titleMr: string;
  titleHi: string;
  description: string;
  actionsSummary: string[];
  commandExample: string;
}

export interface PendingConfirmation {
  id: string;
  title: string;
  description: string;
  risk: RiskLevel;
  actionType: 'call' | 'message' | 'payment' | 'door_unlock' | 'delete_data' | 'email';
  payload?: Record<string, string>;
  resolved?: 'confirmed' | 'cancelled';
}

export interface LinkAction {
  label: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'friday';
  text: string;
  timestamp: number;
  engine?: 'offline' | 'online' | 'weather';
  sources?: SourceCitation[];
  weather?: WeatherData;
  links?: LinkAction[];
  confirmation?: PendingConfirmation;
  attachmentName?: string;
  attachmentPreview?: string;
  executedActions?: string[];
  isError?: boolean;
}

export interface FridaySettings {
  ownerName: string;
  language: LanguageCode;
  personality: PersonalityMode;
  voiceEngine: VoiceEngine;
  geminiVoice: GeminiVoiceName;
  speakingRate: number; // 0.75 - 1.35
  autoSpeak: boolean;
  silentMode: boolean;
  offlineOnly: boolean;
  wakeWordEnabled: boolean;
  longTermMemoryEnabled: boolean;
  privateMode: boolean;
  defaultCity: string;
}

export interface FridayActionPayload {
  type:
    | 'set_alarm'
    | 'delete_alarm'
    | 'start_timer'
    | 'cancel_timer'
    | 'create_note'
    | 'add_reminder'
    | 'create_calendar_event'
    | 'save_memory'
    | 'get_weather'
    | 'trigger_routine'
    | 'control_smart_device'
    | 'open_link'
    | 'request_security_confirmation';
  args: Record<string, unknown>;
}
