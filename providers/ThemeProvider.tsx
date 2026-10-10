import AsyncStorage from "@react-native-async-storage/async-storage";
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from "@react-navigation/native";
import { useColorScheme } from "nativewind";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { DARK_COLORS, darkColor, resolveThemeStyle } from "@/utils/themeStyles";
import { OPERATIONAL_COLORS } from "@/constants/operationalTheme";
import "../global.css";

const STORAGE_KEY = "innova.appearance";
const ThemeContext = createContext({
  dark: false,
  toggleTheme: () => {},
  themeStyle: <T,>(style: T): T => style,
  themeColor: (color: string): string => color,
});

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);
  const { setColorScheme } = useColorScheme();
  const interacted = useRef(false);
  const pendingSave = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (active && !interacted.current) setDark(saved === "dark");
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setColorScheme(dark ? "dark" : "light");
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
      document.body.style.backgroundColor = dark ? DARK_COLORS.background : OPERATIONAL_COLORS.background;
    }
  }, [dark, setColorScheme]);

  const toggleTheme = useCallback(() => {
    interacted.current = true;
    setDark((current) => !current);
  }, []);

  useEffect(() => {
    if (!interacted.current) return;
    // Serialize saves so rapid toggles cannot leave an older preference in storage.
    pendingSave.current = pendingSave.current.catch(() => {}).then(() => AsyncStorage.setItem(STORAGE_KEY, dark ? "dark" : "light"));
    void pendingSave.current.catch(() => {});
  }, [dark]);

  const value = useMemo(() => ({
    dark, toggleTheme,
    themeStyle: <T,>(style: T): T => resolveThemeStyle(style, dark),
    themeColor: (color: string) => dark ? darkColor(color) : color,
  }), [dark, toggleTheme]);
  const navigationTheme = useMemo(() => ({
    ...(dark ? DarkTheme : DefaultTheme),
    colors: {
      ...(dark ? DarkTheme : DefaultTheme).colors,
      primary: dark ? DARK_COLORS.blue : OPERATIONAL_COLORS.blue,
      background: dark ? DARK_COLORS.background : OPERATIONAL_COLORS.background,
      card: dark ? DARK_COLORS.surface : OPERATIONAL_COLORS.background,
      text: dark ? DARK_COLORS.ink : OPERATIONAL_COLORS.ink,
      border: dark ? DARK_COLORS.border : OPERATIONAL_COLORS.border,
    },
  }), [dark]);

  return <ThemeContext.Provider value={value}><NavigationThemeProvider value={navigationTheme}>{children}</NavigationThemeProvider></ThemeContext.Provider>;
}

export function useAppTheme() { return useContext(ThemeContext); }
