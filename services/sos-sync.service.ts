import {
  batchUpdateSOSRescueStatuses,
  clearAllSOSRequests,
  createSOSRequest as createLocalSOSRequest,
  getActiveSyncedSOSRequests,
  getPendingSOSRequests,
  getSOSRequestByLocalId,
  markSOSRequestFailed,
  markSOSRequestSynced,
  markSOSRequestSyncing,
  normalizeServerRescueStatus,
  replaceSyncedSOSRequestsFromServer,
  updateSOSContent,
  type CreateSOSInput,
  type MySOSRequestEntity,
} from "@/database/sos-request.repository";
import { getAccessToken } from "@/helpers/secureStore";
import {
  createSOSRequest as createSOSRequestApi,
  getMyServerSOSRequests,
  getSOSStatusesBatch,
  updateSOSRequest as updateSOSRequestApi,
} from "@/services/dispatch.service";
import {
  checkIsOnline,
  onNetworkStatusChange,
} from "@/services/network.service";
import Toast from "react-native-toast-message";

// Mutex lock ngăn ngừa race condition (tránh gửi lặp khi mạng chập chờn)
let isSyncing = false;
let activeServerSyncPromise: Promise<boolean> | null = null;
const activeRequestIds = new Set<string>();

export class SOSLocalSaveError extends Error {
  constructor(cause: unknown) {
    super("Không thể lưu yêu cầu cứu hộ vào bộ nhớ máy.", { cause });
    this.name = "SOSLocalSaveError";
  }
}

export interface SubmitSOSResult {
  success: true;
  mode: "ONLINE" | "OFFLINE" | "OFFLINE_FALLBACK";
  localRecord: MySOSRequestEntity;
  serverId?: string;
  error?: string;
}

/**
 * 1. Đồng bộ toàn bộ các yêu cầu SOS ngoại tuyến đang tồn đọng (PENDING / FAILED)
 * Được kích hoạt tự động khi có kết nối mạng hoặc sau khi tạo yêu cầu mới
 */
export async function syncPendingSOSRequests(): Promise<number> {
  if (isSyncing) return 0;

  isSyncing = true;
  let syncedCount = 0;

  try {
    if (!(await checkIsOnline())) return 0;
    const pendingList = await getPendingSOSRequests();
    if (pendingList.length === 0) return 0;

    for (const item of pendingList) {
      // Bỏ qua nếu đã retry quá 5 lần để tránh kẹt dữ liệu lỗi
      if (item.retry_count >= 5 || activeRequestIds.has(item.local_id)) continue;

      activeRequestIds.add(item.local_id);
      try {
        if (!(await markSOSRequestSyncing(item.local_id))) continue;

        if (item.server_id) {
          // Ca cứu hộ đã có serverId -> ĐỒNG BỘ CẬP NHẬT (UPDATE)
          await updateSOSRequestApi({
            id: item.server_id,
            reporterPhone: item.reporter_phone,
            content: item.content,
          });

          await markSOSRequestSynced(item.local_id, item.server_id);
          syncedCount++;
        } else {
          // Ca cứu hộ mới chưa có serverId -> TẠO MỚI (CREATE)
          const response = await createSOSRequestApi({
            reporterPhone: item.reporter_phone,
            content: item.content,
            latitude: item.latitude,
            longitude: item.longitude,
          });

          const serverId = String(response.data.id);
          const serverStatus = response.data.status
            ? normalizeServerRescueStatus(response.data.status)
            : item.rescue_status === "SAFE"
              ? "PENDING"
              : undefined;
          await markSOSRequestSynced(item.local_id, serverId, serverStatus);
          syncedCount++;
        }
      } catch (err: any) {
        await markSOSRequestFailed(
          item.local_id,
          err?.message || "Lỗi mạng khi đồng bộ",
        );
        break;
      } finally {
        activeRequestIds.delete(item.local_id);
      }
    }

    if (syncedCount > 0) {
      Toast.show({
        type: "success",
        text1: "Đã đồng bộ cứu hộ",
        text2: `Đã gửi thành công ${syncedCount} yêu cầu cứu trợ lưu ngoại tuyến lên máy chủ.`,
        visibilityTime: 5000,
      });
    }
  } finally {
    isSyncing = false;
  }

  return syncedCount;
}

