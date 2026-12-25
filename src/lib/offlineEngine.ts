import type {
  AlarmItem,
  FridaySettings,
  LanguageCode,
  LinkAction,
  MemoryItem,
  NoteItem,
  PendingConfirmation,
  ReminderItem,
  RoutineDefinition,
  SmartDevice,
} from '../types/friday';
import { createId, formatTime12h, localized } from './defaults';

export interface OfflineContext {
  settings: FridaySettings;
  notes: NoteItem[];
  alarms: AlarmItem[];
  reminders: ReminderItem[];
  memories: MemoryItem[];
  devices: SmartDevice[];
  timerRemainingSec: number | null;
  stopwatchElapsedSec: number;
  stopwatchRunning: boolean;
}

export interface OfflineResult {
  reply: string;
  links?: LinkAction[];
  confirmation?: PendingConfirmation;
  weatherCity?: string;
  executedActions?: string[];
  mutations?: {
    ownerName?: string;
    newNote?: NoteItem;
    newAlarm?: AlarmItem;
    newReminder?: ReminderItem;
    newMemory?: MemoryItem;
    startTimerSec?: number;
    timerLabel?: string;
    cancelTimer?: boolean;
    stopwatchAction?: 'start' | 'pause' | 'reset';
    triggerRoutine?: RoutineDefinition['id'];
    toggleDevice?: { type: SmartDevice['type']; isOn: boolean; level?: number; room?: string };
    privateMode?: boolean;
    longTermMemoryEnabled?: boolean;
    clearChat?: boolean;
    openSettings?: boolean;
  };
}

function normalizeDigits(text: string): string {
  const devanagari = '०१२३४५६७८९';
  return text.replace(/[०-९]/g, (d) => String(devanagari.indexOf(d)));
}

function stripWakeWord(text: string): string {
  return text
    .replace(/^(?:(?:hey|hello|hi)\s+)?(?:friday|फ्रायडे|फ्राइडे)[,\s!]*/i, '')
    .replace(/[?!।]+$/, '')
    .trim();
}

function calculateSimple(expr: string): string | null {
  const cleaned = expr
    .toLowerCase()
    .replace(/^(calculate|what is|solve|compute|गणना|हिशोब)\s+/i, '')
    .replace(/\b(plus|add|अधिक)\b/g, '+')
    .replace(/\b(minus|subtract|वजा)\b/g, '-')
    .replace(/\b(times|multiplied by|into|गुणिले)\b/g, '*')
    .replace(/\b(divided by|by|भागिले)\b/g, '/')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .trim();

  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;

  const a = Number(match[1]);
  const op = match[2];
  const b = Number(match[3]);
  let result = 0;

  if (op === '+') result = a + b;
  else if (op === '-') result = a - b;
  else if (op === '*') result = a * b;
  else if (op === '/') {
    if (b === 0) return 'Cannot divide by zero';
    result = a / b;
  }
  if (!Number.isFinite(result)) return 'Result is too large';
  return Number.isInteger(result) ? String(result) : String(Math.round(result * 10000) / 10000);
}

function convertUnits(cmd: string): string | null {
  const m = cmd.match(/^convert\s+(-?\d+(?:\.\d+)?)\s*(km|kilometers?|miles?|mi|m|meters?|feet|ft|kg|lbs?|pounds?|c|celsius|f|fahrenheit)\s+(?:to|in)\s+(km|kilometers?|miles?|mi|m|meters?|feet|ft|kg|lbs?|pounds?|c|celsius|f|fahrenheit)$/i);
  if (!m) return null;
  const val = Number(m[1]);
  const from = m[2].toLowerCase();
  const to = m[3].toLowerCase();

  const isKm = (u: string) => u.startsWith('km') || u.startsWith('kilometer');
  const isMi = (u: string) => u.startsWith('mi');
  const isM = (u: string) => u === 'm' || u.startsWith('meter');
  const isFt = (u: string) => u === 'ft' || u.startsWith('feet');
  const isKg = (u: string) => u === 'kg';
  const isLb = (u: string) => u.startsWith('lb') || u.startsWith('pound');
  const isC = (u: string) => u === 'c' || u.startsWith('celsius');
  const isF = (u: string) => u === 'f' || u.startsWith('fahrenheit');

  if (isKm(from) && isMi(to)) return `${val} km = ${(val * 0.621371).toFixed(2)} miles`;
  if (isMi(from) && isKm(to)) return `${val} miles = ${(val * 1.60934).toFixed(2)} km`;
  if (isM(from) && isFt(to)) return `${val} m = ${(val * 3.28084).toFixed(2)} feet`;
  if (isFt(from) && isM(to)) return `${val} feet = ${(val * 0.3048).toFixed(2)} m`;
  if (isKg(from) && isLb(to)) return `${val} kg = ${(val * 2.20462).toFixed(2)} lbs`;
  if (isLb(from) && isKg(to)) return `${val} lbs = ${(val * 0.453592).toFixed(2)} kg`;
  if (isC(from) && isF(to)) return `${val}°C = ${((val * 9) / 5 + 32).toFixed(1)}°F`;
  if (isF(from) && isC(to)) return `${val}°F = ${(((val - 32) * 5) / 9).toFixed(1)}°C`;
  return null;
}

