import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "@disaster_rescue_theme_mode";

/**
 * Đọc chế độ giao diện đã lưu từ AsyncStorage
 */
export const getStoredTheme = async (): Promise<ThemeMode | null> => {
  try {
    const val = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    if (val === "light" || val === "dark" || val === "system") {
      return val;
    }
    return null;
  } catch (error) {
    console.warn("[ThemeStorage] Lỗi đọc theme từ storage:", error);
    return null;
  }
};

/**
 * Lưu lựa chọn giao diện vào AsyncStorage
 */
export const saveStoredTheme = async (mode: ThemeMode): Promise<void> => {
  try {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch (error) {
    console.warn("[ThemeStorage] Lỗi lưu theme vào storage:", error);
  }
};
