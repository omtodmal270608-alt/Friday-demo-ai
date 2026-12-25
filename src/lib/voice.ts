import type { GeminiVoiceName, LanguageCode, PersonalityMode } from '../types/friday';

let activeAudio: HTMLAudioElement | null = null;
let speechAbortController: AbortController | null = null;

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`#>~]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 650);
}

export function stopAllSpeech(): void {
  if (speechAbortController) {
    speechAbortController.abort();
    speechAbortController = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function pickBrowserVoice(lang: LanguageCode): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const langPrefix = lang.split('-')[0].toLowerCase();
  const femaleHints = ['female', 'samantha', 'karen', 'moira', 'tessa', 'veena', 'lekha', 'heera', 'swara', 'aarohi', 'neerja', 'google हिन्दी', 'google मराठी'];

  const exactLang = voices.filter((v) => v.lang.toLowerCase() === lang.toLowerCase());
  const samePrefix = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  const candidates = exactLang.length ? exactLang : samePrefix.length ? samePrefix : voices;

  const femaleMatch = candidates.find((v) =>
    femaleHints.some((hint) => v.name.toLowerCase().includes(hint))
  );
  return femaleMatch || candidates[0] || null;
}

export function speakWithBrowser(
  text: string,
  lang: LanguageCode,
  rate: number,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    onEnd?.();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(cleaned);
  utterance.lang = lang;
  utterance.rate = Math.min(1.35, Math.max(0.75, rate));
  utterance.pitch = 1.04;
  const chosenVoice = pickBrowserVoice(lang);
  if (chosenVoice) {
    utterance.voice = chosenVoice;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

export async function speakText(options: {
  text: string;
  language: LanguageCode;
  voiceEngine: 'gemini' | 'browser';
  geminiVoice: GeminiVoiceName;
  personality: PersonalityMode;
  speakingRate: number;
  offlineOnly: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  stopAllSpeech();
  const cleaned = cleanTextForSpeech(options.text);
  if (!cleaned) {
    options.onEnd?.();
    return;
  }

  const shouldTryGemini =
    options.voiceEngine === 'gemini' &&
    !options.offlineOnly &&
    (typeof navigator === 'undefined' || navigator.onLine);

  if (!shouldTryGemini) {
    speakWithBrowser(cleaned, options.language, options.speakingRate, options.onStart, options.onEnd);
    return;
  }

  try {
    speechAbortController = new AbortController();
    options.onStart?.();

    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleaned,
        language: options.language,
        voice: options.geminiVoice,
        personality: options.personality,
      }),
      signal: speechAbortController.signal,
    });

    if (!response.ok) {
      throw new Error('TTS endpoint unavailable');
    }

    const data = (await response.json()) as { audioBase64?: string; mimeType?: string };
    if (!data.audioBase64) {
      throw new Error('No audio returned');
    }

    const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
    audio.playbackRate = Math.min(1.35, Math.max(0.75, options.speakingRate));
    activeAudio = audio;

    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      options.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      speakWithBrowser(cleaned, options.language, options.speakingRate, options.onStart, options.onEnd);
    };

    await audio.play();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      options.onEnd?.();
      return;
    }
    // Seamless fallback to browser speech synthesis so FRIDAY always has a voice
    speakWithBrowser(cleaned, options.language, options.speakingRate, options.onStart, options.onEnd);
  }
}

export function playChime(type: 'wake' | 'alert' | 'confirm' = 'wake'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      type === 'alert'
        ? [880, 1174.66, 880, 1174.66]
        : type === 'confirm'
        ? [523.25, 659.25]
        : [587.33, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'alert' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.24);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // AudioContext blocked or unavailable
  }
}
