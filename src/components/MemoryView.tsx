import { useState } from 'react';
import { Brain, Lock, Plus, Search, Trash2 } from 'lucide-react';
import type { FridaySettings, MemoryCategory, MemoryItem } from '../types/friday';
import { createId } from '../lib/defaults';

interface MemoryViewProps {
  memories: MemoryItem[];
  onSetMemories: (memories: MemoryItem[]) => void;
  settings: FridaySettings;
  onUpdateSettings: (partial: Partial<FridaySettings>) => void;
  onClearConversation: () => void;
}

export function MemoryView({
  memories,
  onSetMemories,
  settings,
  onUpdateSettings,
  onClearConversation,
}: MemoryViewProps) {
  const [query, setQuery] = useState('');
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('preference');

  const filtered = memories.filter(
    (m) =>
      m.key.toLowerCase().includes(query.toLowerCase()) ||
      m.value.toLowerCase().includes(query.toLowerCase()) ||
      m.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim() || !value.trim()) return;
    onSetMemories([
      {
        id: createId('mem'),
        key: key.trim(),
        value: value.trim(),
        category,
        createdAt: Date.now(),
      },
      ...memories,
    ]);
    setKey('');
    setValue('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Personal Memory
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Control what FRIDAY remembers across conversations. Stored locally in this browser.
          </p>
        </div>

        <button
          type="button"
          onClick={onClearConversation}
          className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/[0.06] cursor-pointer whitespace-nowrap shrink-0"
        >
          Clear Chat History
        </button>
      </div>

      {/* Privacy switches */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Brain className="w-5 h-5 text-cyan-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Long-Term Memory</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Allow FRIDAY to recall saved preferences and relationships.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ longTermMemoryEnabled: !settings.longTermMemoryEnabled })
            }
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              settings.longTermMemoryEnabled
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-white/15 text-slate-400'
            }`}
          >
            {settings.longTermMemoryEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-purple-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Private Mode</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Temporary session — skip saving chat history or new memories.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ privateMode: !settings.privateMode })}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
              settings.privateMode
                ? 'bg-purple-500 text-white'
                : 'border border-white/15 text-slate-400'
            }`}
          >
            {settings.privateMode ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Add new memory */}
      <form
        onSubmit={handleAdd}
        className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 grid sm:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Topic (e.g. Favourite colour)"
          required
          className="sm:col-span-4 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Value (e.g. Black)"
          required
          className="sm:col-span-4 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as MemoryCategory)}
          aria-label="Memory category"
          className="sm:col-span-2 min-h-[44px] rounded-xl bg-[#05080f] border border-white/10 px-3 text-xs text-slate-200"
        >
          <option value="preference">Preference</option>
          <option value="relationship">Relationship</option>
          <option value="personal">Personal</option>
          <option value="task">Task</option>
        </select>
        <button
          type="submit"
          className="sm:col-span-2 min-h-[44px] rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Save
        </button>
      </form>

      {/* Search + list */}
      <div className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved memories..."
            className="w-full min-h-[42px] rounded-xl bg-[#05080f] border border-white/10 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">
            No memories found. Try saying "Remember that my favourite colour is black".
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filtered.map((mem) => (
              <div key={mem.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400 capitalize">
                    {mem.category} · {new Date(mem.createdAt).toLocaleDateString()}
                  </p>
                  <p className="text-sm text-white mt-0.5">
                    <span className="font-semibold">{mem.key}:</span>{' '}
                    <span className="text-slate-200">{mem.value}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSetMemories(memories.filter((m) => m.id !== mem.id))}
                  aria-label="Delete memory"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
