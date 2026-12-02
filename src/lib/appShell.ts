const STORAGE_KEY = "pgease_app_shell";

function hasWindow(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function isCapacitorNative(): boolean {
  if (!hasWindow()) return false;
  const w = window as any;
  if (w.Capacitor?.isNativePlatform && typeof w.Capacitor.isNativePlatform === "function") {
    return w.Capacitor.isNativePlatform();
  }
  if (w.Capacitor?.getPlatform && typeof w.Capacitor.getPlatform === "function") {
    return w.Capacitor.getPlatform() !== "web";
  }
  return false;
}

function readQueryFlag(): boolean | null {
  if (!hasWindow()) return null;
  const value = new URLSearchParams(window.location.search).get("app");
  if (value === "1") return true;
  if (value === "0") return false;
  return null;
}

function readUserAgentFlag(): boolean {
  if (!hasWindow()) return false;
  return /PGEaseApp/i.test(window.navigator.userAgent || "");
}

export function isAppShell(): boolean {
  if (!hasWindow()) return false;
  return document.documentElement.classList.contains("pgease-native");
}

export function initAppShell(): boolean {
  if (!hasWindow()) return false;

  const query = readQueryFlag();
  const fromUa = readUserAgentFlag();
  const fromNative = isCapacitorNative();

  if (query === false) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    document.documentElement.classList.remove("pgease-native");
    delete document.documentElement.dataset.appShell;
    return false;
  }

  let stored = false;
  try {
    stored = window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    stored = false;
  }

  const enabled = query === true || fromUa || fromNative || stored;

  if (query === true || fromUa || fromNative) {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (enabled) {
    document.documentElement.classList.add("pgease-native");
    document.documentElement.dataset.appShell = "1";
  } else {
    document.documentElement.classList.remove("pgease-native");
    delete document.documentElement.dataset.appShell;
  }

  return enabled;
}

export async function hideSplashScreen(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const w = window as any;
    if (w.Capacitor?.Plugins?.SplashScreen?.hide) {
      await w.Capacitor.Plugins.SplashScreen.hide({ fadeOutDuration: 250 });
    }
  } catch (err) {
    /* ignore fallback */
  }
}

/**
 * Safely attaches a Capacitor plugin listener whether `addListener` returns
 * a Promise or a synchronous handle, and never throws if the plugin is absent.
 */
export async function safeAddCapacitorListener(
  plugin: any,
  event: string,
  cb: (payload: any) => void,
): Promise<{ remove?: () => void } | null> {
  try {
    if (!plugin || typeof plugin.addListener !== "function") return null;
    const handle = await Promise.resolve(plugin.addListener(event, cb));
    return handle ?? null;
  } catch {
    return null;
  }
}


