import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';
export type ContrastMode = 'normal' | 'high';
export type TextSize = 0 | 1 | 2;

const THEME_KEY = 'career-poth-theme';
const CONTRAST_KEY = 'career-poth-contrast';
const TEXT_SIZE_KEY = 'career-poth-text-size';

interface ThemeContextValue {
  theme: ThemeMode;
  contrast: ContrastMode;
  textSize: TextSize;
  toggleTheme: () => void;
  toggleContrast: () => void;
  stepTextSize: (delta: 1 | -1) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [contrast, setContrast] = useState<ContrastMode>(() => {
    try {
      return localStorage.getItem(CONTRAST_KEY) === 'high' ? 'high' : 'normal';
    } catch {
      return 'normal';
    }
  });

  const [textSize, setTextSize] = useState<TextSize>(() => {
    try {
      const n = Number(localStorage.getItem(TEXT_SIZE_KEY));
      return n === 1 || n === 2 ? n : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.contrast = contrast;
    root.dataset.textSize = String(textSize);
    try {
      localStorage.setItem(THEME_KEY, theme);
      localStorage.setItem(CONTRAST_KEY, contrast);
      localStorage.setItem(TEXT_SIZE_KEY, String(textSize));
    } catch {
      // ignore storage errors
    }
  }, [theme, contrast, textSize]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  const toggleContrast = () => setContrast((prev) => (prev === 'normal' ? 'high' : 'normal'));
  const stepTextSize = (delta: 1 | -1) =>
    setTextSize((prev) => Math.max(0, Math.min(2, prev + delta)) as TextSize);

  return (
    <ThemeContext.Provider
      value={{ theme, contrast, textSize, toggleTheme, toggleContrast, stepTextSize }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