function parseTimeTo24h(text: string): string | null {
  // Handle Marathi / Hindi / English morning/evening markers
  const lower = text.toLowerCase();
  const isMorning = /(सकाळी|सुबह|\bam\b|morning)/.test(lower);
  const isEvening = /(संध्याकाळी|दुपारी|रात्री|शाम|रात|\bpm\b|evening|night|afternoon)/.test(lower);

  const m = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return null;

  let hour = Number(m[1]);
  const minute = m[2] ? Number(m[2]) : 0;
  const period = m[3]?.toLowerCase();

  if (hour > 23 || minute > 59) return null;

  if (period === 'pm' && hour < 12) hour += 12;
  else if (period === 'am' && hour === 12) hour = 0;
  else if (!period && isEvening && hour >= 1 && hour <= 11) hour += 12;
  else if (!period && isMorning && hour === 12) hour = 0;

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export async function runOfflineCommand(
  rawInput: string,
  ctx: OfflineContext
): Promise<OfflineResult | null> {
  const lang: LanguageCode = ctx.settings.language;
  const name = ctx.settings.ownerName || 'Boss';
  const normalized = stripWakeWord(normalizeDigits(rawInput.trim()));
  const cmd = normalized.toLowerCase();

  if (!normalized) {
    return {
      reply: localized(
        lang,
        `Hello ${name}! How can I help you?`,
        `नमस्कार ${name}! मी तुमची कशी मदत करू?`,
        `नमस्ते ${name}! मैं आपकी कैसे मदद करूँ?`
      ),
    };
  }

  // Detect natural language self-corrections like "no, actually" or "नाही, परवा" -> let Gemini handle
  if (/(actually|sorry|no,\s|wait,\s|नाही,\s*परवा|नहीं,\s*असल में)/i.test(cmd)) {
    return null;
  }

  // Greetings
  if (/^(hello|hi|hey|wake up|are you there|माझं ऐक|नमस्कार|नमस्ते|हैलो)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Hello ${name}! I am right here. How can I help you today?`,
        `नमस्कार ${name}! मी ऐकत आहे. आज मी तुमची काय मदत करू?`,
        `नमस्ते ${name}! मैं सुन रही हूँ। आज मैं आपकी क्या मदद करूँ?`
      ),
    };
  }

  // Good morning / night routines
  if (/^(good morning|activate good morning|शुभ सकाळ|सुप्रभात)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Good morning, ${name}! Opening curtains, switching on living room lights, and checking today's weather.`,
        `शुभ सकाळ, ${name}! पडदे उघडले आहेत, हॉलचे दिवे सुरू केले आहेत आणि आजचे हवामान तपासत आहे.`,
        `सुप्रभात, ${name}! पर्दे खोल दिए हैं, लाइट्स ऑन कर दी हैं और आज का मौसम जांच रही हूँ।`
      ),
      weatherCity: ctx.settings.defaultCity,
      executedActions: ['Routine: Good Morning'],
      mutations: { triggerRoutine: 'good_morning' },
    };
  }

  if (/^(good night|activate good night|शुभ रात्री|शुभरात्र)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Good night, ${name}. Lights and TV are off, curtains closed, and the front door is locked. Sleep well.`,
        `शुभ रात्री, ${name}. दिवे आणि टीव्ही बंद केले आहेत, मुख्य दरवाजा लॉक केला आहे. छान झोप घ्या.`,
        `शुभ रात्रि, ${name}। लाइट्स और टीवी बंद कर दिए हैं, दरवाज़ा लॉक है।`
      ),
      executedActions: ['Routine: Good Night'],
      mutations: { triggerRoutine: 'good_night' },
    };
  }

  if (/^(?:activate\s+|start\s+)?(study mode|अभ्यास मोड|स्टडी मोड)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Study mode activated, ${name}. Desk plug is on and I started a 25-minute focus timer.`,
        `अभ्यास मोड सुरू केला आहे, ${name}. २५ मिनिटांचा फोकस टाइमर लावला आहे.`,
        `स्टडी मोड चालू कर दिया है, ${name}। 25 मिनट का फोकस टाइमर शुरू हो गया है।`
      ),
      executedActions: ['Routine: Study Mode', 'Timer: 25 min'],
      mutations: { triggerRoutine: 'study_mode', startTimerSec: 25 * 60, timerLabel: 'Study focus' },
    };
  }

  if (/^(?:activate\s+|start\s+)?(driving mode|ड्रायव्हिंग मोड|ड्राइविंग मोड)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Driving mode activated, ${name}. Auto-speak is ready and Google Maps is linked below.`,
        `ड्रायव्हिंग मोड सुरू केला आहे, ${name}. नेव्हिगेशनसाठी गुगल मॅप्स लिंक खाली दिली आहे.`,
        `ड्राइविंग मोड चालू है, ${name}। नेविगेशन के लिए Google Maps लिंक नीचे है।`
      ),
      links: [{ label: 'Open Google Maps', url: 'https://maps.google.com' }],
      executedActions: ['Routine: Driving Mode'],
      mutations: { triggerRoutine: 'driving_mode' },
    };
  }

  if (/^(?:activate\s+|start\s+)?(movie mode|मूव्ही मोड|मूवी मोड)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Movie mode activated, ${name}. Living room lights dimmed, curtains closed, and Smart TV turned on.`,
        `मूव्ही मोड सुरू केला आहे, ${name}. दिवे मंद केले आहेत आणि स्मार्ट टीव्ही सुरू केला आहे.`,
        `मूवी मोड चालू कर दिया है, ${name}। लाइट्स डिम हैं और स्मार्ट टीवी ऑन है।`
      ),
      executedActions: ['Routine: Movie Mode'],
      mutations: { triggerRoutine: 'movie_mode' },
    };
  }

  // Thanks
  if (/^(thank you|thanks|धन्यवाद|शुक्रिया)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Always happy to help, ${name}.`,
        `तुमच्या मदतीसाठी मी नेहमी तयार आहे, ${name}.`,
        `आपकी मदद के लिए हमेशा तैयार हूँ, ${name}।`
      ),
    };
  }

  // Identity
  if (/^(who are you|what is your name|तू कोण आहेस|तुझं नाव काय|तुम कौन हो)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        'I am FRIDAY — Friendly Responsive Intelligent Digital Assistant for You. I work offline for instant tasks and online for live intelligence.',
        'मी FRIDAY आहे — तुमची वैयक्तिक मराठी, हिंदी आणि इंग्रजी AI व्हॉइस असिस्टंट.',
        'मैं FRIDAY हूँ — आपकी पर्सनल AI वॉइस असिस्टेंट।'
      ),
    };
  }

  // Help
  if (/^(help|commands|मदत|मदद)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        'Try: "What is the time", "Weather in Pune", "Set alarm for 7 AM", "Set timer for 30 seconds", "Calculate 45 * 12", "Convert 10 km to miles", "Note buy milk", "Remember my favourite colour is black", "Turn on bedroom lights", "Good Morning", or ask any question.',
        'प्रयत्न करा: "किती वाजले", "हवामान पुणे", "उद्या सकाळी 7 वाजता अलार्म लाव", "टाइमर 10 सेकंद", "नोट लिही दूध आणायचे", "माझ्या नोट्स दाखव", "शुभ सकाळ", किंवा कोणताही प्रश्न विचारा.',
        'कहिए: "समय बताओ", "मौसम पुणे", "Set alarm for 7 AM", "नोट बनाओ दूध लाना", "सुप्रभात", या कोई भी प्रश्न पूछिए।'
      ),
    };
  }

  // Save owner name
  const nameMatch = normalized.match(/^(?:my name is|call me|माझे नाव|माझं नाव|मेरा नाम)\s+(.+)/i);
  if (nameMatch) {
    const newName = nameMatch[1].replace(/\s+(आहे|है)$/, '').trim().slice(0, 40);
    return {
      reply: localized(
        lang,
        `Nice to meet you, ${newName}! I will call you ${newName} from now on.`,
        `छान! यापुढे मी तुम्हाला ${newName} म्हणेन.`,
        `बढ़िया! अब से मैं आपको ${newName} कहूँगी।`
      ),
      executedActions: [`Owner name set to ${newName}`],
      mutations: { ownerName: newName },
    };
  }

  // Recall owner name
  if (/^(what is my name|माझे नाव काय|माझं नाव काय|मेरा नाम क्या है)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Your name is ${name}.`,
        `तुमचे नाव ${name} आहे.`,
        `आपका नाम ${name} है।`
      ),
    };
  }

  // Save personal memory offline
  const memMatch = normalized.match(/^(?:remember that|remember|लक्षात ठेव की|लक्षात ठेव|याद रखो कि|याद रखो)\s+(.+?)\s+(?:is|आहे|है)\s+(.+)/i);
  if (memMatch && ctx.settings.longTermMemoryEnabled && !ctx.settings.privateMode) {
    const key = memMatch[1].replace(/^my\s+/i, '').trim().slice(0, 60);
    const val = memMatch[2].replace(/\s+(आहे|है)$/, '').trim().slice(0, 120);
    const mem: MemoryItem = {
      id: createId('mem'),
      key: key.charAt(0).toUpperCase() + key.slice(1),
      value: val,
      category: /colour|color|song|music|food|language|movie/i.test(key) ? 'preference' : /mom|dad|friend|wife|brother|sister/i.test(key) ? 'relationship' : 'personal',
      createdAt: Date.now(),
    };
    return {
      reply: localized(
        lang,
        `Got it, ${name}. I will remember that your ${key} is ${val}.`,
        `लक्षात ठेवले, ${name}. तुमचे ${key}: ${val}.`,
        `याद रख लिया, ${name}। आपका ${key}: ${val}।`
      ),
      executedActions: [`Memory saved: ${mem.key}`],
      mutations: { newMemory: mem },
    };
  }

  // Recall personal memory
  const recallMatch = cmd.match(/^what(?:'s| is) my\s+(.+)/i);
  if (recallMatch) {
    const query = recallMatch[1].trim();
    const hit = ctx.memories.find((m) => m.key.toLowerCase().includes(query) || query.includes(m.key.toLowerCase()));
    if (hit) {
      return {
        reply: localized(
          lang,
          `Your ${hit.key.toLowerCase()} is ${hit.value}.`,
          `तुमचे ${hit.key}: ${hit.value}.`,
          `आपका ${hit.key}: ${hit.value}।`
        ),
      };
    }
  }

  // Privacy commands
  if (/^(switch to private mode|enable private mode|private mode on)$/.test(cmd)) {
    return {
      reply: localized(lang, 'Private mode enabled. Conversations will not be saved to memory.', 'प्रायव्हेट मोड सुरू केला आहे.', 'प्राइवेट मोड चालू कर दिया गया है।'),
      mutations: { privateMode: true },
    };
  }
  if (/^(disable long-term memory|turn off memory)$/.test(cmd)) {
    return {
      reply: localized(lang, 'Long-term memory has been disabled.', 'लाँग-टर्म मेमरी बंद केली आहे.', 'लॉन्ग-टर्म मेमोरी बंद कर दी गई है।'),
      mutations: { longTermMemoryEnabled: false },
    };
  }
  if (/^(forget everything about this conversation|delete my conversation history|clear chat)$/.test(cmd)) {
    return {
      reply: localized(lang, 'Conversation history cleared.', 'संभाषण इतिहास साफ केला आहे.', 'चैट हिस्ट्री साफ़ कर दी गई है।'),
      mutations: { clearChat: true },
    };
  }

  // Time
  if (/^(time|what is the time|what time is it|tell me the time|किती वाजले|किती वाजले आहेत|वेळ सांग|समय बताओ|कितने बजे हैं)$/.test(cmd)) {
    const timeStr = new Date().toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
    return {
      reply: localized(lang, `The time is ${timeStr}.`, `आत्ताची वेळ ${timeStr} आहे.`, `अभी समय है ${timeStr}।`),
    };
  }

  // Date
  if (/^(date|what is the date|what is today's date|today's date|आजची तारीख|आजची तारीख सांग|आज की तारीख)$/.test(cmd)) {
    const dateStr = new Date().toLocaleDateString(lang, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return {
      reply: localized(lang, `Today is ${dateStr}.`, `आज ${dateStr} आहे.`, `आज ${dateStr} है।`),
    };
  }

  // Battery
  if (/^(battery|battery status|check battery|how much battery is left|बॅटरी किती आहे|बैटरी कितनी है)$/.test(cmd)) {
    try {
      const nav = navigator as Navigator & {
        getBattery?: () => Promise<{ level: number; charging: boolean }>;
      };
      if (!nav.getBattery) {
        return {
          reply: localized(
            lang,
            'Battery status is not exposed by this browser. It works natively on Android and Chrome desktop.',
            'या ब्राउझरमध्ये बॅटरी माहिती उपलब्ध नाही.',
            'इस ब्राउज़र में बैटरी की जानकारी उपलब्ध नहीं है।'
          ),
        };
      }
      const battery = await nav.getBattery();
      const pct = Math.round(battery.level * 100);
      return {
        reply: localized(
          lang,
          `Battery is at ${pct}% and ${battery.charging ? 'charging' : 'not charging'}.`,
          `बॅटरी ${pct}% आहे आणि ${battery.charging ? 'चार्ज होत आहे' : 'चार्ज होत नाही'}.`,
          `बैटरी ${pct}% है और ${battery.charging ? 'चार्ज हो रही है' : 'चार्ज नहीं हो रही है'}।`
        ),
      };
    } catch {
      return { reply: 'Battery information is unavailable on this device.' };
    }
  }

  // Math calculator
  const calcAnswer = calculateSimple(normalized);
  if (calcAnswer !== null) {
    return {
      reply: localized(
        lang,
        `The answer is ${calcAnswer}.`,
        `उत्तर ${calcAnswer} आहे.`,
        `उत्तर है ${calcAnswer}।`
      ),
    };
  }

  // Unit conversion
  const convAnswer = convertUnits(cmd);
  if (convAnswer) {
    return { reply: convAnswer };
  }

  // Weather direct fast-path
  const wxMatch = normalized.match(/^(?:weather in|weather|हवामान|मौसम)\s+(.+)/i);
  if (wxMatch) {
    const city = wxMatch[1].replace(/\b(today|now|आज|आजचे|का)\b/gi, '').trim() || ctx.settings.defaultCity;
    return {
      reply: localized(
        lang,
        `Checking live weather for ${city}...`,
        `${city} चे थेट हवामान तपासत आहे...`,
        `${city} का मौसम जांच रही हूँ...`
      ),
      weatherCity: city,
    };
  }
  if (/^(weather|हवामान|मौसम|will it rain today)$/.test(cmd)) {
    return {
      reply: localized(
        lang,
        `Checking live weather for ${ctx.settings.defaultCity}...`,
        `${ctx.settings.defaultCity} चे थेट हवामान तपासत आहे...`,
        `${ctx.settings.defaultCity} का मौसम जांच रही हूँ...`
      ),
      weatherCity: ctx.settings.defaultCity,
    };
  }

  // Alarms (English / Marathi / Hindi simple patterns)
  if (/(alarm|wake me up|उठव|अलार्म)/i.test(cmd) && !/(cancel|delete|stop|बंद|रद्द)/i.test(cmd)) {
    const parsedTime = parseTimeTo24h(cmd);
    if (parsedTime) {
      const repeat: AlarmItem['repeat'] = /(every day|daily|दररोज|रोज)/i.test(cmd)
        ? 'daily'
        : /(weekday|सोमवार ते शुक्रवार)/i.test(cmd)
        ? 'weekdays'
        : /(weekend)/i.test(cmd)
        ? 'weekends'
        : 'once';
      const alarm: AlarmItem = {
        id: createId('alm'),
        time: parsedTime,
        label: localized(lang, 'FRIDAY Alarm', 'FRIDAY अलार्म', 'FRIDAY अलार्म'),
        repeat,
        enabled: true,
        createdAt: Date.now(),
      };
      return {
        reply: localized(
          lang,
          `Alarm set for ${formatTime12h(parsedTime)}${repeat !== 'once' ? ` (${repeat})` : ''}.`,
          `${formatTime12h(parsedTime)} चा अलार्म सेट केला आहे.`,
          `${formatTime12h(parsedTime)} का अलार्म सेट कर दिया है।`
        ),
        executedActions: [`Alarm: ${formatTime12h(parsedTime)}`],
        mutations: { newAlarm: alarm },
      };
    }
  }

  // Notes
  const noteMatch = normalized.match(/^(?:create a note|take a note|add note|note|नोट लिही|नोट तयार कर|नोट बनाओ)\s+(.+)/i);
  if (noteMatch) {
    const content = noteMatch[1].trim();
    const note: NoteItem = {
      id: createId('note'),
      title: content.slice(0, 32) + (content.length > 32 ? '...' : ''),
      content,
      category: /milk|buy|grocery|shopping|दूध|बाजार/i.test(content) ? 'shopping' : /study|exam|अभ्यास/i.test(content) ? 'study' : /idea|कल्पना/i.test(content) ? 'idea' : 'general',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    return {
      reply: localized(
        lang,
        `Saved your note: "${content}".`,
        `तुमची नोट सेव्ह केली आहे: "${content}".`,
        `आपका नोट सेव हो गया है: "${content}"।`
      ),
      executedActions: ['Note saved'],
      mutations: { newNote: note },
    };
  }

  if (/^(show notes|read notes|my notes|माझ्या नोट्स|माझ्या नोट्स दाखव|नोट्स दाखव|मेरे नोट्स)$/.test(cmd)) {
    if (!ctx.notes.length) {
      return {
        reply: localized(
          lang,
          'You have no saved notes yet. Say "Note buy milk" to add one.',
          'अजून कोणत्याही नोट्स सेव्ह केलेल्या नाहीत.',
          'अभी कोई नोट सेव नहीं है।'
        ),
      };
    }
    const list = ctx.notes.slice(0, 8).map((n, i) => `${i + 1}. ${n.content}`).join('\n');
    return {
      reply: localized(
        lang,
        `Here are your saved notes:\n${list}`,
        `तुमच्या सेव्ह केलेल्या नोट्स:\n${list}`,
        `आपके सेव किए गए नोट्स:\n${list}`
      ),
    };
  }

  // Reminders
  const remMatch = normalized.match(/^(?:remind me to|add reminder|reminder|आठवण करून दे|याद दिलाना)\s+(.+)/i);
  if (remMatch) {
    const text = remMatch[1].trim();
    const reminder: ReminderItem = {
      id: createId('rem'),
      text,
      completed: false,
      contextTag: /every|daily|दररोज/i.test(text) ? 'recurring' : /reach|when i|पोहोचलो/i.test(text) ? 'location' : 'time',
      createdAt: Date.now(),
    };
    return {
      reply: localized(
        lang,
        `Reminder added: "${text}".`,
        `आठवण सेव्ह केली आहे: "${text}".`,
        `रिमाइंडर जोड़ दिया गया है: "${text}"।`
      ),
      executedActions: ['Reminder added'],
      mutations: { newReminder: reminder },
    };
  }

  // Timer
  if (/^(cancel timer|stop timer|stop all timers|टाइमर बंद कर|टाइमर बंद करो)$/.test(cmd)) {
    if (ctx.timerRemainingSec === null) {
      return { reply: localized(lang, 'There is no active timer.', 'सध्या कोणताही टाइमर सुरू नाही.', 'अभी कोई टाइमर चालू नहीं है।') };
    }
    return {
      reply: localized(lang, 'Timer cancelled.', 'टाइमर बंद केला आहे.', 'टाइमर बंद कर दिया है।'),
      mutations: { cancelTimer: true },
    };
  }

  if (/^(timer status|how much time is left)$/.test(cmd)) {
    if (ctx.timerRemainingSec === null) {
      return { reply: 'There is no active timer.' };
    }
    return { reply: `${ctx.timerRemainingSec} seconds remaining.` };
  }

  const timerMatch = cmd.match(/^(?:set (?:a )?timer for|start (?:a )?timer for|timer|टाइमर)\s+(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|सेकंद|मिनिटे|मिनिट|तास|सेकंड|मिनट|घंटा)/i);
  if (timerMatch) {
    const amount = Number(timerMatch[1]);
    const unit = timerMatch[2].toLowerCase();
    const mult =
      unit.startsWith('h') || unit === 'तास' || unit === 'घंटा'
        ? 3600
        : unit.startsWith('m') || unit.startsWith('मिनि') || unit === 'मिनट'
        ? 60
        : 1;
    const totalSec = amount * mult;
    if (totalSec > 0 && totalSec <= 86400) {
      return {
        reply: localized(
          lang,
          `Timer started for ${amount} ${unit}.`,
          `${amount} ${unit} चा टाइमर सुरू केला आहे.`,
          `${amount} ${unit} का टाइमर शुरू कर दिया है।`
        ),
        executedActions: [`Timer: ${amount} ${unit}`],
        mutations: { startTimerSec: totalSec, timerLabel: `${amount} ${unit} timer` },
      };
    }
  }

  // Stopwatch
  if (/^(start stopwatch|स्टॉपवॉच सुरू कर)$/.test(cmd)) {
    return {
      reply: localized(lang, 'Stopwatch started.', 'स्टॉपवॉच सुरू केले आहे.', 'स्टॉपवॉच शुरू हो गई है।'),
      mutations: { stopwatchAction: 'start' },
    };
  }
  if (/^(stop stopwatch|pause stopwatch|स्टॉपवॉच थांबव)$/.test(cmd)) {
    return {
      reply: `Stopwatch paused at ${ctx.stopwatchElapsedSec.toFixed(1)} seconds.`,
      mutations: { stopwatchAction: 'pause' },
    };
  }
  if (/^(reset stopwatch|स्टॉपवॉच रीसेट कर)$/.test(cmd)) {
    return {
      reply: 'Stopwatch reset.',
      mutations: { stopwatchAction: 'reset' },
    };
  }

  // Security Confirmations for Medium/High-risk actions
  const callMatch = normalized.match(/^(?:call|phone|फोन लाव|कॉल कर|कॉल करो)\s+(.+)/i) || normalized.match(/^(.+?)(?:ला फोन लाव|को कॉल करो)$/i);
  if (callMatch) {
    const contact = callMatch[1].replace(/\b(on speaker|video call)\b/gi, '').trim();
    return {
      reply: localized(
        lang,
        `Please confirm before I prepare a call to ${contact}.`,
        `${contact} यांना कॉल करण्यापूर्वी कृपया खात्री करा.`,
        `${contact} को कॉल करने से पहले कृपया पुष्टि करें।`
      ),
      confirmation: {
        id: createId('cfm'),
        title: `Call ${contact}`,
        description: 'Medium-risk action. Browser web apps cannot place cellular calls silently; confirming opens the dialer link if available.',
        risk: 'medium',
        actionType: 'call',
        payload: { contact },
      },
    };
  }

  const msgMatch = normalized.match(/^(?:message|text|sms|whatsapp)\s+(.+?)(?:\s+that\s+(.+))?$/i);
  if (msgMatch) {
    const recipient = msgMatch[1].trim();
    const msgBody = msgMatch[2]?.trim() || 'Hello!';
    return {
      reply: localized(
        lang,
        `Send message to ${recipient}: "${msgBody}"? Please confirm.`,
        `${recipient} यांना "${msgBody}" हा संदेश पाठवायचा का? कृपया खात्री करा.`,
        `${recipient} को "${msgBody}" भेजूं? कृपया पुष्टि करें।`
      ),
      confirmation: {
        id: createId('cfm'),
        title: `Message ${recipient}`,
        description: `Draft: "${msgBody}"`,
        risk: 'medium',
        actionType: 'message',
        payload: { recipient, body: msgBody },
      },
    };
  }

  if (/(send|transfer|pay)\s*(₹|rs\.?|inr|\$)?\s*\d+/i.test(cmd)) {
    return {
      reply: localized(
        lang,
        'For your safety, voice commands never execute payments automatically. Please review and authorize in your official payment app.',
        'तुमच्या सुरक्षिततेसाठी मी थेट पैसे पाठवू शकत नाही. कृपया तुमच्या पेमेंट अ‍ॅपमध्ये पडताळणी करा.',
        'आपकी सुरक्षा के लिए मैं सीधे भुगतान नहीं करती। कृपया अपने पेमेंट ऐप में पुष्टि करें।'
      ),
      confirmation: {
        id: createId('cfm'),
        title: 'Payment Authorization Required',
        description: 'High-risk financial action requires biometric / PIN verification in your official banking or UPI app.',
        risk: 'high',
        actionType: 'payment',
      },
    };
  }

  if (/(unlock).*(door|lock)/i.test(cmd)) {
    return {
      reply: 'Unlocking the front door is a high-risk action. Please confirm explicitly.',
      confirmation: {
        id: createId('cfm'),
        title: 'Unlock Front Door',
        description: 'Security action: confirm you want to unlock the Entrance Smart Lock.',
        risk: 'high',
        actionType: 'door_unlock',
      },
    };
  }

  // Smart home simple toggles
  const lightMatch = cmd.match(/(turn on|switch on|turn off|switch off|dim)\s+(?:the\s+)?(bedroom|living room|hall)?\s*(lights?|lamp|fan|ac|air conditioner|tv|smart tv|curtains?|plug)/i);
  if (lightMatch) {
    const isOn = !/(off)/i.test(lightMatch[1]);
    const roomHint = lightMatch[2]?.toLowerCase() || '';
    const rawDev = lightMatch[3].toLowerCase();
    const type: SmartDevice['type'] = rawDev.startsWith('fan')
      ? 'fan'
      : rawDev.startsWith('ac') || rawDev.startsWith('air')
      ? 'ac'
      : rawDev.includes('tv')
      ? 'tv'
      : rawDev.startsWith('curtain')
      ? 'curtains'
      : rawDev.startsWith('plug')
      ? 'plug'
      : 'light';
    const level = /dim/i.test(lightMatch[1]) ? 25 : undefined;
    return {
      reply: localized(
        lang,
        `${roomHint ? `${roomHint.charAt(0).toUpperCase() + roomHint.slice(1)} ` : ''}${type} turned ${isOn ? (level ? `to ${level}%` : 'on') : 'off'}.`,
        `${type} ${isOn ? 'सुरू' : 'बंद'} केले आहे.`,
        `${type} ${isOn ? 'चालू' : 'बंद'} कर दिया है।`
      ),
      executedActions: [`Smart Home: ${type} ${isOn ? 'ON' : 'OFF'}`],
      mutations: { toggleDevice: { type, isOn, level, room: roomHint } },
    };
  }

  // Direct site & app links
  const siteMap: Record<string, LinkAction> = {
    'open google': { label: 'Google', url: 'https://www.google.com' },
    'open youtube': { label: 'YouTube', url: 'https://www.youtube.com' },
    'यूट्यूब उघड': { label: 'YouTube', url: 'https://www.youtube.com' },
    'open whatsapp': { label: 'WhatsApp Web', url: 'https://web.whatsapp.com' },
    'open instagram': { label: 'Instagram', url: 'https://www.instagram.com' },
    'open gmail': { label: 'Gmail', url: 'https://mail.google.com' },
    'open maps': { label: 'Google Maps', url: 'https://maps.google.com' },
    'open google maps': { label: 'Google Maps', url: 'https://maps.google.com' },
    'open spotify': { label: 'Spotify', url: 'https://open.spotify.com' },
  };
  if (Object.prototype.hasOwnProperty.call(siteMap, cmd)) {
    const link = siteMap[cmd];
    return {
      reply: localized(lang, `Here is your link to open ${link.label}.`, `${link.label} उघडण्यासाठी खालील लिंक वापरा.`, `${link.label} खोलने के लिए नीचे लिंक है।`),
      links: [link],
    };
  }

  const ytSearch = normalized.match(/^(?:play|youtube search|search youtube for)\s+(.+)/i);
  if (ytSearch) {
    const q = ytSearch[1].trim();
    return {
      reply: localized(lang, `Ready to search YouTube for "${q}".`, `यूट्यूबवर "${q}" शोधण्यासाठी लिंक तयार आहे.`, `यूट्यूब पर "${q}" खोजने के लिए लिंक तैयार है।`),
      links: [{ label: `YouTube: ${q}`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}` }],
    };
  }

  const webSearch = normalized.match(/^(?:search for|search|google|शोध)\s+(.+)/i);
  if (webSearch) {
    const q = webSearch[1].trim();
    return {
      reply: localized(lang, `Here is a Google search link for "${q}".`, `"${q}" साठी गुगल शोध लिंक तयार आहे.`, `"${q}" के लिए Google सर्च लिंक तैयार है।`),
      links: [{ label: `Google: ${q}`, url: `https://www.google.com/search?q=${encodeURIComponent(q)}` }],
    };
  }

  const navMatch = normalized.match(/^(?:navigate to|directions to|route to)\s+(.+)/i);
  if (navMatch) {
    const dest = navMatch[1].trim();
    return {
      reply: `Ready to navigate to ${dest} in Google Maps.`,
      links: [{ label: `Navigate: ${dest}`, url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dest)}` }],
    };
  }

  // Otherwise route to online Gemini AI for full NLU, Q&A, translation, reasoning & tool calling!
  return null;
}
