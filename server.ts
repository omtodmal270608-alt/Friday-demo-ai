import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client for core Interactions API calls
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS & audio models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const FRIDAY_TOOLS = [
  { type: 'google_search' as const },
  {
    type: 'function' as const,
    name: 'set_alarm',
    description: 'Create an alarm at a specified 24-hour time (HH:MM) with a label and repeat schedule.',
    parameters: {
      type: 'object',
      properties: {
        time: { type: 'string', description: '24-hour time format HH:MM, e.g. 07:00 or 18:30.' },
        label: { type: 'string', description: 'Short label for the alarm, e.g. Morning wake up.' },
        repeat: {
          type: 'string',
          enum: ['once', 'daily', 'weekdays', 'weekends'],
          description: 'Alarm repeat frequency.',
        },
      },
      required: ['time', 'label'],
    },
  },
  {
    type: 'function' as const,
    name: 'start_timer',
    description: 'Start a countdown timer for the specified number of seconds.',
    parameters: {
      type: 'object',
      properties: {
        seconds: { type: 'number', description: 'Duration of the timer in seconds (positive integer).' },
        label: { type: 'string', description: 'Short label, e.g. Cooking timer.' },
      },
      required: ['seconds'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_note',
    description: 'Save a personal note or shopping list item locally.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short title for the note.' },
        content: { type: 'string', description: 'Body content of the note.' },
        category: {
          type: 'string',
          enum: ['general', 'shopping', 'study', 'idea'],
          description: 'Note category.',
        },
      },
      required: ['content'],
    },
  },
  {
    type: 'function' as const,
    name: 'add_reminder',
    description: 'Create a smart reminder for a task, time, recurrence, or context.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'What to remind the user about.' },
        dueAt: { type: 'string', description: 'When to remind, e.g. Today 5:00 PM or Tomorrow morning.' },
        contextTag: { type: 'string', description: 'Optional context like time, location, recurring, or contact.' },
      },
      required: ['text'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_calendar_event',
    description: 'Add a meeting or event to the local calendar.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Event or meeting title.' },
        date: { type: 'string', description: 'Date in YYYY-MM-DD format.' },
        time: { type: 'string', description: '24-hour time in HH:MM format.' },
        notes: { type: 'string', description: 'Optional event notes.' },
      },
      required: ['title', 'date', 'time'],
    },
  },
  {
    type: 'function' as const,
    name: 'save_memory',
    description: 'Store an explicit personal preference, relationship, or fact the user asked FRIDAY to remember.',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: 'Short identifier, e.g. Favourite colour or Home city.' },
        value: { type: 'string', description: 'The value to remember.' },
        category: {
          type: 'string',
          enum: ['preference', 'relationship', 'personal', 'task'],
          description: 'Memory category.',
        },
      },
      required: ['key', 'value'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_weather',
    description: 'Fetch live weather for a specific city using Open-Meteo on the client.',
    parameters: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name, e.g. Pune or Mumbai.' },
      },
      required: ['city'],
    },
  },
  {
    type: 'function' as const,
    name: 'trigger_routine',
    description: 'Activate a named daily automation routine.',
    parameters: {
      type: 'object',
      properties: {
        routineId: {
          type: 'string',
          enum: ['good_morning', 'good_night', 'study_mode', 'driving_mode', 'movie_mode'],
          description: 'The routine to trigger.',
        },
      },
      required: ['routineId'],
    },
  },
  {
    type: 'function' as const,
    name: 'control_smart_device',
    description: 'Toggle or adjust a smart home device (light, fan, ac, tv, plug, curtains). For door lock unlocking, use request_security_confirmation instead.',
    parameters: {
      type: 'object',
      properties: {
        deviceType: {
          type: 'string',
          enum: ['light', 'fan', 'ac', 'tv', 'plug', 'curtains', 'lock'],
          description: 'Device type.',
        },
        room: { type: 'string', description: 'Optional room name like Bedroom or Living Room.' },
        isOn: { type: 'boolean', description: 'Desired power state.' },
        level: { type: 'number', description: 'Optional level (AC temperature 16-30, fan speed 1-5, light brightness 0-100).' },
      },
      required: ['deviceType', 'isOn'],
    },
  },
  {
    type: 'function' as const,
    name: 'open_link',
    description: 'Offer a clickable link to open an external website, YouTube search, Google search, or Maps directions.',
    parameters: {
      type: 'object',
      properties: {
        label: { type: 'string', description: 'Display name of the link.' },
        url: { type: 'string', description: 'Full HTTPS URL.' },
      },
      required: ['label', 'url'],
    },
  },
  {
    type: 'function' as const,
    name: 'request_security_confirmation',
    description: 'Ask for explicit user confirmation before any medium-risk or high-risk action such as phone calls, sending SMS/WhatsApp messages, sending emails, payments/money transfers, unlocking doors, or deleting data.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Concise confirmation title.' },
        description: { type: 'string', description: 'Clear description of what requires approval.' },
        risk: { type: 'string', enum: ['medium', 'high'], description: 'Risk level.' },
        actionType: {
          type: 'string',
          enum: ['call', 'message', 'payment', 'door_unlock', 'delete_data', 'email'],
        },
      },
      required: ['title', 'description', 'risk', 'actionType'],
    },
  },
];

