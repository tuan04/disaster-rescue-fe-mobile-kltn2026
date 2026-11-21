import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { colorScheme as nativewindColorScheme } from "nativewind";
import { Appearance } from "react-native";
import { saveStoredTheme, ThemeMode } from "@/helpers/themeStorage";

export interface ThemeState {
  themeMode: ThemeMode;
  isDark: boolean;
}

const resolveIsDark = (mode: ThemeMode): boolean => {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return Appearance.getColorScheme() === "dark";
};

const initialMode: ThemeMode = "system";
const initialIsDark = resolveIsDark(initialMode);

const initialState: ThemeState = {
  themeMode: initialMode,
  isDark: initialIsDark,
};

export const applyThemeToRuntime = (mode: ThemeMode) => {
  try {
    // 1. Đồng bộ NativeWind (kích hoạt class dark và biến CSS)
    nativewindColorScheme.set(mode);
  } catch (e) {
    console.warn("[ThemeSlice] Lỗi áp dụng NativeWind colorScheme:", e);
  }

  try {
    // 2. Đồng bộ Appearance của React Native
    Appearance.setColorScheme(mode === "system" ? null : mode);
  } catch (e) {
    console.warn("[ThemeSlice] Lỗi áp dụng Appearance colorScheme:", e);
  }
};

export const themeSlice = createSlice({
  name: "theme",
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<ThemeMode>) => {
      const mode = action.payload;
      state.themeMode = mode;
      state.isDark = resolveIsDark(mode);
      applyThemeToRuntime(mode);
      void saveStoredTheme(mode);
    },
    toggleTheme: (state) => {
      const newMode: ThemeMode = state.isDark ? "light" : "dark";
      state.themeMode = newMode;
      state.isDark = !state.isDark;
      applyThemeToRuntime(newMode);
      void saveStoredTheme(newMode);
    },
    syncSystemTheme: (state, action: PayloadAction<"light" | "dark">) => {
      if (state.themeMode === "system") {
        state.isDark = action.payload === "dark";
      }
    },
  },
});

export const { setTheme, toggleTheme, syncSystemTheme } = themeSlice.actions;
export default themeSlice.reducer;
