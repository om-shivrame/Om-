import { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'menu';
  onInstalledToast?: (msg: string) => void;
}

const SHARED_APP_URL = 'https://ais-pre-seeyfz3lvmcs7rdyjjl5qe-557136254026.asia-east1.run.app';

export function PWAInstallButton({ variant = 'primary', onInstalledToast }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Only hide in the in-game menu if already installed; always keep Get App accessible at the start screen
  if (isInstalled && variant === 'menu') return null;

  const handleClick = async () => {
    if (isInstallable && !isInstalled) {
      const ok = await install();
      if (ok) {
        onInstalledToast?.('Jalgaon Live installed on your device!');
        return;
      }
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    const url =
      typeof window !== 'undefined' &&
      !window.location.hostname.includes('ais-dev-') &&
      window.location.protocol === 'https:'
        ? window.location.origin
        : SHARED_APP_URL;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onInstalledToast?.('App link copied! Paste into pwabuilder.com for APK.');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      onInstalledToast?.(url);
    }
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-emerald-300 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
        >
          <Download className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">Get App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-transform active:translate-y-[1px]"
          style={{
            background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
            border: '1px solid rgba(187,247,208,0.72)',
            boxShadow: '0 3px 0 #14532d, inset 0 1px 1px rgba(255,255,255,0.4)',
          }}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>Get App</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div
            className="w-full max-w-sm rounded-3xl p-5 text-left text-white"
            style={{
              background: 'linear-gradient(165deg, #253042 0%, #131922 55%, #0a0e14 100%)',
              border: '1.5px solid rgba(255,255,255,0.22)',
              boxShadow: '0 7px 0 rgba(7,10,15,0.95), 0 24px 48px rgba(0,0,0,0.72)',
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <h3 className="font-display text-base font-bold text-white">
                  Get Jalgaon Live App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Close get app dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await install();
                  if (ok) {
                    setShowGuide(false);
                    onInstalledToast?.('Jalgaon Live installed on your device!');
                  }
                }}
                className="w-full mb-3.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer flex items-center justify-center gap-1.5"
                style={{
                  background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                  border: '1px solid rgba(187,247,208,0.65)',
                  boxShadow: '0 3px 0 #14532d',
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install Now (Full-Screen App)</span>
              </button>
            )}

            <div className="rounded-xl p-3 bg-white/5 border border-white/10 mb-3">
              <p className="text-[11px] font-bold text-emerald-300 uppercase tracking-wide mb-1.5">
                {isIOS ? 'iPhone / iPad Install' : 'Direct Phone / PC Install'}
              </p>
              {isIOS ? (
                <ol className="space-y-1.5 text-xs text-zinc-200 list-decimal pl-4 leading-relaxed">
                  <li>Open the app link in <strong>Safari</strong>.</li>
                  <li>Tap the <strong>Share</strong> button at the bottom.</li>
                  <li>Tap <strong>Add to Home Screen</strong> to install.</li>
                </ol>
              ) : (
                <ol className="space-y-1.5 text-xs text-zinc-200 list-decimal pl-4 leading-relaxed">
                  <li>Open the link below in <strong>Chrome or Edge</strong>.</li>
                  <li>Tap the menu (<strong>⋮</strong>) → <strong>Install App</strong> / <strong>Add to Home screen</strong>.</li>
                  <li>Launch <strong>JalgaonLive</strong> fullscreen anytime.</li>
                </ol>
              )}
            </div>

            <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-400/25 mb-3">
              <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wide mb-1.5">
                Download Android .APK File
              </p>
              <ol className="space-y-1.5 text-xs text-zinc-200 list-decimal pl-4 leading-relaxed">
                <li>Copy the app link below.</li>
                <li>Open <strong>pwabuilder.com</strong> and paste the link.</li>
                <li>Click <strong>Package for Stores → Android</strong> to download your signed <strong>.apk</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="w-full mt-2.5 py-2 rounded-lg text-[11px] font-semibold text-amber-100 bg-black/40 border border-amber-400/35 hover:bg-black/55 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-300" />}
                <span>{copied ? 'App Link Copied!' : 'Copy App Link'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
              style={{
                background: 'linear-gradient(180deg, #f59e0b 0%, #c2410c 100%)',
                border: '1px solid rgba(254,243,199,0.6)',
                boxShadow: '0 3px 0 #7c2d12',
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
