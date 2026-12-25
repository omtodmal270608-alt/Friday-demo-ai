import {
  Check,
  CloudRain,
  ExternalLink,
  ShieldAlert,
  Volume2,
  Wind,
  Droplets,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../types/friday';

interface ChatMessageItemProps {
  message: ChatMessage;
  onSpeak: (text: string) => void;
  onConfirmAction: (messageId: string, confirmed: boolean) => void;
}

function formatClockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function ChatMessageItem({
  message,
  onSpeak,
  onConfirmAction,
}: ChatMessageItemProps) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      <div
        className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
          isUser
            ? 'bg-cyan-500/15 text-slate-100 border border-cyan-400/25'
            : message.isError
            ? 'bg-rose-500/10 text-rose-100 border border-rose-400/25'
            : 'bg-[#0d1626] text-slate-100 border border-white/[0.08]'
        }`}
      >
        {message.attachmentPreview && (
          <div className="mb-2.5 overflow-hidden rounded-xl border border-white/10">
            <img
              src={message.attachmentPreview}
              alt={message.attachmentName || 'Attached image'}
              referrerPolicy="no-referrer"
              className="max-h-48 w-full object-cover"
            />
          </div>
        )}
        {!message.attachmentPreview && message.attachmentName && (
          <p className="mb-1.5 text-xs text-cyan-300/90 font-medium">
            Attached: {message.attachmentName}
          </p>
        )}

        <p className="whitespace-pre-wrap break-words">{message.text}</p>

        {/* Live Weather inline card */}
        {message.weather && (
          <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">
                {message.weather.city}
                {message.weather.country ? `, ${message.weather.country}` : ''} · Open-Meteo
              </p>
              <p className="font-display text-2xl font-semibold text-white tabular-nums mt-0.5">
                {message.weather.temperature}°C{' '}
                <span className="text-sm font-normal text-cyan-300">
                  {message.weather.conditionLabel}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-cyan-400" />
                {message.weather.humidity}%
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-cyan-400" />
                {message.weather.windSpeed} km/h
              </span>
              {typeof message.weather.precipitationProbability === 'number' && (
                <span className="inline-flex items-center gap-1">
                  <CloudRain className="w-3.5 h-3.5 text-cyan-400" />
                  {message.weather.precipitationProbability}%
                </span>
              )}
            </div>
          </div>
        )}

        {/* Executed actions quiet line */}
        {message.executedActions && message.executedActions.length > 0 && (
          <p className="mt-2.5 pt-2 border-t border-white/[0.07] text-xs text-cyan-300/90">
            Completed: {message.executedActions.join(' · ')}
          </p>
        )}

        {/* Security Confirmation prompt */}
        {message.confirmation && (
          <div className="mt-3 pt-3 border-t border-white/10">
            <div className="flex items-start gap-2.5">
              <ShieldAlert
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  message.confirmation.risk === 'high'
                    ? 'text-rose-400'
                    : 'text-amber-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">
                  {message.confirmation.title}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  {message.confirmation.description}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 capitalize">
                  {message.confirmation.risk} risk action
                </p>

                {message.confirmation.resolved ? (
                  <p
                    className={`mt-2 text-xs font-medium ${
                      message.confirmation.resolved === 'confirmed'
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {message.confirmation.resolved === 'confirmed'
                      ? 'Confirmed by you.'
                      : 'Cancelled.'}
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onConfirmAction(message.id, true)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => onConfirmAction(message.id, false)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg border border-white/15 text-slate-200 text-xs font-medium hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Clickable app/search links */}
        {message.links && message.links.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.links.map((link) => (
              <a
                key={link.url + link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-400/25 text-cyan-200 text-xs font-medium hover:bg-cyan-500/20 transition-colors"
              >
                <span>{link.label}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ))}
          </div>
        )}

        {/* Verified Google Search sources */}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-white/[0.07]">
            <p className="text-[11px] text-slate-400 mb-1.5">Sources</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {message.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-cyan-300/90 hover:text-cyan-200 underline underline-offset-2 truncate max-w-[220px]"
                >
                  {src.title || src.url.replace(/^https?:\/\//, '').split('/')[0]}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quiet unboxed metadata line */}
      <div className="mt-1.5 px-1 flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
        <span>{isUser ? 'You' : 'FRIDAY'}</span>
        {!isUser && message.engine && (
          <>
            <span aria-hidden="true">·</span>
            <span>
              {message.engine === 'offline'
                ? 'Offline'
                : message.engine === 'weather'
                ? 'Weather'
                : 'Cloud AI'}
            </span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span>{formatClockTime(message.timestamp)}</span>
        {!isUser && (
          <button
            type="button"
            onClick={() => onSpeak(message.text)}
            aria-label="Read reply aloud"
            className="ml-1 p-1 rounded text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
