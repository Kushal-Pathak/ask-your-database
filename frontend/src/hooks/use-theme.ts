import { useLayoutEffect, useState } from "react";

export type Theme = "light" | "dark" | "system";

const storageKey = "ask-your-database.theme";

function readTheme(): Theme {
  try {
    const savedTheme = window.localStorage.getItem(storageKey);
    if (savedTheme === "light" || savedTheme === "dark") {
      return savedTheme;
    }
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
  return "system";
}

export function useTheme() {
  const [theme, setTheme] = useState(readTheme);

  useLayoutEffect(() => {
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

    function applyTheme() {
      const isDark = theme === "dark" || (theme === "system" && systemTheme.matches);
      document.documentElement.classList.toggle("dark", isDark);
    }

    applyTheme();
    if (theme === "system") {
      systemTheme.addEventListener("change", applyTheme);
      return () => systemTheme.removeEventListener("change", applyTheme);
    }
  }, [theme]);

  function selectTheme(nextTheme: Theme) {
    setTheme(nextTheme);
    try {
      window.localStorage.setItem(storageKey, nextTheme);
    } catch {
      // The selected theme still applies for this page session.
    }
  }

  return { theme, selectTheme };
}