/**
 * 2. Tiếp nhận dữ liệu từ UI -> Lưu SQLite -> Gửi Online nếu có mạng (Không chứa Toast)
 */
export async function submitSOSRequest(
  input: CreateSOSInput,
): Promise<SubmitSOSResult> {
  let localRecord: MySOSRequestEntity;
  try {
    localRecord = await createLocalSOSRequest(input);
  } catch (error) {
    throw new SOSLocalSaveError(error);
  }

  const isOnline = await checkIsOnline();

  // Bước 2: Nếu Offline -> Trả về mode OFFLINE để UI hiển thị thông báo phù hợp
  if (!isOnline) {
    return { success: true, mode: "OFFLINE", localRecord };
  }

  // Bước 3: Nếu Online -> Gửi API lên Server
  try {
    await markSOSRequestSyncing(localRecord.local_id);

    const response = await createSOSRequestApi({
      reporterPhone: input.reporterPhone.trim(),
      content: input.content,
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
    });
    const serverId = String(response.data.id);
    const serverStatus = response.data.status
      ? normalizeServerRescueStatus(response.data.status)
      : undefined;
    await markSOSRequestSynced(localRecord.local_id, serverId, serverStatus);

    return { success: true, mode: "ONLINE", serverId, localRecord };
  } catch (error: any) {
    console.error("SOS Submit Online Error:", error);
    await markSOSRequestFailed(
      localRecord.local_id,
      error?.message || "Lỗi kết nối máy chủ",
    );

    return {
      success: true,
      mode: "OFFLINE_FALLBACK",
      localRecord,
      error: error?.message,
    };
  }
}

/** Chỉ ghi SAFE vào SQLite sau khi máy chủ xác nhận đúng ca. */
export async function confirmSOSSafe(localId: string): Promise<{ savedLocally: boolean }> {
  if (activeRequestIds.has(localId)) {
    throw new Error("Yêu cầu đang được cập nhật. Vui lòng thử lại sau khi hoàn tất.");
  }
  activeRequestIds.add(localId);
  try {
    return await sendSafeConfirmation(localId);
  } finally {
    activeRequestIds.delete(localId);
  }
}

async function sendSafeConfirmation(localId: string) {
  if (!(await checkIsOnline())) {
    throw new Error("Bạn cần kết nối Internet để báo an toàn. Hãy thử lại khi có mạng.");
  }

  const request = await getSOSRequestByLocalId(localId);
  if (!request?.server_id) {
    throw new Error("Yêu cầu cứu hộ chưa được đồng bộ lên máy chủ. Vui lòng thử lại sau.");
  }

  const response = await updateSOSRequestApi({
    id: request.server_id,
    reporterPhone: request.reporter_phone,
    content: request.content,
    status: "SAFE",
  });
  if (!response.success || response.data?.id !== request.server_id || response.data.status !== "SAFE") {
    throw new Error("Máy chủ chưa xác nhận trạng thái an toàn cho yêu cầu này.");
  }

  try {
    await markSOSRequestSynced(localId, request.server_id, "SAFE");
    return { savedLocally: true };
  } catch (error) {
    console.error("Không thể cập nhật lịch sử SOS sau khi máy chủ xác nhận an toàn:", error);
    return { savedLocally: false };
  }
}

export interface UpdateSOSInput {
  localId: string;
  serverId?: string | null;
  reporterPhone?: string;
  content?: string;
}

export interface SubmitSOSUpdateResult {
  success: boolean;
  mode: "ONLINE" | "OFFLINE" | "OFFLINE_FALLBACK";
  error?: string;
}

/**
 * 3. Cập nhật yêu cầu cứu hộ: Lưu SQLite trước -> Gửi Online nếu có mạng (Offline-First)
 */
