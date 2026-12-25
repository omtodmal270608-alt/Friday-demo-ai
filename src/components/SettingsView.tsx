import { useState } from 'react';
import { Download, Trash2, Volume2 } from 'lucide-react';
import type {
  FridaySettings,
  GeminiVoiceName,
  LanguageCode,
  PersonalityMode,
} from '../types/friday';
import { exportFridayData } from '../lib/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: FridaySettings;
  onUpdateSettings: (partial: Partial<FridaySettings>) => void;
  onTestVoice: () => void;
  onClearAllData: () => void;
  hasServerAi: boolean;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onTestVoice,
  onClearAllData,
  hasServerAi,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleExport = () => {
    const json = exportFridayData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `friday-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure FRIDAY's identity, language, natural female AI voice, intelligence mode, and privacy controls.
        </p>
      </div>

      {/* Identity & Language */}
      <section className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-5">
        <h2 className="text-base font-semibold text-white">Identity & Language</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs text-slate-400">Call me</span>
            <input
              type="text"
              value={settings.ownerName}
              onChange={(e) => onUpdateSettings({ ownerName: e.target.value.slice(0, 40) })}
              placeholder="Boss"
              className="w-full min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs text-slate-400">Default Weather City</span>
            <input
              type="text"
              value={settings.defaultCity}
              onChange={(e) => onUpdateSettings({ defaultCity: e.target.value.slice(0, 50) })}
              placeholder="Pune"
              className="w-full min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs text-slate-400">Language</span>
            <select
              value={settings.language}
              onChange={(e) => onUpdateSettings({ language: e.target.value as LanguageCode })}
              className="w-full min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="en-IN">English (India)</option>
              <option value="mr-IN">मराठी (Marathi)</option>
              <option value="hi-IN">हिंदी (Hindi)</option>
            </select>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs text-slate-400">Personality</span>
            <select
              value={settings.personality}
              onChange={(e) => onUpdateSettings({ personality: e.target.value as PersonalityMode })}
              className="w-full min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="friendly">Friendly & Warm</option>
              <option value="professional">Professional & Crisp</option>
              <option value="funny">Light & Funny</option>
            </select>
          </label>
        </div>
      </section>

      {/* Voice */}
      <section className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-white">Female AI Voice</h2>
          <button
            type="button"
            onClick={onTestVoice}
            className="min-h-[38px] px-3.5 rounded-xl bg-cyan-500/15 border border-cyan-400/25 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Test Voice
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs text-slate-400">Voice Engine</span>
            <select
              value={settings.voiceEngine}
              onChange={(e) =>
                onUpdateSettings({ voiceEngine: e.target.value as 'gemini' | 'browser' })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white"
            >
              <option value="gemini">Natural AI Voice (with Offline Fallback)</option>
              <option value="browser">Device Built-in Voice (Instant Offline)</option>
            </select>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs text-slate-400">Voice Persona</span>
            <select
              value={settings.geminiVoice}
              onChange={(e) =>
                onUpdateSettings({ geminiVoice: e.target.value as GeminiVoiceName })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white"
            >
              <option value="Kore">Kore (Female — Warm & Clear)</option>
              <option value="Zephyr">Zephyr (Female — Bright & Smooth)</option>
              <option value="Puck">Puck (Male — Energetic)</option>
              <option value="Charon">Charon (Male — Deep & Calm)</option>
            </select>
          </label>
        </div>

        <label className="block space-y-2">
          <div className="flex justify-between text-xs text-slate-400 tabular-nums">
            <span>Speaking Speed</span>
            <span>{settings.speakingRate.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min="0.75"
            max="1.35"
            step="0.05"
            value={settings.speakingRate}
            onChange={(e) => onUpdateSettings({ speakingRate: Number(e.target.value) })}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </label>

        <div className="divide-y divide-white/[0.06]">
          <ToggleRow
            title="Auto-Speak Replies"
            desc="Automatically speak FRIDAY's responses aloud."
            checked={settings.autoSpeak}
            onToggle={() => onUpdateSettings({ autoSpeak: !settings.autoSpeak })}
          />
          <ToggleRow
            title="Silent Text-Only Mode"
            desc="Disable all spoken audio output."
            checked={settings.silentMode}
            onToggle={() => onUpdateSettings({ silentMode: !settings.silentMode })}
          />
          <ToggleRow
            title="Offline-Only Mode"
            desc="Run only local offline commands (skip Cloud AI requests)."
            checked={settings.offlineOnly}
            onToggle={() => onUpdateSettings({ offlineOnly: !settings.offlineOnly })}
          />
          <ToggleRow
            title="Hands-Free Wake Listening"
            desc="Listen continuously in this active tab for 'Hey Friday' (browser dependent)."
            checked={settings.wakeWordEnabled}
            onToggle={() => onUpdateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })}
          />
        </div>
      </section>

      {/* Capabilities & Data */}
      <section className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-white">Intelligence & Data</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Hybrid mode: {hasServerAi ? 'Cloud AI connected for Marathi/Hindi/English conversation, live web search, and image understanding.' : 'Offline commands active. Configure Cloud AI key in Secrets for full conversation.'} Native OS features such as silent cellular calling, flashlight, and always-on lock-screen wake word require a companion Android APK.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <PWAInstallButton language={settings.language} variant="panel" />

          <button
            type="button"
            onClick={handleExport}
            className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/[0.06] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Local Backup
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="min-h-[42px] px-4 rounded-xl border border-rose-400/30 text-xs font-medium text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete All Local Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 cursor-pointer"
              >
                Confirm Delete Everything
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[42px] px-3 rounded-xl border border-white/15 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ToggleRow({
  title,
  desc,
  checked,
  onToggle,
}: {
  title: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="py-3 flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-white">{title}</p>
        <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
          checked ? 'bg-cyan-500 text-slate-950' : 'border border-white/15 text-slate-400'
        }`}
      >
        {checked ? 'On' : 'Off'}
      </button>
    </div>
  );
}
