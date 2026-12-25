import type {
  FridaySettings,
  RoutineDefinition,
  SmartDevice,
  LanguageCode,
} from '../types/friday';

export const DEFAULT_SETTINGS: FridaySettings = {
  ownerName: 'Boss',
  language: 'en-IN',
  personality: 'friendly',
  voiceEngine: 'gemini',
  geminiVoice: 'Kore',
  speakingRate: 1.0,
  autoSpeak: true,
  silentMode: false,
  offlineOnly: false,
  wakeWordEnabled: false,
  longTermMemoryEnabled: true,
  privateMode: false,
  defaultCity: 'Pune',
};

export const INITIAL_DEVICES: SmartDevice[] = [
  {
    id: 'dev_bedroom_light',
    name: 'Bedroom Lights',
    nameMr: 'बेडरूमचे दिवे',
    nameHi: 'बेडरूम की लाइट्स',
    room: 'Bedroom',
    type: 'light',
    isOn: false,
    level: 75,
  },
  {
    id: 'dev_living_light',
    name: 'Living Room Lights',
    nameMr: 'हॉलचे दिवे',
    nameHi: 'लिविंग रूम की लाइट्स',
    room: 'Living Room',
    type: 'light',
    isOn: true,
    level: 85,
  },
  {
    id: 'dev_fan',
    name: 'Ceiling Fan',
    nameMr: 'पंखा',
    nameHi: 'सीलिंग फैन',
    room: 'Bedroom',
    type: 'fan',
    isOn: false,
    level: 3,
  },
  {
    id: 'dev_ac',
    name: 'Air Conditioner',
    nameMr: 'एसी (AC)',
    nameHi: 'एयर कंडीशनर',
    room: 'Bedroom',
    type: 'ac',
    isOn: false,
    level: 24,
  },
  {
    id: 'dev_tv',
    name: 'Smart TV',
    nameMr: 'स्मार्ट टीव्ही',
    nameHi: 'स्मार्ट टीवी',
    room: 'Living Room',
    type: 'tv',
    isOn: false,
  },
  {
    id: 'dev_curtains',
    name: 'Smart Curtains',
    nameMr: 'पडदे',
    nameHi: 'स्मार्ट पर्दे',
    room: 'Living Room',
    type: 'curtains',
    isOn: false,
  },
  {
    id: 'dev_plug',
    name: 'Desk Charger Plug',
    nameMr: 'डेस्क चार्जर प्लग',
    nameHi: 'डेस्क चार्जर प्लग',
    room: 'Study',
    type: 'plug',
    isOn: true,
  },
  {
    id: 'dev_door_lock',
    name: 'Front Door Lock',
    nameMr: 'मुख्य दरवाजा लॉक',
    nameHi: 'मुख्य दरवाज़ा लॉक',
    room: 'Entrance',
    type: 'lock',
    isOn: true, // true = locked
    highRisk: true,
  },
];

