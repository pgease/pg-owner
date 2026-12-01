import { useCallback, useEffect, useState } from "react";
import { applyTheme, hydrateTheme } from "@/utils/theme";

function readStoredDark(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const saved = localStorage.getItem("pgease_theme") || localStorage.getItem("theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {}
  return document.documentElement.classList.contains("dark");
}

export function useThemeMode() {
  const [isDark, setIsDarkState] = useState<boolean>(() => readStoredDark());

  useEffect(() => {
    void hydrateTheme().then(() => {
      setIsDarkState(document.documentElement.classList.contains("dark"));
    });
  }, []);

  const setIsDark = useCallback((v?: boolean | ((prev: boolean) => boolean)) => {
    setIsDarkState((prev) => {
      const next = typeof v === "function" ? v(prev) : Boolean(v);
      applyTheme(next ? "dark" : "light");
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, [setIsDark]);

  return {
    isDark,
    setIsDark,
    toggleTheme,
  };
}
