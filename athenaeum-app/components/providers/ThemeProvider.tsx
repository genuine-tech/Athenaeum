'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useSyncExternalStore } from 'react';

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  toggleTheme: () => {},
});

const key = 'athenaeum-theme';
function readDarkTheme() {
  try {
    return localStorage.getItem(key) !== 'light';
  } catch {
    return true;
  }
}

function subscribeTheme(change: () => void) {
  window.addEventListener('storage', change);
  window.addEventListener('athenaeum-theme', change);
  return () => {
    window.removeEventListener('storage', change);
    window.removeEventListener('athenaeum-theme', change);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const saved = useSyncExternalStore(subscribeTheme, readDarkTheme, () => true);
  const [temporary, setTemporary] = useState<boolean | null>(null);
  const isDark = temporary ?? saved;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = isDark ? 'dark' : 'light';
    root.classList.toggle('dark', isDark);
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    try {
      localStorage.setItem(key, isDark ? 'light' : 'dark');
      setTemporary(null);
      window.dispatchEvent(new Event('athenaeum-theme'));
    } catch {
      setTemporary(!isDark);
    }
  }, [isDark]);

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
