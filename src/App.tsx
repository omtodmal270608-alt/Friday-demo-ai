import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brain,
  Home,
  LayoutList,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Settings,
  SlidersHorizontal,
  Square,
  Timer,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  AlarmItem,
  AssistantStatus,
  CalendarEvent,
  ChatMessage,
  FridayActionPayload,
  FridaySettings,
  LanguageCode,
  LinkAction,
  MemoryItem,
  NoteItem,
  PendingConfirmation,
  ReminderItem,
  RoutineDefinition,
  SmartDevice,
  SourceCitation,
} from './types/friday';
import {
  createId,
  formatTime12h,
  getGreeting,
  getQuickCommands,
  INITIAL_DEVICES,
  localized,
} from './lib/defaults';
import {
  clearAllFridayData,
  loadAlarms,
  loadDevices,
  loadEvents,
  loadMemories,
  loadMessages,
  loadNotes,
  loadReminders,
  loadSettings,
  saveAlarms,
  saveDevices,
  saveEvents,
  saveMemories,
  saveMessages,
  saveNotes,
  saveReminders,
  saveSettings,
} from './lib/storage';
import { fetchWeatherForCity, formatWeatherReply } from './lib/weather';
import { runOfflineCommand } from './lib/offlineEngine';
import { playChime, speakText, stopAllSpeech } from './lib/voice';
import { FridayOrb } from './components/FridayOrb';
import { ChatMessageItem } from './components/ChatMessageItem';
import { WorkspaceView } from './components/WorkspaceView';
import { MemoryView } from './components/MemoryView';
import { RoutinesView } from './components/RoutinesView';
import { SettingsView } from './components/SettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function buildWelcomeMessage(settings: FridaySettings): ChatMessage {
  return {
    id: createId('msg'),
    role: 'friday',
    timestamp: Date.now(),
    engine: 'offline',
    text: localized(
      settings.language,
      `Hello ${settings.ownerName}! I am FRIDAY — ready in English, Marathi, and Hindi. Tap the orb to speak, type below, or attach an image for analysis.`,
      `नमस्कार ${settings.ownerName}! मी FRIDAY — मराठी, हिंदी आणि इंग्रजीमध्ये तुमची मदत करण्यासाठी तयार आहे.`,
      `नमस्ते ${settings.ownerName}! मैं FRIDAY हूँ — हिंदी, मराठी और अंग्रेज़ी में मदद के लिए तैयार हूँ।`
    ),
  };
}

