import {
  AirVent,
  Blinds,
  Fan,
  Lamp,
  Lock,
  Play,
  Plug,
  ShieldAlert,
  Tv,
  Unlock,
} from 'lucide-react';
import type { LanguageCode, RoutineDefinition, SmartDevice } from '../types/friday';
import { ROUTINES } from '../lib/defaults';

interface RoutinesViewProps {
  language: LanguageCode;
  devices: SmartDevice[];
  onToggleDevice: (device: SmartDevice) => void;
  onUpdateDeviceLevel: (id: string, level: number) => void;
  onRunRoutine: (routineId: RoutineDefinition['id']) => void;
}

function getDeviceIcon(type: SmartDevice['type'], isOn: boolean) {
  const cls = `w-5 h-5 ${isOn ? 'text-cyan-400' : 'text-slate-500'}`;
  switch (type) {
    case 'light':
      return <Lamp className={cls} />;
    case 'fan':
      return <Fan className={cls} />;
    case 'ac':
      return <AirVent className={cls} />;
    case 'tv':
      return <Tv className={cls} />;
    case 'curtains':
      return <Blinds className={cls} />;
    case 'plug':
      return <Plug className={cls} />;
    case 'lock':
      return isOn ? (
        <Lock className="w-5 h-5 text-emerald-400" />
      ) : (
        <Unlock className="w-5 h-5 text-amber-400" />
      );
  }
}

export function RoutinesView({
  language,
  devices,
  onToggleDevice,
  onUpdateDeviceLevel,
  onRunRoutine,
}: RoutinesViewProps) {
  const localizedTitle = (r: RoutineDefinition) =>
    language === 'mr-IN' ? r.titleMr : language === 'hi-IN' ? r.titleHi : r.title;

  const localizedDeviceName = (d: SmartDevice) =>
    language === 'mr-IN' ? d.nameMr : language === 'hi-IN' ? d.nameHi : d.name;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
          Routines & Smart Home
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Trigger multi-step routines and manage connected device states (simulated locally until paired with Home Assistant or Matter).
        </p>
      </div>

      {/* Routines */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">Daily Routines</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROUTINES.map((routine) => (
            <div
              key={routine.id}
              className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  {localizedTitle(routine)}
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  {routine.description}
                </p>
                <p className="text-[11px] text-slate-400 mt-3">
                  {routine.actionsSummary.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRunRoutine(routine.id)}
                className="w-full min-h-[42px] rounded-xl bg-cyan-500/15 border border-cyan-400/25 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Run Routine
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Devices */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">Home Devices</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {devices.map((device) => (
            <div
              key={device.id}
              className="bg-[#0b1220] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] text-slate-400">{device.room}</p>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    {localizedDeviceName(device)}
                  </p>
                </div>
                {getDeviceIcon(device.type, device.isOn)}
              </div>

              {device.type === 'ac' && (
                <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                  <span>Target Temp</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDeviceLevel(device.id, Math.max(16, (device.level ?? 24) - 1))
                      }
                      className="w-7 h-7 rounded-lg border border-white/15 hover:bg-white/[0.08] cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-mono font-semibold text-white">
                      {device.level ?? 24}°C
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDeviceLevel(device.id, Math.min(30, (device.level ?? 24) + 1))
                      }
                      className="w-7 h-7 rounded-lg border border-white/15 hover:bg-white/[0.08] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {device.type === 'fan' && (
                <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                  <span>Speed</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onUpdateDeviceLevel(device.id, spd)}
                        className={`w-6 h-6 rounded text-[11px] cursor-pointer ${
                          (device.level ?? 3) === spd
                            ? 'bg-cyan-500 text-slate-950 font-semibold'
                            : 'border border-white/10 text-slate-400'
                        }`}
                      >
                        {spd}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {device.type === 'light' && device.isOn && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>Brightness</span>
                    <span>{device.level ?? 80}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={device.level ?? 80}
                    onChange={(e) => onUpdateDeviceLevel(device.id, Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => onToggleDevice(device)}
                className={`w-full min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  device.type === 'lock'
                    ? device.isOn
                      ? 'border border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                      : 'border border-amber-400/30 bg-amber-500/10 text-amber-300'
                    : device.isOn
                    ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    : 'border border-white/15 text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                {device.highRisk && device.isOn && <ShieldAlert className="w-3.5 h-3.5" />}
                {device.type === 'lock'
                  ? device.isOn
                    ? 'Locked (Tap to Unlock)'
                    : 'Unlocked (Tap to Lock)'
                  : device.type === 'curtains'
                  ? device.isOn
                    ? 'Open'
                    : 'Closed'
                  : device.isOn
                  ? 'On'
                  : 'Off'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
