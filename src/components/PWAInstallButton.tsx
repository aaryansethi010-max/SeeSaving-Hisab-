import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  variant = 'sidebar',
}: {
  variant?: 'sidebar' | 'settings';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
          Installed on this device as an app.
        </p>
      );
    }
    return null;
  }

  // On Chromium / Android / Desktop when beforeinstallprompt fired
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'sidebar'
            ? 'w-full mb-1.5 flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-950 transition-colors'
            : 'inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors'
        }
      >
        <Download className={variant === 'sidebar' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        Install App
      </button>
    );
  }

  // In Settings, always provide a helpful install guide (Android Chrome / iOS Safari / APK info)
  if (variant === 'settings' || isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'sidebar'
              ? 'w-full mb-1.5 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors'
              : 'inline-flex items-center gap-1.5 rounded-lg border border-teal-700 dark:border-teal-500 bg-teal-50/60 dark:bg-teal-950/40 px-4 py-2 text-sm font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-950 transition-colors'
          }
        >
          <Smartphone className={variant === 'sidebar' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          {isIOS ? 'Install on iOS' : 'How to Install App'}
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pwa-guide-title"
              className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 id="pwa-guide-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isIOS ? 'Install on iPhone / iPad' : 'Install HisabBook App'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close guide"
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {isIOS ? (
                <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  <li>Tap the <strong>Share</strong> icon in Safari.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to launch HisabBook like a native app.</li>
                </ol>
              ) : (
                <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  <li>Open the published app link in <strong>Chrome</strong> on Android or desktop.</li>
                  <li>Tap the menu icon (<strong>⋮</strong>) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Need an Android <strong>.apk</strong> file? Paste your published HTTPS link into <strong>pwabuilder.com</strong> to package and download one.</li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-teal-700 py-2 text-sm font-medium text-white hover:bg-teal-800"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Offline Mode — Viewing cached data.
    </div>
  );
}