export const ROUTINES: RoutineDefinition[] = [
  {
    id: 'good_morning',
    title: 'Good Morning',
    titleMr: 'शुभ सकाळ मोड',
    titleHi: 'सुप्रभात मोड',
    description: 'Opens curtains, checks weather, greets you with time, agenda, and starts your day.',
    actionsSummary: ['Live weather check', 'Open curtains & lights', 'Daily agenda summary'],
    commandExample: 'Good Morning',
  },
  {
    id: 'good_night',
    title: 'Good Night',
    titleMr: 'शुभ रात्री मोड',
    titleHi: 'शुभ रात्रि मोड',
    description: 'Turns off lights & TV, locks entrance door, closes curtains, and sets morning alarm reminder.',
    actionsSummary: ['Lights & TV off', 'Lock front door', 'Enable quiet evening state'],
    commandExample: 'Good Night',
  },
  {
    id: 'study_mode',
    title: 'Study Mode',
    titleMr: 'अभ्यास मोड',
    titleHi: 'स्टडी मोड',
    description: 'Starts a 25-minute Pomodoro focus timer and optimizes lighting for concentration.',
    actionsSummary: ['25 min focus timer', 'Desk power & lighting on', 'Mute non-essential alerts'],
    commandExample: 'Activate study mode',
  },
  {
    id: 'driving_mode',
    title: 'Driving Mode',
    titleMr: 'ड्रायव्हिंग मोड',
    titleHi: 'ड्राइविंग मोड',
    description: 'Switches to voice-friendly mode and prepares a quick Google Maps navigation link.',
    actionsSummary: ['Auto-speak enabled', 'Quick Maps access', 'Concise replies'],
    commandExample: 'Activate driving mode',
  },
  {
    id: 'movie_mode',
    title: 'Movie Mode',
    titleMr: 'मूव्ही मोड',
    titleHi: 'मूवी मोड',
    description: 'Dims living room lights, closes curtains, and turns on the Smart TV.',
    actionsSummary: ['Lights dimmed to 20%', 'Curtains closed', 'Smart TV on'],
    commandExample: 'Activate movie mode',
  },
];

export function localized(lang: LanguageCode, en: string, mr: string, hi: string): string {
  if (lang === 'mr-IN') return mr;
  if (lang === 'hi-IN') return hi;
  return en;
}

export function getGreeting(lang: LanguageCode, ownerName: string): string {
  const hour = new Date().getHours();
  if (hour < 12) {
    return localized(
      lang,
      `Good morning, ${ownerName}`,
      `शुभ सकाळ, ${ownerName}`,
      `सुप्रभात, ${ownerName}`
    );
  }
  if (hour < 17) {
    return localized(
      lang,
      `Good afternoon, ${ownerName}`,
      `शुभ दुपार, ${ownerName}`,
      `नमस्ते, ${ownerName}`
    );
  }
  if (hour < 21) {
    return localized(
      lang,
      `Good evening, ${ownerName}`,
      `शुभ संध्याकाळ, ${ownerName}`,
      `शुभ संध्या, ${ownerName}`
    );
  }
  return localized(
    lang,
    `Working late, ${ownerName}?`,
    `रात्रीची वेळ आहे, ${ownerName}`,
    `शुभ रात्रि, ${ownerName}`
  );
}

export function getQuickCommands(lang: LanguageCode): Array<{ label: string; command: string }> {
  if (lang === 'mr-IN') {
    return [
      { label: 'वेळ', command: 'किती वाजले' },
      { label: 'पुण्याचे हवामान', command: 'हवामान पुणे' },
      { label: 'सकाळी 7 अलार्म', command: 'उद्या सकाळी 7 वाजता अलार्म लाव' },
      { label: 'नोट्स', command: 'माझ्या नोट्स दाखव' },
      { label: 'गुड मॉर्निंग', command: 'शुभ सकाळ' },
      { label: 'गणना', command: 'Calculate 45 * 12' },
    ];
  }
  if (lang === 'hi-IN') {
    return [
      { label: 'समय', command: 'समय बताओ' },
      { label: 'पुणे का मौसम', command: 'मौसम पुणे' },
      { label: '7 बजे अलार्म', command: 'Set alarm for 7 AM' },
      { label: 'नोट्स', command: 'Show notes' },
      { label: 'सुप्रभात', command: 'सुप्रभात' },
      { label: 'गणना', command: 'Calculate 45 * 12' },
    ];
  }
  return [
    { label: 'Weather in Pune', command: 'Weather in Pune' },
    { label: 'Set 7 AM alarm', command: 'Set alarm for 7 AM' },
    { label: '10s timer', command: 'Set timer for 10 seconds' },
    { label: 'Calculate 45 × 12', command: 'Calculate 45 * 12' },
    { label: 'Good morning', command: 'Good morning' },
    { label: 'Show notes', command: 'Show notes' },
  ];
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTime12h(hhmm: string): string {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return hhmm;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}
