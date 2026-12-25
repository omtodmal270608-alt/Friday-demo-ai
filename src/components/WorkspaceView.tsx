import { useState } from 'react';
import {
  AlarmClock,
  CalendarDays,
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StickyNote,
  Timer,
  Trash2,
} from 'lucide-react';
import type {
  AlarmItem,
  CalendarEvent,
  NoteItem,
  ReminderItem,
} from '../types/friday';
import { createId, formatTime12h } from '../lib/defaults';

interface WorkspaceViewProps {
  alarms: AlarmItem[];
  onSetAlarms: (alarms: AlarmItem[]) => void;
  notes: NoteItem[];
  onSetNotes: (notes: NoteItem[]) => void;
  reminders: ReminderItem[];
  onSetReminders: (reminders: ReminderItem[]) => void;
  events: CalendarEvent[];
  onSetEvents: (events: CalendarEvent[]) => void;
  timerRemainingSec: number | null;
  timerLabel: string;
  onStartTimer: (sec: number, label: string) => void;
  onCancelTimer: () => void;
  stopwatchElapsedSec: number;
  stopwatchRunning: boolean;
  onStopwatchToggle: () => void;
  onStopwatchReset: () => void;
}

function formatDuration(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WorkspaceView({
  alarms,
  onSetAlarms,
  notes,
  onSetNotes,
  reminders,
  onSetReminders,
  events,
  onSetEvents,
  timerRemainingSec,
  timerLabel,
  onStartTimer,
  onCancelTimer,
  stopwatchElapsedSec,
  stopwatchRunning,
  onStopwatchToggle,
  onStopwatchReset,
}: WorkspaceViewProps) {
  const [section, setSection] = useState<'alarms' | 'notes' | 'reminders' | 'calendar'>('alarms');

  // Form inputs
  const [alarmTime, setAlarmTime] = useState('07:00');
  const [alarmLabel, setAlarmLabel] = useState('');
  const [alarmRepeat, setAlarmRepeat] = useState<AlarmItem['repeat']>('once');
  const [timerMinutes, setTimerMinutes] = useState('5');

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCat, setNoteCat] = useState<NoteItem['category']>('general');

  const [remText, setRemText] = useState('');
  const [remDue, setRemDue] = useState('');

  const [evtTitle, setEvtTitle] = useState('');
  const [evtDate, setEvtDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evtTime, setEvtTime] = useState('11:00');

  const addAlarm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!alarmTime) return;
    onSetAlarms([
      {
        id: createId('alm'),
        time: alarmTime,
        label: alarmLabel.trim() || 'FRIDAY Alarm',
        repeat: alarmRepeat,
        enabled: true,
        createdAt: Date.now(),
      },
      ...alarms,
    ]);
    setAlarmLabel('');
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    const now = Date.now();
    onSetNotes([
      {
        id: createId('note'),
        title: noteTitle.trim() || noteContent.trim().slice(0, 32),
        content: noteContent.trim(),
        category: noteCat,
        createdAt: now,
        updatedAt: now,
      },
      ...notes,
    ]);
    setNoteTitle('');
    setNoteContent('');
  };

  const addReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remText.trim()) return;
    onSetReminders([
      {
        id: createId('rem'),
        text: remText.trim(),
        dueAt: remDue.trim() || undefined,
        contextTag: remDue.trim() ? 'time' : 'task',
        completed: false,
        createdAt: Date.now(),
      },
      ...reminders,
    ]);
    setRemText('');
    setRemDue('');
  };

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    onSetEvents(
      [
        ...events,
        {
          id: createId('evt'),
          title: evtTitle.trim(),
          date: evtDate,
          time: evtTime,
          createdAt: Date.now(),
        },
      ].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    );
    setEvtTitle('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Workspace
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Alarms, timers, notes, reminders, and calendar synced locally with your voice commands.
          </p>
        </div>

        {/* Interactive segmented filter */}
        <div className="flex items-center gap-1 p-1 bg-[#0b1220] border border-white/[0.08] rounded-xl overflow-x-auto">
          {(
            [
              { id: 'alarms', label: 'Alarms & Time' },
              { id: 'notes', label: 'Notes' },
              { id: 'reminders', label: 'Reminders' },
              { id: 'calendar', label: 'Calendar' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === tab.id
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {section === 'alarms' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Timer & Stopwatch */}
          <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Timer className="w-4 h-4 text-cyan-400" />
                Countdown Timer
              </div>
              {timerRemainingSec !== null ? (
                <div className="mt-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-4xl font-semibold text-cyan-300 tabular-nums">
                      {formatDuration(timerRemainingSec)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">{timerLabel}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelTimer}
                    className="min-h-[42px] px-4 rounded-xl border border-rose-400/30 text-rose-300 text-xs font-medium hover:bg-rose-500/10 cursor-pointer"
                  >
                    Cancel Timer
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={timerMinutes}
                    onChange={(e) => setTimerMinutes(e.target.value)}
                    aria-label="Timer minutes"
                    className="w-24 min-h-[42px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white tabular-nums focus:outline-none focus:border-cyan-400"
                  />
                  <span className="text-xs text-slate-400">min</span>
                  <button
                    type="button"
                    onClick={() => {
                      const mins = Math.max(1, Number(timerMinutes) || 1);
                      onStartTimer(mins * 60, `${mins} min timer`);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer"
                  >
                    Start Timer
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartTimer(30, '30 sec timer')}
                    className="min-h-[42px] px-3 rounded-xl border border-white/10 text-slate-300 text-xs hover:bg-white/[0.06] cursor-pointer"
                  >
                    30s
                  </button>
                </div>
              )}
            </div>

            <div className="pt-5 border-t border-white/[0.08]">
              <p className="text-sm font-semibold text-white">Stopwatch</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                <p className="font-mono text-3xl font-semibold text-white tabular-nums">
                  {stopwatchElapsedSec.toFixed(1)}s
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onStopwatchToggle}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-xs font-medium hover:bg-cyan-500/25 cursor-pointer"
                  >
                    {stopwatchRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {stopwatchRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={onStopwatchReset}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-white/10 text-slate-300 text-xs hover:bg-white/[0.06] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Alarms */}
          <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <AlarmClock className="w-4 h-4 text-cyan-400" />
              Alarms
            </div>

            <form onSubmit={addAlarm} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="time"
                value={alarmTime}
                onChange={(e) => setAlarmTime(e.target.value)}
                required
                className="sm:col-span-4 min-h-[42px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white tabular-nums focus:outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={alarmLabel}
                onChange={(e) => setAlarmLabel(e.target.value)}
                placeholder="Label (e.g. Wake up)"
                className="sm:col-span-5 min-h-[42px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="sm:col-span-3 min-h-[42px] rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
              <select
                value={alarmRepeat}
                onChange={(e) => setAlarmRepeat(e.target.value as AlarmItem['repeat'])}
                aria-label="Alarm repeat"
                className="sm:col-span-12 min-h-[40px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-xs text-slate-300 focus:outline-none focus:border-cyan-400"
              >
                <option value="once">Repeat: Once</option>
                <option value="daily">Repeat: Every day</option>
                <option value="weekdays">Repeat: Weekdays</option>
                <option value="weekends">Repeat: Weekends</option>
              </select>
            </form>

            {alarms.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                No alarms set. Try saying "Set alarm for 7 AM".
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {alarms.map((alarm) => (
                  <div key={alarm.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-xl font-semibold text-white tabular-nums">
                        {formatTime12h(alarm.time)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {alarm.label} · {alarm.repeat}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onSetAlarms(
                            alarms.map((a) =>
                              a.id === alarm.id ? { ...a, enabled: !a.enabled } : a
                            )
                          )
                        }
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          alarm.enabled
                            ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                            : 'border border-white/10 text-slate-400'
                        }`}
                      >
                        {alarm.enabled ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetAlarms(alarms.filter((a) => a.id !== alarm.id))}
                        aria-label="Delete alarm"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'notes' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={addNote}
            className="lg:col-span-5 bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <StickyNote className="w-4 h-4 text-cyan-400" />
              New Note
            </div>
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Title (optional)"
              className="w-full min-h-[42px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write your note, study point, or shopping item..."
              rows={4}
              required
              className="w-full rounded-xl bg-[#05080f] border border-white/10 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <div className="flex items-center gap-2">
              <select
                value={noteCat}
                onChange={(e) => setNoteCat(e.target.value as NoteItem['category'])}
                className="flex-1 min-h-[42px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-xs text-slate-300"
              >
                <option value="general">General</option>
                <option value="shopping">Shopping</option>
                <option value="study">Study</option>
                <option value="idea">Idea</option>
              </select>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {notes.length === 0 ? (
              <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-8 text-center text-sm text-slate-400">
                No notes yet. Create one here or say "Note buy milk tomorrow".
              </div>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-4 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 capitalize">
                      {note.category} · {new Date(note.createdAt).toLocaleDateString()}
                    </p>
                    <h3 className="text-base font-semibold text-white mt-0.5">{note.title}</h3>
                    <p className="text-sm text-slate-300 mt-1 whitespace-pre-wrap break-words">
                      {note.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetNotes(notes.filter((n) => n.id !== note.id))}
                    aria-label="Delete note"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {section === 'reminders' && (
        <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-5">
          <form onSubmit={addReminder} className="grid sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={remText}
              onChange={(e) => setRemText(e.target.value)}
              placeholder="Remind me to drink water..."
              required
              className="sm:col-span-6 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={remDue}
              onChange={(e) => setRemDue(e.target.value)}
              placeholder="When (e.g. 5 PM, daily)"
              className="sm:col-span-4 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="sm:col-span-2 min-h-[44px] rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer"
            >
              Add
            </button>
          </form>

          {reminders.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No reminders saved. Say "Remind me to exercise every morning".
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {reminders.map((rem) => (
                <div key={rem.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onSetReminders(
                        reminders.map((r) =>
                          r.id === rem.id ? { ...r, completed: !r.completed } : r
                        )
                      )
                    }
                    className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    {rem.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm ${
                          rem.completed ? 'line-through text-slate-500' : 'text-white'
                        }`}
                      >
                        {rem.text}
                      </p>
                      {(rem.dueAt || rem.contextTag) && (
                        <p className="text-xs text-slate-400 mt-0.5 capitalize">
                          {[rem.dueAt, rem.contextTag].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetReminders(reminders.filter((r) => r.id !== rem.id))}
                    aria-label="Delete reminder"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'calendar' && (
        <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <CalendarDays className="w-4 h-4 text-cyan-400" />
            Schedule Event
          </div>
          <form onSubmit={addEvent} className="grid sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={evtTitle}
              onChange={(e) => setEvtTitle(e.target.value)}
              placeholder="Meeting title"
              required
              className="sm:col-span-5 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <input
              type="date"
              value={evtDate}
              onChange={(e) => setEvtDate(e.target.value)}
              className="sm:col-span-3 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white tabular-nums"
            />
            <input
              type="time"
              value={evtTime}
              onChange={(e) => setEvtTime(e.target.value)}
              className="sm:col-span-2 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white tabular-nums"
            />
            <button
              type="submit"
              className="sm:col-span-2 min-h-[44px] rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer"
            >
              Add
            </button>
          </form>

          {events.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No upcoming events. Ask FRIDAY: "Schedule a meeting tomorrow at 11 AM".
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {events.map((evt) => (
                <div key={evt.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-white">{evt.title}</p>
                    <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {evt.date} · {formatTime12h(evt.time)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetEvents(events.filter((e) => e.id !== evt.id))}
                    aria-label="Delete event"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
