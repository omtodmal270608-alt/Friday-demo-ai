import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { LanguageCode } from '../types/friday';
import { localized } from '../lib/defaults';

interface PWAInstallButtonProps {
  language: LanguageCode;
  variant?: 'compact' | 'panel';
}

export function PWAInstallButton({
  language,
  variant = 'compact',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <p className="text-xs text-emerald-300">
          {localized(
            language,
            'FRIDAY is already installed on this device.',
            'FRIDAY या डिव्हाइसवर आधीच इन्स्टॉल आहे.',
            'FRIDAY इस डिवाइस पर पहले से इंस्टॉल है।'
          )}
        </p>
      );
    }
    return null;
  }

  const label = localized(
    language,
    'Install App',
    'अ‍ॅप इन्स्टॉल करा',
    'ऐप इंस्टॉल करें'
  );

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'panel'
            ? 'min-h-[42px] px-4 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap'
            : 'min-h-[46px] px-4 rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/20 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap'
        }
      >
        <Download className="w-4 h-4" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install FRIDAY"
        >
          <div className="w-full max-w-sm bg-[#0b1220] border border-white/15 rounded-2xl p-6 space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-cyan-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-white">
                  {localized(
                    language,
                    'Install FRIDAY',
                    'FRIDAY इन्स्टॉल करा',
                    'FRIDAY इंस्टॉल करें'
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  {localized(
                    language,
                    'Open this page in Safari.',
                    'हे पेज Safari मध्ये उघडा.',
                    'यह पेज Safari में खोलें।'
                  )}
                </li>
                <li>
                  {localized(
                    language,
                    'Tap the Share button at the bottom.',
                    'खालील Share बटणावर टॅप करा.',
                    'नीचे Share बटन पर टैप करें।'
                  )}
                </li>
                <li>
                  {localized(
                    language,
                    'Tap Add to Home Screen, then Add.',
                    'Add to Home Screen निवडा आणि Add वर टॅप करा.',
                    'Add to Home Screen चुनें और Add पर टैप करें।'
                  )}
                </li>
              </ol>
            ) : (
              <ol className="text-sm text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  {localized(
                    language,
                    'Open the published FRIDAY link in Chrome or Edge.',
                    'Published लिंक Chrome किंवा Edge मध्ये उघडा.',
                    'Published लिंक Chrome या Edge में खोलें।'
                  )}
                </li>
                <li>
                  {localized(
                    language,
                    'Tap the browser menu (⋮) in the top corner.',
                    'वरच्या बाजूच्या मेन्यू (⋮) वर टॅप करा.',
                    'ऊपर दिए गए मेन्यू (⋮) पर टैप करें।'
                  )}
                </li>
                <li>
                  {localized(
                    language,
                    'Select Install app or Add to Home screen.',
                    'Install app किंवा Add to Home screen निवडा.',
                    'Install app या Add to Home screen चुनें।'
                  )}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer"
            >
              {localized(language, 'Got it', 'समजले', 'समझ गया')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
