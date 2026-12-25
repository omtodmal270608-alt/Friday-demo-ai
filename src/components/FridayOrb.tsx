import type { AssistantStatus } from '../types/friday';

interface FridayOrbProps {
  status: AssistantStatus;
  onClick: () => void;
  disabled?: boolean;
}

export function FridayOrb({ status, onClick, disabled }: FridayOrbProps) {
  const isListening = status === 'listening';
  const isThinking = status === 'thinking';
  const isSpeaking = status === 'speaking';
  const isError = status === 'error';

  const coreGradient = isListening
    ? 'radial-gradient(circle at 35% 30%, #e9d5ff 0%, #a855f7 36%, #581c87 72%, #130724 100%)'
    : isError
    ? 'radial-gradient(circle at 35% 30%, #fecdd3 0%, #e11d48 40%, #4c0519 78%, #16040a 100%)'
    : 'radial-gradient(circle at 35% 30%, #cffafe 0%, #00c8f0 34%, #0c4a6e 72%, #041322 100%)';

  const ringStroke = isListening
    ? 'rgba(192, 132, 252, 0.55)'
    : isError
    ? 'rgba(251, 113, 133, 0.5)'
    : 'rgba(0, 216, 245, 0.48)';

  const outerGlow = isListening
    ? '0 0 65px rgba(168, 85, 247, 0.48), inset 0 0 36px rgba(233, 213, 255, 0.35)'
    : isSpeaking
    ? '0 0 58px rgba(0, 216, 245, 0.45), inset 0 0 32px rgba(207, 250, 254, 0.38)'
    : isThinking
    ? '0 0 48px rgba(56, 189, 248, 0.35), inset 0 0 28px rgba(186, 230, 253, 0.25)'
    : isError
    ? '0 0 40px rgba(244, 63, 94, 0.35), inset 0 0 24px rgba(254, 205, 211, 0.25)'
    : '0 0 42px rgba(0, 216, 245, 0.28), inset 0 0 28px rgba(165, 243, 252, 0.24)';

  return (
    <div className="relative flex items-center justify-center w-[220px] h-[220px] sm:w-[252px] sm:h-[252px] mx-auto select-none">
      {/* Subtle outer pulse ripple when listening or speaking */}
      {(isListening || isSpeaking) && (
        <div
          className="absolute inset-4 rounded-full pointer-events-none orb-pulse-ring"
          style={{ border: `1.5px solid ${ringStroke}` }}
        />
      )}

      {/* Precision SVG orbital geometry */}
      <svg
        viewBox="0 0 240 240"
        className={`absolute inset-0 w-full h-full pointer-events-none ${
          isThinking ? 'orb-orbit-cw-fast' : 'orb-orbit-cw'
        }`}
        aria-hidden="true"
      >
        <circle
          cx="120"
          cy="120"
          r="108"
          fill="none"
          stroke={ringStroke}
          strokeOpacity="0.28"
          strokeWidth="1"
          strokeDasharray="6 10"
        />
        <circle
          cx="120"
          cy="120"
          r="94"
          fill="none"
          stroke={ringStroke}
          strokeOpacity="0.45"
          strokeWidth="1.25"
          strokeDasharray="48 160"
          strokeLinecap="round"
        />
      </svg>

      <svg
        viewBox="0 0 240 240"
        className="absolute inset-0 w-full h-full pointer-events-none orb-orbit-ccw"
        aria-hidden="true"
      >
        <circle
          cx="120"
          cy="120"
          r="101"
          fill="none"
          stroke={isListening ? '#c084fc' : '#22d3ee'}
          strokeOpacity="0.3"
          strokeWidth="1"
          strokeDasharray="24 90 12 110"
          strokeLinecap="round"
        />
      </svg>

      {/* Interactive central luminous core */}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={isListening ? 'Stop listening' : 'Talk to Friday'}
        className={`relative z-10 w-[144px] h-[144px] sm:w-[164px] sm:h-[164px] rounded-full flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-4 focus-visible:ring-offset-[#05080f] disabled:opacity-60 disabled:cursor-not-allowed ${
          isListening || isSpeaking ? 'orb-breathe-fast' : 'orb-breathe'
        }`}
        style={{
          background: coreGradient,
          boxShadow: outerGlow,
          border: `1.5px solid ${ringStroke}`,
        }}
      >
        {/* Subtle specular highlight */}
        <div
          className="absolute inset-3 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 56%)',
          }}
        />

        {/* Core glyph / live voice waveform */}
        {isListening || isSpeaking ? (
          <div className="relative z-10 flex items-center gap-1.5 h-10" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                className="w-1.5 rounded-full bg-white/95 orb-listen-bar"
                style={{
                  height: idx === 2 ? '36px' : idx === 1 || idx === 3 ? '26px' : '16px',
                  animationDelay: `${idx * 0.12}s`,
                }}
              />
            ))}
          </div>
        ) : (
          <span className="relative z-10 font-display text-5xl sm:text-[54px] font-semibold tracking-tight text-white/95 drop-shadow-[0_2px_18px_rgba(0,216,245,0.55)]">
            F
          </span>
        )}
      </button>
    </div>
  );
}