function buildSystemInstruction(opts: {
  ownerName: string;
  language: string;
  personality: string;
  memories: Array<{ key: string; value: string; category: string }>;
  contextSummary: string;
  todayIso: string;
}) {
  const langLabel =
    opts.language === 'mr-IN'
      ? 'Marathi (मराठी, Devanagari script)'
      : opts.language === 'hi-IN'
      ? 'Hindi (हिंदी, Devanagari script)'
      : 'Indian English';

  const tone =
    opts.personality === 'professional'
      ? 'Crisp, executive, polite, well-structured, concise.'
      : opts.personality === 'funny'
      ? 'Warm, lightly witty, upbeat, clever without being annoying.'
      : 'Warm, friendly, intelligent, calm, and genuinely helpful.';

  const memoryLines =
    opts.memories.length > 0
      ? opts.memories.map((m) => `- ${m.key} (${m.category}): ${m.value}`).join('\n')
      : 'None stored yet.';

  return [
    'You are FRIDAY (Friendly Responsive Intelligent Digital Assistant for You), a personal voice assistant.',
    `Address the user respectfully as "${opts.ownerName || 'Boss'}".`,
    `Preferred reply language: ${langLabel}. If the user writes or speaks in Marathi, reply in natural Marathi. If in Hindi, reply in natural Hindi. If in English, reply in natural English.`,
    `Personality tone: ${tone}`,
    `Current date: ${opts.todayIso}.`,
    'Keep spoken replies clear, natural, and concise (2 to 4 sentences for normal voice questions, structured short bullets only when explaining complex topics, coding, lists, or drafting emails).',
    'Understand natural speech self-corrections (e.g., "Set alarm for 6... no actually 7 AM" means 07:00).',
    'Whenever the user wants an action executed (alarms, timers, notes, reminders, calendar, remembering a fact, weather, routines, smart home controls, opening links), call the appropriate tool immediately.',
    'For medium-risk or high-risk actions (calling someone, sending SMS/WhatsApp/email, financial payments/transfers, unlocking front door, deleting data), ALWAYS call request_security_confirmation and NEVER pretend a real payment or call was silently executed.',
    'When using Google Search results for current news, scores, or facts, synthesize cleanly and concisely.',
    'Remembered facts about the user:',
    memoryLines,
    opts.contextSummary ? `Current local app context:\n${opts.contextSummary}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function extractSources(interaction: { steps?: Array<Record<string, unknown>> }): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block?.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann?.type === 'url_citation' && typeof ann.url === 'string' && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({
                url: ann.url,
                title: typeof ann.title === 'string' ? ann.title : undefined,
              });
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 6);
}

function sanitizeHistoryText(history: unknown): Array<{ role: 'user' | 'friday'; text: string }> {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      (item): item is { role: 'user' | 'friday'; text: string } =>
        Boolean(item) &&
        (item.role === 'user' || item.role === 'friday') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .slice(-10)
    .map((item) => ({
      role: item.role,
      text: item.text.slice(0, 1200),
    }));
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/friday', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Cloud AI is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
          code: 'MISSING_API_KEY',
        });
        return;
      }

      const body = req.body ?? {};
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      const language = typeof body.language === 'string' ? body.language : 'en-IN';
      const personality = typeof body.personality === 'string' ? body.personality : 'friendly';
      const ownerName = typeof body.ownerName === 'string' ? body.ownerName.slice(0, 50) : 'Boss';
      const contextSummary = typeof body.contextSummary === 'string' ? body.contextSummary.slice(0, 1500) : '';
      const memories = Array.isArray(body.memories)
        ? body.memories
            .filter((m: unknown): m is { key: string; value: string; category: string } =>
              Boolean(m) && typeof (m as { key?: unknown }).key === 'string' && typeof (m as { value?: unknown }).value === 'string'
            )
            .slice(0, 30)
        : [];
      const history = sanitizeHistoryText(body.history);
      const attachment =
        body.attachment &&
        typeof body.attachment.data === 'string' &&
        typeof body.attachment.mimeType === 'string'
          ? {
              data: body.attachment.data,
              mimeType: body.attachment.mimeType,
              name: typeof body.attachment.name === 'string' ? body.attachment.name : 'attachment',
            }
          : null;

      if (!message && !attachment) {
        res.status(400).json({ error: 'Message or attachment is required.' });
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const systemInstruction = buildSystemInstruction({
        ownerName,
        language,
        personality,
        memories,
        contextSummary,
        todayIso,
      });

      const conversationPrefix = history
        .map((turn) => `${turn.role === 'user' ? 'User' : 'FRIDAY'}: ${turn.text}`)
        .join('\n');

      const composedPrompt = conversationPrefix
        ? `Recent conversation context:\n${conversationPrefix}\n\nLatest user message:\n${message || 'Analyze the attached file carefully.'}`
        : message || 'Analyze the attached file carefully.';

      const turn1Input = attachment
        ? [
            {
              type: attachment.mimeType.startsWith('image/') ? ('image' as const) : ('document' as const),
              mime_type: attachment.mimeType,
              data: attachment.data,
            },
            {
              type: 'text' as const,
              text: composedPrompt,
            },
          ]
        : composedPrompt;

      const interaction1 = await ai.interactions.create({
        model: 'gemini-helium',
        input: turn1Input,
        system_instruction: systemInstruction,
        tools: FRIDAY_TOOLS,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const pendingCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> =>
          step.type === 'function_call'
      );

      const collectedActions: Array<{ type: string; args: Record<string, unknown> }> = [];
      let finalInteraction = interaction1;

      if (pendingCalls.length > 0) {
        const resultSteps = pendingCalls.map((call) => {
          const args =
            call.arguments && typeof call.arguments === 'object'
              ? (call.arguments as Record<string, unknown>)
              : {};
          collectedActions.push({ type: call.name, args });

          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({
              status: 'queued_on_device',
              action: call.name,
              arguments: args,
              note:
                call.name === 'request_security_confirmation'
                  ? 'Confirmation card shown to the user. Wait for explicit approval.'
                  : call.name === 'get_weather'
                  ? 'Live Open-Meteo weather card will be fetched and displayed right below your reply.'
                  : 'Action applied locally in the user FRIDAY workspace.',
            }),
          };
        });

        const userStepContent = attachment
          ? [
              {
                type: attachment.mimeType.startsWith('image/') ? ('image' as const) : ('document' as const),
                mime_type: attachment.mimeType,
                data: attachment.data,
              },
              { type: 'text' as const, text: composedPrompt },
            ]
          : [{ type: 'text' as const, text: composedPrompt }];

        finalInteraction = await ai.interactions.create({
          model: 'gemini-helium',
          input: [
            { type: 'user_input' as const, content: userStepContent },
            ...(interaction1.steps ?? []),
            ...resultSteps,
          ],
          system_instruction: systemInstruction,
          tools: FRIDAY_TOOLS,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        });
      }

      const replyText =
        finalInteraction.output_text?.trim() ||
        interaction1.output_text?.trim() ||
        (collectedActions.length > 0
          ? 'Done, Boss! I have processed your request.'
          : 'I received your request, Boss, though I had no text response to display.');

      const sources1 = extractSources(interaction1 as unknown as { steps?: Array<Record<string, unknown>> });
      const sources2 = extractSources(finalInteraction as unknown as { steps?: Array<Record<string, unknown>> });
      const mergedSources = Array.from(
        new Map([...sources1, ...sources2].map((s) => [s.url, s])).values()
      ).slice(0, 6);

      res.json({
        reply: replyText,
        actions: collectedActions,
        sources: mergedSources,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Gemini request failed.';
      console.error('[/api/friday] error:', errorMessage);
      const status =
        errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')
          ? 429
          : errorMessage.includes('API_KEY_INVALID') || errorMessage.includes('PERMISSION_DENIED')
          ? 403
          : 500;
      res.status(status).json({
        error:
          status === 429
            ? 'API quota reached. Please try again shortly or use a billing-enabled key in Settings > Secrets.'
            : status === 403
            ? 'Please verify your API key in Settings > Secrets.'
            : 'Unable to reach Cloud AI right now. Offline commands still work instantly.',
        details: errorMessage,
      });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Gemini TTS unavailable without API key.' });
        return;
      }

      const body = req.body ?? {};
      const text = typeof body.text === 'string' ? body.text.trim().slice(0, 700) : '';
      const language = typeof body.language === 'string' ? body.language : 'en-IN';
      const voice =
        body.voice === 'Zephyr' || body.voice === 'Puck' || body.voice === 'Charon'
          ? body.voice
          : 'Kore';
      const personality = typeof body.personality === 'string' ? body.personality : 'friendly';

      if (!text) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      const style =
        personality === 'professional'
          ? 'Warm, crisp, articulate Indian female AI assistant voice. Clear and composed.'
          : personality === 'funny'
          ? 'Upbeat, friendly, lightly expressive Indian female AI assistant voice.'
          : 'Warm, calm, intelligent, natural Indian female AI assistant voice.';

      const ttsInteraction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = ttsInteraction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'No audio returned by TTS model.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS failed';
      console.error('[/api/tts] error:', msg);
      res.status(502).json({ error: 'Cloud voice unavailable.', details: msg });
    }
  });

  // Serve PWA manifest and service worker with explicit MIME types and headers
  const publicDir = path.resolve(__dirname, isProduction ? 'dist' : 'public');
  const sendManifest = (_req: express.Request, res: express.Response) => {
    const manifestPath = path.join(publicDir, 'manifest.webmanifest');
    if (fs.existsSync(manifestPath)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(manifestPath);
    } else {
      res.status(404).json({ error: 'Manifest not found' });
    }
  };
  app.get('/manifest.webmanifest', sendManifest);
  app.get('/manifest.json', sendManifest);
  app.get('/sw.js', (_req, res) => {
    const swPath = path.join(publicDir, 'sw.js');
    if (fs.existsSync(swPath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(swPath);
    } else {
      res.status(404).send('Service worker not found');
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FRIDAY server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start FRIDAY server:', err);
  process.exit(1);
});