export default function App() {
  const [settings, setSettings] = useState<FridaySettings>(() => loadSettings());
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const existing = loadMessages();
    if (existing.length > 0) return existing;
    return [buildWelcomeMessage(loadSettings())];
  });
  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes());
  const [alarms, setAlarms] = useState<AlarmItem[]>(() => loadAlarms());
  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadReminders());
  const [events, setEvents] = useState<CalendarEvent[]>(() => loadEvents());
  const [memories, setMemories] = useState<MemoryItem[]>(() => loadMemories());
  const [devices, setDevices] = useState<SmartDevice[]>(() => loadDevices());

  const [activeTab, setActiveTab] = useState<ActiveTab>('assistant');
  const [status, setStatus] = useState<AssistantStatus>('ready');
  const [statusNote, setStatusNote] = useState<string>('');
  const [inputValue, setInputValue] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [hasServerAi, setHasServerAi] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [batteryLabel, setBatteryLabel] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState<Date>(() => new Date());

  // Timer & Stopwatch
  const [timerEndMs, setTimerEndMs] = useState<number | null>(null);
  const [timerRemainingSec, setTimerRemainingSec] = useState<number | null>(null);
  const [timerLabel, setTimerLabel] = useState<string>('Timer');
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchElapsedMs, setStopwatchElapsedMs] = useState(0);
  const stopwatchStartRef = useRef<number | null>(null);

  // Image/Doc attachment for vision understanding
  const [attachment, setAttachment] = useState<{
    name: string;
    mimeType: string;
    data: string; // base64 without prefix
    preview?: string;
  } | null>(null);

  // Ringing alarm banner
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecRef = useRef<SpeechRecognitionLike | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechSupported = Boolean(getSpeechRecognitionCtor());

  // Keep refs for latest state inside callbacks
  const stateRef = useRef({
    settings,
    messages,
    notes,
    alarms,
    reminders,
    events,
    memories,
    devices,
    timerRemainingSec,
    stopwatchElapsedMs,
    stopwatchRunning,
    isOnline,
  });
  useEffect(() => {
    stateRef.current = {
      settings,
      messages,
      notes,
      alarms,
      reminders,
      events,
      memories,
      devices,
      timerRemainingSec,
      stopwatchElapsedMs,
      stopwatchRunning,
      isOnline,
    };
  }, [
    settings,
    messages,
    notes,
    alarms,
    reminders,
    events,
    memories,
    devices,
    timerRemainingSec,
    stopwatchElapsedMs,
    stopwatchRunning,
    isOnline,
  ]);

  // Persist to localStorage
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => {
    if (!settings.privateMode) {
      saveMessages(messages);
    }
  }, [messages, settings.privateMode]);
  useEffect(() => saveNotes(notes), [notes]);
  useEffect(() => saveAlarms(alarms), [alarms]);
  useEffect(() => saveReminders(reminders), [reminders]);
  useEffect(() => saveEvents(events), [events]);
  useEffect(() => saveMemories(memories), [memories]);
  useEffect(() => saveDevices(devices), [devices]);

  // Scroll chat to latest message
  useEffect(() => {
    if (activeTab === 'assistant') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, status, activeTab]);

  // Check backend health
  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { hasGeminiKey?: boolean } | null) => {
        if (data && typeof data.hasGeminiKey === 'boolean') {
          setHasServerAi(data.hasGeminiKey);
        }
      })
      .catch(() => setHasServerAi(false));
  }, []);

  // Online / offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Live battery readout if browser supports it
  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let mounted = true;
    nav
      .getBattery()
      .then((bat) => {
        const update = () => {
          if (!mounted) return;
          setBatteryLabel(`${Math.round(bat.level * 100)}%${bat.charging ? '+' : ''}`);
        };
        update();
        bat.addEventListener('levelchange', update);
        bat.addEventListener('chargingchange', update);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Live clock + Alarm trigger watcher
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      setClockNow(now);

      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const todayKey = now.toISOString().slice(0, 10);
      const dayOfWeek = now.getDay(); // 0 Sun - 6 Sat

      const currentAlarms = stateRef.current.alarms;
      const dueAlarm = currentAlarms.find((alm) => {
        if (!alm.enabled || alm.time !== hhmm || alm.triggeredToday === todayKey) return false;
        if (alm.repeat === 'weekdays' && (dayOfWeek === 0 || dayOfWeek === 6)) return false;
        if (alm.repeat === 'weekends' && dayOfWeek !== 0 && dayOfWeek !== 6) return false;
        return true;
      });

      if (dueAlarm) {
        setAlarms((prev) =>
          prev.map((a) =>
            a.id === dueAlarm.id
              ? {
                  ...a,
                  triggeredToday: todayKey,
                  enabled: a.repeat === 'once' ? false : a.enabled,
                }
              : a
          )
        );
        setRingingAlarm(dueAlarm);
        playChime('alert');
        const msgText = localized(
          stateRef.current.settings.language,
          `${stateRef.current.settings.ownerName}, your ${formatTime12h(dueAlarm.time)} alarm (${dueAlarm.label}) is ringing.`,
          `${stateRef.current.settings.ownerName}, तुमचा ${formatTime12h(dueAlarm.time)} चा अलार्म वाजत आहे.`,
          `${stateRef.current.settings.ownerName}, आपका ${formatTime12h(dueAlarm.time)} का अलार्म बज रहा है।`
        );
        if (stateRef.current.settings.autoSpeak && !stateRef.current.settings.silentMode) {
          speakText({
            text: msgText,
            language: stateRef.current.settings.language,
            voiceEngine: stateRef.current.settings.voiceEngine,
            geminiVoice: stateRef.current.settings.geminiVoice,
            personality: stateRef.current.settings.personality,
            speakingRate: stateRef.current.settings.speakingRate,
            offlineOnly: stateRef.current.settings.offlineOnly,
          });
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Countdown Timer tick
  useEffect(() => {
    if (timerEndMs === null) {
      setTimerRemainingSec(null);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((timerEndMs - Date.now()) / 1000));
      setTimerRemainingSec(rem);
      if (rem === 0) {
        setTimerEndMs(null);
        setTimerRemainingSec(null);
        playChime('alert');
        const doneText = localized(
          stateRef.current.settings.language,
          `${stateRef.current.settings.ownerName}, your ${timerLabel} is complete!`,
          `${stateRef.current.settings.ownerName}, तुमचा टाइमर पूर्ण झाला आहे!`,
          `${stateRef.current.settings.ownerName}, आपका टाइमर पूरा हो गया है!`
        );
        setMessages((prev) => [
          ...prev,
          {
            id: createId('msg'),
            role: 'friday',
            text: doneText,
            timestamp: Date.now(),
            engine: 'offline',
          },
        ]);
        if (stateRef.current.settings.autoSpeak && !stateRef.current.settings.silentMode) {
          speakText({
            text: doneText,
            language: stateRef.current.settings.language,
            voiceEngine: stateRef.current.settings.voiceEngine,
            geminiVoice: stateRef.current.settings.geminiVoice,
            personality: stateRef.current.settings.personality,
            speakingRate: stateRef.current.settings.speakingRate,
            offlineOnly: stateRef.current.settings.offlineOnly,
          });
        }
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [timerEndMs, timerLabel]);

  // Stopwatch tick
  useEffect(() => {
    if (!stopwatchRunning) {
      stopwatchStartRef.current = null;
      return;
    }
    if (stopwatchStartRef.current === null) {
      stopwatchStartRef.current = performance.now() - stopwatchElapsedMs;
    }
    const id = setInterval(() => {
      if (stopwatchStartRef.current !== null) {
        setStopwatchElapsedMs(performance.now() - stopwatchStartRef.current);
      }
    }, 100);
    return () => clearInterval(id);
  }, [stopwatchRunning]);

  const updateSettings = useCallback((partial: Partial<FridaySettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const speakReply = useCallback((text: string) => {
    const s = stateRef.current.settings;
    if (s.silentMode) return;
    speakText({
      text,
      language: s.language,
      voiceEngine: s.voiceEngine,
      geminiVoice: s.geminiVoice,
      personality: s.personality,
      speakingRate: s.speakingRate,
      offlineOnly: s.offlineOnly,
      onStart: () => setStatus('speaking'),
      onEnd: () => setStatus((cur) => (cur === 'speaking' ? 'ready' : cur)),
    });
  }, []);

  const stopAll = useCallback(() => {
    recognitionRef.current?.abort();
    stopAllSpeech();
    setInterimTranscript('');
    setStatus('ready');
    setStatusNote('');
  }, []);

  const applyRoutine = useCallback((routineId: RoutineDefinition['id']) => {
    if (routineId === 'good_morning') {
      setDevices((prev) =>
        prev.map((d) =>
          d.type === 'curtains'
            ? { ...d, isOn: true }
            : d.id === 'dev_living_light'
            ? { ...d, isOn: true, level: 85 }
            : d
        )
      );
    } else if (routineId === 'good_night') {
      setDevices((prev) =>
        prev.map((d) =>
          d.type === 'light' || d.type === 'tv' || d.type === 'curtains'
            ? { ...d, isOn: false }
            : d.type === 'lock'
            ? { ...d, isOn: true }
            : d
        )
      );
    } else if (routineId === 'study_mode') {
      setDevices((prev) =>
        prev.map((d) =>
          d.type === 'plug'
            ? { ...d, isOn: true }
            : d.id === 'dev_living_light'
            ? { ...d, isOn: true, level: 95 }
            : d.type === 'tv'
            ? { ...d, isOn: false }
            : d
        )
      );
      setTimerLabel('Study focus (25 min)');
      setTimerEndMs(Date.now() + 25 * 60 * 1000);
    } else if (routineId === 'driving_mode') {
      updateSettings({ autoSpeak: true, silentMode: false });
    } else if (routineId === 'movie_mode') {
      setDevices((prev) =>
        prev.map((d) =>
          d.id === 'dev_living_light'
            ? { ...d, isOn: true, level: 20 }
            : d.type === 'tv'
            ? { ...d, isOn: true }
            : d.type === 'curtains'
            ? { ...d, isOn: false }
            : d
        )
      );
    }
  }, [updateSettings]);

  const applyServerActions = useCallback(
    async (actions: FridayActionPayload[]) => {
      const executed: string[] = [];
      const links: LinkAction[] = [];
      let confirmation: PendingConfirmation | undefined;
      let weatherCity: string | undefined;

      for (const action of actions) {
        const a = action.args ?? {};
        switch (action.type) {
          case 'set_alarm': {
            const time = typeof a.time === 'string' ? a.time : '07:00';
            const label = typeof a.label === 'string' ? a.label : 'FRIDAY Alarm';
            const repeat =
              a.repeat === 'daily' || a.repeat === 'weekdays' || a.repeat === 'weekends'
                ? a.repeat
                : 'once';
            setAlarms((prev) => [
              { id: createId('alm'), time, label, repeat, enabled: true, createdAt: Date.now() },
              ...prev,
            ]);
            executed.push(`Alarm: ${formatTime12h(time)}`);
            break;
          }
          case 'start_timer': {
            const sec = Number(a.seconds);
            if (Number.isFinite(sec) && sec > 0 && sec <= 86400) {
              const label = typeof a.label === 'string' ? a.label : 'Timer';
              setTimerLabel(label);
              setTimerEndMs(Date.now() + Math.round(sec) * 1000);
              executed.push(`Timer: ${Math.round(sec)}s`);
            }
            break;
          }
          case 'create_note': {
            const content = typeof a.content === 'string' ? a.content : '';
            if (content) {
              const title = typeof a.title === 'string' && a.title ? a.title : content.slice(0, 32);
              const category =
                a.category === 'shopping' || a.category === 'study' || a.category === 'idea'
                  ? a.category
                  : 'general';
              const now = Date.now();
              setNotes((prev) => [
                { id: createId('note'), title, content, category, createdAt: now, updatedAt: now },
                ...prev,
              ]);
              executed.push(`Note saved: ${title}`);
            }
            break;
          }
          case 'add_reminder': {
            const text = typeof a.text === 'string' ? a.text : '';
            if (text) {
              setReminders((prev) => [
                {
                  id: createId('rem'),
                  text,
                  dueAt: typeof a.dueAt === 'string' ? a.dueAt : undefined,
                  contextTag: typeof a.contextTag === 'string' ? a.contextTag : 'time',
                  completed: false,
                  createdAt: Date.now(),
                },
                ...prev,
              ]);
              executed.push('Reminder saved');
            }
            break;
          }
          case 'create_calendar_event': {
            const title = typeof a.title === 'string' ? a.title : '';
            const date = typeof a.date === 'string' ? a.date : new Date().toISOString().slice(0, 10);
            const time = typeof a.time === 'string' ? a.time : '11:00';
            if (title) {
              setEvents((prev) =>
                [
                  ...prev,
                  {
                    id: createId('evt'),
                    title,
                    date,
                    time,
                    notes: typeof a.notes === 'string' ? a.notes : undefined,
                    createdAt: Date.now(),
                  },
                ].sort((x, y) => `${x.date} ${x.time}`.localeCompare(`${y.date} ${y.time}`))
              );
              executed.push(`Event: ${title}`);
            }
            break;
          }
          case 'save_memory': {
            const key = typeof a.key === 'string' ? a.key : '';
            const value = typeof a.value === 'string' ? a.value : '';
            if (key && value && stateRef.current.settings.longTermMemoryEnabled && !stateRef.current.settings.privateMode) {
              const cat =
                a.category === 'preference' ||
                a.category === 'relationship' ||
                a.category === 'task'
                  ? a.category
                  : 'personal';
              setMemories((prev) => [
                { id: createId('mem'), key, value, category: cat, createdAt: Date.now() },
                ...prev.filter((m) => m.key.toLowerCase() !== key.toLowerCase()),
              ]);
              executed.push(`Memory: ${key}`);
            }
            break;
          }
          case 'get_weather': {
            weatherCity = typeof a.city === 'string' ? a.city : stateRef.current.settings.defaultCity;
            break;
          }
          case 'trigger_routine': {
            const id = a.routineId as RoutineDefinition['id'];
            if (
              id === 'good_morning' ||
              id === 'good_night' ||
              id === 'study_mode' ||
              id === 'driving_mode' ||
              id === 'movie_mode'
            ) {
              applyRoutine(id);
              executed.push(`Routine: ${id.replace('_', ' ')}`);
              if (id === 'good_morning') weatherCity = stateRef.current.settings.defaultCity;
              if (id === 'driving_mode') links.push({ label: 'Google Maps', url: 'https://maps.google.com' });
            }
            break;
          }
          case 'control_smart_device': {
            const type = a.deviceType as SmartDevice['type'];
            const isOn = Boolean(a.isOn);
            const room = typeof a.room === 'string' ? a.room.toLowerCase() : '';
            const level = typeof a.level === 'number' ? a.level : undefined;
            if (type === 'lock' && !isOn) {
              confirmation = {
                id: createId('cfm'),
                title: 'Unlock Front Door',
                description: 'High-risk security action. Confirm explicitly to unlock.',
                risk: 'high',
                actionType: 'door_unlock',
              };
            } else {
              setDevices((prev) =>
                prev.map((d) => {
                  const matchesType = d.type === type;
                  const matchesRoom = !room || d.room.toLowerCase().includes(room);
                  if (matchesType && matchesRoom) {
                    return { ...d, isOn, level: level ?? d.level };
                  }
                  return d;
                })
              );
              executed.push(`Device: ${type} ${isOn ? 'ON' : 'OFF'}`);
            }
            break;
          }
          case 'open_link': {
            if (typeof a.url === 'string' && a.url.startsWith('https://')) {
              links.push({
                label: typeof a.label === 'string' ? a.label : 'Open Link',
                url: a.url,
              });
            }
            break;
          }
          case 'request_security_confirmation': {
            confirmation = {
              id: createId('cfm'),
              title: typeof a.title === 'string' ? a.title : 'Confirm Action',
              description: typeof a.description === 'string' ? a.description : 'Please confirm before continuing.',
              risk: a.risk === 'high' ? 'high' : 'medium',
              actionType:
                a.actionType === 'call' ||
                a.actionType === 'message' ||
                a.actionType === 'payment' ||
                a.actionType === 'door_unlock' ||
                a.actionType === 'delete_data' ||
                a.actionType === 'email'
                  ? a.actionType
                  : 'message',
            };
            break;
          }
        }
      }

      return { executed, links, confirmation, weatherCity };
    },
    [applyRoutine]
  );

  const handleSend = useCallback(
    async (rawText: string, fileOverride?: typeof attachment) => {
      const text = rawText.trim();
      const activeAttachment = fileOverride !== undefined ? fileOverride : attachment;
      if (!text && !activeAttachment) return;

      stopAllSpeech();
      setActiveTab('assistant');
      setInputValue('');
      setAttachment(null);
      setStatusNote('');

      const userMsg: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        text: text || `Analyze ${activeAttachment?.name || 'attachment'}`,
        timestamp: Date.now(),
        attachmentName: activeAttachment?.name,
        attachmentPreview: activeAttachment?.preview,
      };
      setMessages((prev) => [...prev, userMsg]);
      setStatus('thinking');

      const cur = stateRef.current;

      // 1. Offline Fast-Path (only when there is no image/document attachment)
      if (!activeAttachment && text) {
        const offline = await runOfflineCommand(text, {
          settings: cur.settings,
          notes: cur.notes,
          alarms: cur.alarms,
          reminders: cur.reminders,
          memories: cur.memories,
          devices: cur.devices,
          timerRemainingSec: cur.timerRemainingSec,
          stopwatchElapsedSec: cur.stopwatchElapsedMs / 1000,
          stopwatchRunning: cur.stopwatchRunning,
        });

        if (offline) {
          if (offline.mutations) {
            const m = offline.mutations;
            if (m.ownerName) updateSettings({ ownerName: m.ownerName });
            if (m.privateMode !== undefined) updateSettings({ privateMode: m.privateMode });
            if (m.longTermMemoryEnabled !== undefined)
              updateSettings({ longTermMemoryEnabled: m.longTermMemoryEnabled });
            if (m.newNote) setNotes((prev) => [m.newNote!, ...prev]);
            if (m.newAlarm) setAlarms((prev) => [m.newAlarm!, ...prev]);
            if (m.newReminder) setReminders((prev) => [m.newReminder!, ...prev]);
            if (m.newMemory)
              setMemories((prev) => [
                m.newMemory!,
                ...prev.filter((x) => x.key.toLowerCase() !== m.newMemory!.key.toLowerCase()),
              ]);
            if (m.startTimerSec) {
              setTimerLabel(m.timerLabel || 'Timer');
              setTimerEndMs(Date.now() + m.startTimerSec * 1000);
            }
            if (m.cancelTimer) {
              setTimerEndMs(null);
              setTimerRemainingSec(null);
            }
            if (m.stopwatchAction === 'start') setStopwatchRunning(true);
            if (m.stopwatchAction === 'pause') setStopwatchRunning(false);
            if (m.stopwatchAction === 'reset') {
              setStopwatchRunning(false);
              setStopwatchElapsedMs(0);
              stopwatchStartRef.current = null;
            }
            if (m.triggerRoutine) applyRoutine(m.triggerRoutine);
            if (m.toggleDevice) {
              const td = m.toggleDevice;
              setDevices((prev) =>
                prev.map((d) => {
                  const typeMatch = d.type === td.type;
                  const roomMatch = !td.room || d.room.toLowerCase().includes(td.room);
                  if (typeMatch && roomMatch) {
                    return { ...d, isOn: td.isOn, level: td.level ?? d.level };
                  }
                  return d;
                })
              );
            }
            if (m.clearChat) {
              setMessages([buildWelcomeMessage(cur.settings)]);
              setStatus('ready');
              if (cur.settings.autoSpeak) speakReply(offline.reply);
              return;
            }
          }

          let weatherData;
          let finalReply = offline.reply;
          let engine: ChatMessage['engine'] = 'offline';
          if (offline.weatherCity) {
            try {
              weatherData = await fetchWeatherForCity(offline.weatherCity, cur.settings.language);
              finalReply = formatWeatherReply(weatherData, cur.settings.language);
              engine = 'weather';
            } catch (err) {
              finalReply =
                err instanceof Error
                  ? err.message
                  : 'Weather service unavailable. Check your internet connection.';
            }
          }

          const botMsg: ChatMessage = {
            id: createId('msg'),
            role: 'friday',
            text: finalReply,
            timestamp: Date.now(),
            engine,
            weather: weatherData,
            links: offline.links,
            confirmation: offline.confirmation,
            executedActions: offline.executedActions,
          };
          setMessages((prev) => [...prev, botMsg]);
          if (cur.settings.autoSpeak && !cur.settings.silentMode) {
            speakReply(finalReply);
          } else {
            setStatus('ready');
          }
          return;
        }
      }

      // 2. If offline-only mode or disconnected, give honest helpful reply
      if (cur.settings.offlineOnly || !cur.isOnline) {
        const offlineMsg = localized(
          cur.settings.language,
          'You are currently in offline mode. Try time, date, calculator, unit conversions, notes, alarms, timers, stopwatch, routines, or say "Help".',
          'सध्या ऑफलाइन मोड सुरू आहे. वेळ, तारीख, गणना, अलार्म, टाइमर, नोट्स किंवा "मदत" वापरून पहा.',
          'अभी ऑफलाइन मोड चालू है। समय, तारीख, गणना, अलार्म, टाइमर, नोट्स या "मदद" आज़माएँ।'
        );
        setMessages((prev) => [
          ...prev,
          { id: createId('msg'), role: 'friday', text: offlineMsg, timestamp: Date.now(), engine: 'offline' },
        ]);
        if (cur.settings.autoSpeak && !cur.settings.silentMode) speakReply(offlineMsg);
        else setStatus('ready');
        return;
      }

      // 3. Online Cloud AI (Gemini Helium with Google Search grounding & custom tool calls)
      try {
        const contextSummary = [
          `Alarms (${cur.alarms.filter((a) => a.enabled).length} enabled): ${cur.alarms
            .slice(0, 5)
            .map((a) => `${a.time} ${a.label}`)
            .join(', ')}`,
          `Notes (${cur.notes.length}): ${cur.notes
            .slice(0, 5)
            .map((n) => n.title)
            .join(', ')}`,
          `Reminders (${cur.reminders.filter((r) => !r.completed).length} pending): ${cur.reminders
            .filter((r) => !r.completed)
            .slice(0, 5)
            .map((r) => r.text)
            .join(', ')}`,
          `Upcoming events (${cur.events.length}): ${cur.events
            .slice(0, 5)
            .map((e) => `${e.date} ${e.time} ${e.title}`)
            .join(', ')}`,
          `Default city: ${cur.settings.defaultCity}`,
        ].join('\n');

        const response = await fetch('/api/friday', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            language: cur.settings.language,
            personality: cur.settings.personality,
            ownerName: cur.settings.ownerName,
            history: cur.messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            memories: cur.settings.longTermMemoryEnabled ? cur.memories : [],
            contextSummary,
            attachment: activeAttachment
              ? {
                  name: activeAttachment.name,
                  mimeType: activeAttachment.mimeType,
                  data: activeAttachment.data,
                }
              : undefined,
          }),
        });

        const payload = (await response.json()) as {
          reply?: string;
          actions?: FridayActionPayload[];
          sources?: SourceCitation[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error || 'Cloud AI request failed.');
        }

        const actionEffects = await applyServerActions(payload.actions ?? []);
        let weatherData;
        if (actionEffects.weatherCity) {
          try {
            weatherData = await fetchWeatherForCity(actionEffects.weatherCity, cur.settings.language);
          } catch {
            // Keep AI text even if weather lookup fails
          }
        }

        const replyText = payload.reply || 'Done.';
        const botMsg: ChatMessage = {
          id: createId('msg'),
          role: 'friday',
          text: replyText,
          timestamp: Date.now(),
          engine: 'online',
          sources: payload.sources,
          weather: weatherData,
          links: actionEffects.links.length > 0 ? actionEffects.links : undefined,
          confirmation: actionEffects.confirmation,
          executedActions: actionEffects.executed.length > 0 ? actionEffects.executed : undefined,
        };
        setMessages((prev) => [...prev, botMsg]);

        if (cur.settings.autoSpeak && !cur.settings.silentMode) {
          speakReply(replyText);
        } else {
          setStatus('ready');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Cloud AI.';
        setStatus('error');
        setStatusNote(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: createId('msg'),
            role: 'friday',
            text: msg,
            timestamp: Date.now(),
            isError: true,
          },
        ]);
        setTimeout(() => setStatus((s) => (s === 'error' ? 'ready' : s)), 2600);
      }
    },
    [applyRoutine, applyServerActions, attachment, speakReply, updateSettings]
  );

  const toggleVoiceCapture = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionCtor();
    if (!RecognitionCtor) {
      setStatusNote('Speech recognition is not supported in this browser. Use text input below.');
      return;
    }

    if (status === 'listening') {
      recognitionRef.current?.stop();
      setStatus('ready');
      return;
    }

    stopAllSpeech();
    setStatusNote('');
    setInterimTranscript('');

    const rec = new RecognitionCtor();
    rec.lang = settings.language;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalTranscript = '';

    rec.onstart = () => {
      playChime('wake');
      setStatus('listening');
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      setInterimTranscript((finalTranscript + interim).trim());
    };

    rec.onerror = (event) => {
      setInterimTranscript('');
      setStatus('ready');
      if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setStatusNote(`Microphone issue: ${event.error}. Check permissions or type below.`);
      }
    };

    rec.onend = () => {
      recognitionRef.current = null;
      const captured = finalTranscript.trim();
      setInterimTranscript('');
      if (captured) {
        handleSend(captured);
      } else {
        setStatus((s) => (s === 'listening' ? 'ready' : s));
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setStatus('ready');
      setStatusNote('Could not start microphone.');
    }
  }, [handleSend, settings.language, status]);

  // Optional active-tab hands-free Wake Word listening ("Hey Friday" / "Friday")
  useEffect(() => {
    const RecognitionCtor = getSpeechRecognitionCtor();
    if (!settings.wakeWordEnabled || !RecognitionCtor || status !== 'ready') {
      wakeRecRef.current?.abort();
      wakeRecRef.current = null;
      return;
    }

    let stopped = false;
    const wakeRec = new RecognitionCtor();
    wakeRec.lang = settings.language;
    wakeRec.continuous = true;
    wakeRec.interimResults = true;
    wakeRec.maxAlternatives = 1;

    wakeRec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const phrase = ev.results[i][0].transcript.toLowerCase();
        if (/(hey friday|friday|फ्रायडे|फ्राइडे)/i.test(phrase) && ev.results[i].isFinal) {
          const afterWake = phrase
            .replace(/.*?(?:hey\s+)?(?:friday|फ्रायडे|फ्राइडे)[,\s]*/i, '')
            .trim();
          wakeRec.abort();
          if (afterWake.length > 2) {
            handleSend(afterWake);
          } else {
            toggleVoiceCapture();
          }
          break;
        }
      }
    };

    wakeRec.onend = () => {
      if (!stopped && stateRef.current.settings.wakeWordEnabled && status === 'ready') {
        setTimeout(() => {
          if (!stopped) {
            try {
              wakeRec.start();
            } catch {
              // Browser throttled restart
            }
          }
        }, 450);
      }
    };

    wakeRec.onerror = () => {
      // Quietly avoid error spam in wake mode
    };

    wakeRecRef.current = wakeRec;
    try {
      wakeRec.start();
    } catch {
      // Requires user gesture on some browsers
    }

    return () => {
      stopped = true;
      wakeRec.abort();
      wakeRecRef.current = null;
    };
  }, [settings.wakeWordEnabled, settings.language, status, handleSend, toggleVoiceCapture]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setStatusNote('Please select a file smaller than 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : '';
      setAttachment({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        data: base64,
        preview: file.type.startsWith('image/') ? result : undefined,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConfirmAction = useCallback((messageId: string, confirmed: boolean) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId || !m.confirmation) return m;
        const c = m.confirmation;
        if (confirmed && c.actionType === 'door_unlock') {
          setDevices((devs) =>
            devs.map((d) => (d.type === 'lock' ? { ...d, isOn: false } : d))
          );
        }
        return {
          ...m,
          confirmation: { ...c, resolved: confirmed ? 'confirmed' : 'cancelled' },
        };
      })
    );
    playChime(confirmed ? 'confirm' : 'wake');
  }, []);

  const handleToggleDevice = useCallback((device: SmartDevice) => {
    if (device.highRisk && device.isOn) {
      // Require explicit confirmation before unlocking front door
      setActiveTab('assistant');
      setMessages((prev) => [
        ...prev,
        {
          id: createId('msg'),
          role: 'friday',
          timestamp: Date.now(),
          engine: 'offline',
          text: 'Unlocking the front door is a high-risk action. Please confirm below.',
          confirmation: {
            id: createId('cfm'),
            title: `Unlock ${device.name}`,
            description: 'Security confirmation required to unlock your entrance smart lock.',
            risk: 'high',
            actionType: 'door_unlock',
          },
        },
      ]);
      return;
    }
    setDevices((prev) =>
      prev.map((d) => (d.id === device.id ? { ...d, isOn: !d.isOn } : d))
    );
  }, []);

  const handleRunRoutine = useCallback(
    (routineId: RoutineDefinition['id']) => {
      const cmdMap: Record<RoutineDefinition['id'], string> = {
        good_morning: 'Good Morning',
        good_night: 'Good Night',
        study_mode: 'Study Mode',
        driving_mode: 'Driving Mode',
        movie_mode: 'Movie Mode',
      };
      handleSend(cmdMap[routineId]);
    },
    [handleSend]
  );

  const handleClearAllData = useCallback(() => {
    clearAllFridayData();
    const fresh = loadSettings();
    setSettings(fresh);
    setNotes([]);
    setAlarms([]);
    setReminders([]);
    setEvents([]);
    setMemories([]);
    setDevices(INITIAL_DEVICES);
    setMessages([buildWelcomeMessage(fresh)]);
  }, []);

  const statusText =
    status === 'listening'
      ? localized(settings.language, 'Listening...', 'ऐकत आहे...', 'सुन रही हूँ...')
      : status === 'thinking'
      ? localized(settings.language, 'Thinking...', 'विचार करत आहे...', 'सोच रही हूँ...')
      : status === 'speaking'
      ? localized(settings.language, 'Speaking...', 'बोलत आहे...', 'बोल रही हूँ...')
      : status === 'error'
      ? localized(settings.language, 'Attention needed', 'त्रुटी आली', 'समस्या आई')
      : localized(
          settings.language,
          `Ready, ${settings.ownerName}`,
          `तयार आहे, ${settings.ownerName}`,
          `तैयार हूँ, ${settings.ownerName}`
        );

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof Home }> = [
    { id: 'assistant', label: 'Assistant', icon: MessageSquare },
    { id: 'workspace', label: 'Workspace', icon: LayoutList },
    { id: 'memory', label: 'Memory', icon: Brain },
    { id: 'routines', label: 'Routines', icon: SlidersHorizontal },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const quickCommands = getQuickCommands(settings.language);
  const formattedClock = clockNow.toLocaleTimeString(settings.language, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
  const formattedDate = clockNow.toLocaleDateString(settings.language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#05080f] text-slate-100 relative overflow-x-hidden">
      {/* Subtle atmospheric radial glow behind the canvas */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          background:
            status === 'listening'
              ? 'radial-gradient(600px circle at 25% 22%, rgba(168,85,247,0.14), transparent 65%)'
              : 'radial-gradient(640px circle at 25% 20%, rgba(0,216,245,0.10), transparent 65%)',
        }}
      />

      {/* Top Navigation Bar — clean 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#05080f]/85 backdrop-blur-md border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className="font-display text-lg font-bold tracking-[0.26em] text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
          >
            FRIDAY
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'text-white border-cyan-400'
                    : 'border-transparent hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={status === 'speaking' || status === 'listening' ? stopAll : toggleVoiceCapture}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                status === 'listening'
                  ? 'bg-purple-500 text-white hover:bg-purple-400'
                  : status === 'speaking'
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
              }`}
            >
              {status === 'listening' || status === 'speaking' ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  Speak
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Non-intrusive offline connectivity banner */}
      {!isOnline && (
        <div className="relative z-40 bg-amber-500/15 border-b border-amber-400/30 px-4 py-2 text-center">
          <p className="text-xs font-medium text-amber-200">
            {localized(
              settings.language,
              'Offline mode — local commands, notes, alarms, and timers remain available.',
              'ऑफलाइन मोड — स्थानिक कमांड्स, नोट्स, अलार्म आणि टाइमर सुरू राहतील.',
              'ऑफलाइन मोड — लोकल कमांड, नोट्स, अलार्म और टाइमर काम करते रहेंगे।'
            )}
          </p>
        </div>
      )}

      {/* Ringing alarm alert bar */}
      {ringingAlarm && (
        <div className="relative z-40 bg-cyan-500/15 border-b border-cyan-400/35 px-4 py-3">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-cyan-100">
              Alarm ringing: {formatTime12h(ringingAlarm.time)} — {ringingAlarm.label}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const snooze = new Date(Date.now() + 5 * 60 * 1000);
                  const hhmm = `${String(snooze.getHours()).padStart(2, '0')}:${String(
                    snooze.getMinutes()
                  ).padStart(2, '0')}`;
                  setAlarms((prev) => [
                    {
                      id: createId('alm'),
                      time: hhmm,
                      label: `${ringingAlarm.label} (Snooze)`,
                      repeat: 'once',
                      enabled: true,
                      createdAt: Date.now(),
                    },
                    ...prev,
                  ]);
                  setRingingAlarm(null);
                  stopAllSpeech();
                }}
                className="min-h-[36px] px-3 rounded-lg border border-cyan-300/40 text-xs font-medium text-cyan-100 hover:bg-cyan-500/20 cursor-pointer"
              >
                Snooze 5 min
              </button>
              <button
                type="button"
                onClick={() => {
                  setRingingAlarm(null);
                  stopAllSpeech();
                }}
                className="min-h-[36px] px-3.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 flex-1 pb-20 md:pb-6">
        {activeTab === 'assistant' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 lg:py-8 grid lg:grid-cols-12 gap-6 lg:gap-8 lg:min-h-[calc(100vh-4.5rem)] items-start">
            {/* Left Stage: Voice Orb + Live Identity & Controls */}
            <section className="lg:col-span-5 flex flex-col items-center text-center lg:sticky lg:top-24 pt-2 lg:pt-6 space-y-5">
              {/* Quiet unboxed time, date, mode & battery line */}
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400 tabular-nums">
                <span className="font-mono text-slate-200">{formattedClock}</span>
                <span aria-hidden="true">·</span>
                <span>{formattedDate}</span>
                {batteryLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Battery {batteryLabel}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{settings.offlineOnly || !isOnline ? 'Offline' : 'Hybrid AI'}</span>
              </div>

              <FridayOrb
                status={status}
                onClick={status === 'speaking' ? stopAll : toggleVoiceCapture}
              />

              <div className="space-y-1.5 max-w-sm">
                <p
                  className={`text-sm font-medium transition-colors ${
                    status === 'listening'
                      ? 'text-purple-300'
                      : status === 'error'
                      ? 'text-rose-300'
                      : 'text-cyan-300'
                  }`}
                >
                  {statusText}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight text-balance">
                  {getGreeting(settings.language, settings.ownerName)}
                </h1>
                {interimTranscript ? (
                  <p className="text-sm text-purple-200/90 pt-1 italic">
                    “{interimTranscript}”
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-slate-400">
                    {settings.privateMode
                      ? 'Private mode active — nothing saved.'
                      : 'Tap the orb to speak in English, Marathi, or Hindi.'}
                  </p>
                )}
                {statusNote && (
                  <p className="text-xs text-amber-300 pt-1">{statusNote}</p>
                )}
              </div>

              {/* Language selector segmented control */}
              <div
                className="inline-flex items-center gap-1 p-1 bg-[#0b1220] border border-white/[0.08] rounded-xl"
                role="group"
                aria-label="Language"
              >
                {(
                  [
                    { code: 'en-IN', label: 'English' },
                    { code: 'mr-IN', label: 'मराठी' },
                    { code: 'hi-IN', label: 'हिंदी' },
                  ] as Array<{ code: LanguageCode; label: string }>
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => updateSettings({ language: item.code })}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      settings.language === item.code
                        ? 'bg-cyan-500/20 text-cyan-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Primary voice controls */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={toggleVoiceCapture}
                  disabled={!speechSupported}
                  className={`min-h-[46px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    status === 'listening'
                      ? 'bg-purple-500 text-white hover:bg-purple-400'
                      : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                  }`}
                >
                  {status === 'listening' ? (
                    <>
                      <MicOff className="w-4 h-4" />
                      Stop Listening
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      Talk to Friday
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => updateSettings({ silentMode: !settings.silentMode })}
                  aria-label="Toggle silent mode"
                  className={`min-h-[46px] px-4 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    settings.silentMode
                      ? 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                      : 'border-white/12 bg-[#0b1220] text-slate-300 hover:text-white'
                  }`}
                >
                  <VolumeX className="w-4 h-4" />
                  {settings.silentMode ? 'Muted' : 'Mute'}
                </button>

                <PWAInstallButton language={settings.language} variant="compact" />
              </div>

              {/* Active timer live readout */}
              {timerRemainingSec !== null && (
                <div className="w-full max-w-xs bg-[#0b1220] border border-cyan-400/25 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-left">
                    <Timer className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div>
                      <p className="font-mono text-lg font-semibold text-white tabular-nums leading-none">
                        {Math.floor(timerRemainingSec / 60)}:
                        {String(timerRemainingSec % 60).padStart(2, '0')}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">{timerLabel}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerEndMs(null);
                      setTimerRemainingSec(null);
                    }}
                    className="text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </section>

            {/* Right Stage: Conversation Stream + Composer */}
            <section className="lg:col-span-7 flex flex-col bg-[#080f1c] border border-white/[0.08] rounded-3xl overflow-hidden lg:h-[calc(100vh-7.5rem)] min-h-[480px]">
              {/* Subtle quick command strip */}
              <div className="px-4 py-3 border-b border-white/[0.07] flex items-center gap-2 overflow-x-auto shrink-0">
                {quickCommands.map((qc) => (
                  <button
                    key={qc.label}
                    type="button"
                    onClick={() => handleSend(qc.command)}
                    className="min-h-[34px] px-3 rounded-lg bg-white/[0.04] hover:bg-cyan-500/15 border border-white/[0.08] hover:border-cyan-400/30 text-xs text-slate-300 hover:text-cyan-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {qc.label}
                  </button>
                ))}
              </div>

              {/* Scrollable chat feed */}
              <div
                className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4"
                aria-live="polite"
              >
                {messages.map((msg) => (
                  <ChatMessageItem
                    key={msg.id}
                    message={msg}
                    onSpeak={speakReply}
                    onConfirmAction={handleConfirmAction}
                  />
                ))}

                {status === 'thinking' && (
                  <div className="flex items-start">
                    <div className="rounded-2xl px-4 py-3 bg-[#0d1626] border border-white/[0.08] text-sm text-cyan-300">
                      Thinking...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Pending image/document attachment bar */}
              {attachment && (
                <div className="px-4 py-2 border-t border-white/[0.07] bg-[#0b1220] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {attachment.preview && (
                      <img
                        src={attachment.preview}
                        alt={attachment.name}
                        className="w-9 h-9 rounded-lg object-cover border border-white/10"
                      />
                    )}
                    <p className="text-xs text-slate-200 truncate">{attachment.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Remove attachment"
                    className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Persistent input composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend(inputValue);
                }}
                className="p-3 sm:p-4 border-t border-white/[0.07] bg-[#070d18] flex items-center gap-2 shrink-0"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach image or document"
                  className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:text-cyan-300 hover:border-cyan-400/30 transition-colors cursor-pointer shrink-0"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={localized(
                    settings.language,
                    'Ask Friday anything...',
                    'Friday ला काहीही विचारा...',
                    'Friday से कुछ भी पूछें...'
                  )}
                  aria-label="Ask Friday anything"
                  className="flex-1 min-w-0 min-h-[46px] rounded-xl bg-[#0d1626] border border-white/10 px-4 text-[15px] text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() && !attachment}
                  aria-label="Send message"
                  className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </section>
          </div>
        )}

        {activeTab === 'workspace' && (
          <WorkspaceView
            alarms={alarms}
            onSetAlarms={setAlarms}
            notes={notes}
            onSetNotes={setNotes}
            reminders={reminders}
            onSetReminders={setReminders}
            events={events}
            onSetEvents={setEvents}
            timerRemainingSec={timerRemainingSec}
            timerLabel={timerLabel}
            onStartTimer={(sec, label) => {
              setTimerLabel(label);
              setTimerEndMs(Date.now() + sec * 1000);
            }}
            onCancelTimer={() => {
              setTimerEndMs(null);
              setTimerRemainingSec(null);
            }}
            stopwatchElapsedSec={stopwatchElapsedMs / 1000}
            stopwatchRunning={stopwatchRunning}
            onStopwatchToggle={() => setStopwatchRunning((r) => !r)}
            onStopwatchReset={() => {
              setStopwatchRunning(false);
              setStopwatchElapsedMs(0);
              stopwatchStartRef.current = null;
            }}
          />
        )}

        {activeTab === 'memory' && (
          <MemoryView
            memories={memories}
            onSetMemories={setMemories}
            settings={settings}
            onUpdateSettings={updateSettings}
            onClearConversation={() => setMessages([buildWelcomeMessage(settings)])}
          />
        )}

        {activeTab === 'routines' && (
          <RoutinesView
            language={settings.language}
            devices={devices}
            onToggleDevice={handleToggleDevice}
            onUpdateDeviceLevel={(id, level) =>
              setDevices((prev) => prev.map((d) => (d.id === id ? { ...d, level } : d)))
            }
            onRunRoutine={handleRunRoutine}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            onTestVoice={() =>
              speakReply(
                localized(
                  settings.language,
                  `Hello ${settings.ownerName}, I am Friday. How can I help you today?`,
                  `नमस्कार ${settings.ownerName}, मी फ्रायडे आहे. आज मी तुमची काय मदत करू?`,
                  `नमस्ते ${settings.ownerName}, मैं फ्राइडे हूँ। आज मैं आपकी क्या मदद करूँ?`
                )
              )
            }
            onClearAllData={handleClearAllData}
            hasServerAi={hasServerAi}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar — compact ergonomic thumb zone */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#05080f]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5"
        aria-label="Primary navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
                active ? 'text-cyan-300' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
