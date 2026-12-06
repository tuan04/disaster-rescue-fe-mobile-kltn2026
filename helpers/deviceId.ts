import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

const DEVICE_ID_KEY = "deviceId";
let cachedDeviceId: string | null = null;

/**
 * Lấy mã định danh bền vững của thiết bị từ UUID gốc do Expo runtime cấp (Constants.sessionId),
 * lưu vào SecureStore một lần duy nhất để giữ cố định qua các lần mở lại app.
 */
export const getDeviceId = async (): Promise<string | null> => {
  if (cachedDeviceId) {
    return cachedDeviceId;
  }

  try {
    const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY);
    if (existing) {
      cachedDeviceId = existing;
      return existing;
    }

    const sessionId = Constants.sessionId;
    if (sessionId) {
      await SecureStore.setItemAsync(DEVICE_ID_KEY, sessionId);
      cachedDeviceId = sessionId;
      return sessionId;
    }
  } catch {
    cachedDeviceId = Constants.sessionId || null;
    return cachedDeviceId;
  }

  return null;
};
