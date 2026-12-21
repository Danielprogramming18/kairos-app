import { createRoot } from 'react-dom/client';
import '@fontsource-variable/vazirmatn';
import App from './App.tsx';
import { PlanningProvider } from './app/PlanningContext';
import { OnboardingGate } from './components/OnboardingGate';
import { PlatformProvider } from './app/PlatformContext.tsx';
import './index.css';
import './valorost.css';

// Restore the app's normal URL and relative paths after loading the fresh entry.
const freshEntry = location.pathname.endsWith('/kairos-intro/latest.html');
if (freshEntry) {
  const home = new URL('../', location.href);
  home.hash = location.hash;
  if (new URLSearchParams(location.search).get("intro") === "1") home.searchParams.set("intro", "1");
  history.replaceState(history.state, '', home);
}

/**
 * Platform-aware Service Worker strategy:
 * - In Windows Desktop (Tauri / WebView2 / tauri.localhost / __KAIROS_DESKTOP_BRIDGE__),
 *   Android WebView (file: / KairosAndroidBridge), or Dev mode:
 *   All assets are already packaged locally on disk. Unregister any Service Worker so
 *   WebView2/WebView never serves stale cached bundles after an application update.
 * - In production Web (standard http/https browser origin):
 *   Register `./sw.js` for offline PWA support.
 */
if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  const win = window as unknown as Record<string, unknown>;
  const protocol = window.location?.protocol || '';
  const hostname = window.location?.hostname || '';
  const isNativeDesktopOrAndroidHost =
    Boolean(win.__KAIROS_DESKTOP_BRIDGE__) ||
    Boolean(win.__TAURI_INTERNALS__) ||
    Boolean(win.KairosAndroidBridge) ||
    protocol === 'file:' ||
    protocol === 'tauri:' ||
    hostname === 'tauri.localhost' ||
    hostname.endsWith('.tauri.localhost');

  if (import.meta.env.DEV || isNativeDesktopOrAndroidHost) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
      })
      .catch(() => {});
  } else if (protocol === 'https:' || protocol === 'http:') {
    const workers = navigator.serviceWorker;
    const build = document.querySelector<HTMLMetaElement>('meta[name="kairos-build"]')?.content;
    async function checkInstalledBuild() {
      if (!build || !workers.controller || document.querySelector('.vr-update')) return;
      try {
        const response = await fetch('./index.html', {cache:'no-store'});
        if (!response.ok) return;
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        const installed = html.querySelector<HTMLMetaElement>('meta[name="kairos-build"]')?.content;
        if (!installed || installed === build || document.querySelector('.vr-update')) return;
        // Let the user finish editing before switching builds.
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'vr-update';
        button.textContent = 'نسخهٔ جدید آماده است · به‌روزرسانی';
        button.onclick = () => location.reload();
        document.body.append(button);
      } catch { /* Offline use can continue on the current build. */ }
    }
    workers.addEventListener('controllerchange', checkInstalledBuild);
    window.addEventListener('load', async () => {
      try {
        const registration = await workers.register('./sw.js', {scope:'./', updateViaCache:'none'});
        let lastCheck = Date.now();
        const update = () => {
          if (document.hidden || !navigator.onLine || Date.now() - lastCheck < 60000) return;
          lastCheck = Date.now();
          void registration.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', update);
        window.addEventListener('online', update);
        if (registration.active && !registration.installing) await registration.update();
        if (!freshEntry && !registration.installing && !registration.waiting) await checkInstalledBuild();
      } catch { /* The website also runs without offline support. */ }
    });
  }
}

try { localStorage.removeItem('kairos_github_config_v1'); } catch { /* Storage may be unavailable. */ }

if (location.search !== '?kairosStorageTransfer=1') createRoot(document.getElementById('root')!).render(
  <PlatformProvider>
    <PlanningProvider><OnboardingGate><App /></OnboardingGate></PlanningProvider>
  </PlatformProvider>
);