export async function submitSOSUpdate(
  input: UpdateSOSInput,
): Promise<SubmitSOSUpdateResult> {
  try {
    // Bước 1: Luôn cập nhật SQLite trước
    await updateSOSContent({
      localId: input.localId,
      reporterPhone: input.reporterPhone,
      content: input.content,
      syncStatus: "PENDING",
    });
  } catch (err: unknown) {
    console.error("SOS Update Local Record Error:", err);
    throw new SOSLocalSaveError(err);
  }

  const isOnline = await checkIsOnline();

  // Bước 2: Nếu Offline -> Trả về mode OFFLINE (dữ liệu đã an toàn trong SQLite)
  if (!isOnline) {
    return { success: true, mode: "OFFLINE" };
  }

  // Bước 3: Nếu Online nhưng chưa có serverId -> chờ sync engine
  if (!input.serverId) {
    return { success: true, mode: "OFFLINE" };
  }

  // Bước 4: Nếu Online và có serverId -> Gửi API lên Server
  try {
    await markSOSRequestSyncing(input.localId);

    await updateSOSRequestApi({
      id: input.serverId,
      reporterPhone: input.reporterPhone,
      content: input.content,
    });

    await markSOSRequestSynced(input.localId, input.serverId);

    return { success: true, mode: "ONLINE" };
  } catch (error: any) {
    console.error("SOS Update Online Error:", error);
    await markSOSRequestFailed(
      input.localId,
      error?.message || "Lỗi kết nối máy chủ khi cập nhật",
    );

    return {
      success: true,
      mode: "OFFLINE_FALLBACK",
      error: error?.message,
    };
  }
}

/**
 * 4. Đồng bộ trạng thái / lịch sử SOS từ Server về SQLite
 * - Đã đăng nhập: lấy toàn bộ danh sách SOS của tài khoản từ GET /sos-requests/my
 * - Khách vãng lai: gửi danh sách server_id đang active qua POST /sos-requests/statuses
 */
export async function syncSOSFromServer(): Promise<boolean> {
  if (activeServerSyncPromise) {
    return await activeServerSyncPromise;
  }

  activeServerSyncPromise = (async () => {
    try {
      if (!(await checkIsOnline())) return false;

      await syncPendingSOSRequests();

      const token = await getAccessToken();
      if (token) {
        const res = await getMyServerSOSRequests();
        if (res.success && Array.isArray(res.data)) {
          await replaceSyncedSOSRequestsFromServer(res.data);
          return true;
        }
        return false;
      }

      const activeList = await getActiveSyncedSOSRequests();
      const serverIds = activeList
        .map((item) => item.server_id)
        .filter((id): id is string => Boolean(id));

      if (serverIds.length === 0) return false;

      const statusRes = await getSOSStatusesBatch(serverIds);
      if (statusRes.success && statusRes.data) {
        const changed = await batchUpdateSOSRescueStatuses(statusRes.data);
        return changed > 0;
      }
      return false;
    } catch (error) {
      console.warn("[SOS Sync] Failed to sync statuses from server:", error);
      return false;
    } finally {
      activeServerSyncPromise = null;
    }
  })();

  return await activeServerSyncPromise;
}

/**
 * Xóa dữ liệu SOS của phiên trước khi đăng nhập và tải lại lịch sử SOS của tài khoản mới
 */
export async function handleAuthLoginSOSSync(): Promise<void> {
  try {
    await clearAllSOSRequests();
    if (!(await checkIsOnline())) return;
    const res = await getMyServerSOSRequests();
    if (res.success && Array.isArray(res.data)) {
      await replaceSyncedSOSRequestsFromServer(res.data);
    }
  } catch (error) {
    console.warn("[SOS Sync] Failed to hydrate user SOS history on login:", error);
  }
}

/**
 * Giải phóng toàn bộ lịch sử SOS cục bộ khi người dùng đăng xuất
 */
export async function handleAuthLogoutSOSCleanup(): Promise<void> {
  try {
    await clearAllSOSRequests();
  } catch (error) {
    console.warn("[SOS Sync] Failed to clear SOS history on logout:", error);
  }
}

/**
 * 5. Khởi tạo cơ chế tự động lắng nghe mạng để đồng bộ
 * Gọi 1 lần trong useEffect tại Root Layout, trả về hàm dọn dẹp (cleanup)
 */
export function initSOSAutoSync(): () => void {
  // Thử sync ngay khi khởi động ứng dụng nếu có mạng
  syncSOSFromServer();

  // Lắng nghe thay đổi trạng thái mạng
  const unsubscribe = onNetworkStatusChange((isOnline) => {
    if (isOnline) {
      syncSOSFromServer();
    }
  });

  return unsubscribe;
}
