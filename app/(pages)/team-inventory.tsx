import Button from "@/components/common/Button";
import ConfirmModal from "@/components/common/ConfirmModal";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import SearchBar from "@/components/common/SearchBar";
import AddTeamInventoryBottomSheet from "@/components/rescue-team/AddTeamInventoryBottomSheet";
import TeamInventoryCard from "@/components/rescue-team/TeamInventoryCard";
import { Spacing, useAppTheme } from "@/constants/theme";
import {
  useDeleteTeamInventoryMutation,
  useTeamInventoriesQuery,
  useUpdateTeamInventoryMutation,
} from "@/hooks/queries/useInventoryQueries";
import { useMyActiveTeamQuery } from "@/hooks/queries/useRescueTeamQueries";
import type { RootState } from "@/store";
import type { TeamMobileInventoryResponse } from "@/types/inventory";
import { Ionicons } from "@expo/vector-icons";
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

export default function TeamInventoryScreen() {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const params = useLocalSearchParams<{ teamId?: string; teamName?: string }>();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);

  const { data: myTeam } = useMyActiveTeamQuery();

  const effectiveTeamId = params.teamId || myTeam?.id;

  const isLeader = Boolean(
    user?.id && myTeam?.leaderId === user?.id,
  );

  const [searchKeyword, setSearchKeyword] = useState("");
  // Quản lý số lượng nháp: map itemId -> draftQuantity
  const [draftMap, setDraftMap] = useState<Record<string, number>>({});
  const [itemToDelete, setItemToDelete] = useState<TeamMobileInventoryResponse | null>(null);

  const addBottomSheetRef = useRef<BottomSheetModal>(null);

  const {
    data: inventories = [],
    isLoading,
    isRefetching,
    refetch,
  } = useTeamInventoriesQuery(effectiveTeamId);

  // Đồng bộ số lượng nháp ban đầu từ server
  useEffect(() => {
    if (inventories) {
      const initialMap: Record<string, number> = {};
      inventories.forEach((inv) => {
        initialMap[inv.id] = inv.currentQuantity;
      });
      setDraftMap(initialMap);
    }
  }, [inventories]);

  const updateMutation = useUpdateTeamInventoryMutation(effectiveTeamId);
  const deleteMutation = useDeleteTeamInventoryMutation(effectiveTeamId);

  // Danh sách các mặt hàng đã bị thay đổi số lượng so với server
  const changedItems = useMemo(() => {
    return inventories
      .filter(
        (inv) =>
          draftMap[inv.id] !== undefined &&
          draftMap[inv.id] !== inv.currentQuantity,
      )
      .map((inv) => ({
        id: inv.id,
        currentQuantity: draftMap[inv.id],
      }));
  }, [inventories, draftMap]);

  const isDirty = changedItems.length > 0;

  // Lọc theo từ khóa tìm kiếm
  const filteredInventories = useMemo(() => {
    if (!searchKeyword.trim()) return inventories;
    const kw = searchKeyword.trim().toLowerCase();
    return inventories.filter((inv) =>
      inv.itemName.toLowerCase().includes(kw),
    );
  }, [inventories, searchKeyword]);

  const handleOpenAdd = () => {
    addBottomSheetRef.current?.present();
  };

  const handleQuantityChange = useCallback((itemId: string, newQty: number) => {
    setDraftMap((prev) => ({
      ...prev,
      [itemId]: newQty,
    }));
  }, []);

  const handleResetDraft = () => {
    const resetMap: Record<string, number> = {};
    inventories.forEach((inv) => {
      resetMap[inv.id] = inv.currentQuantity;
    });
    setDraftMap(resetMap);
  };

  const handleBatchUpdate = async () => {
    if (changedItems.length === 0) return;
    try {
      await updateMutation.mutateAsync(changedItems);
      Toast.show({
        type: "success",
        text1: "Cập nhật thành công",
        text2: `Đã lưu số lượng mới cho ${changedItems.length} mặt hàng.`,
      });
      refetch();
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Cập nhật thất bại",
        text2: err?.message || "Đã xảy ra lỗi khi lưu số lượng.",
      });
    }
  };

  const handleBack = () => {
    if (isDirty) {
      Alert.alert(
        "Thay đổi chưa lưu",
        `Bạn có ${changedItems.length} mặt hàng đã thay đổi số lượng nhưng chưa lưu. Bạn có chắc chắn muốn thoát?`,
        [
          { text: "Ở lại", style: "cancel" },
          {
            text: "Bỏ thay đổi & Thoát",
            style: "destructive",
            onPress: () => router.back(),
          },
        ],
      );
    } else {
      router.back();
    }
  };

  const handleRequestDelete = (item: TeamMobileInventoryResponse) => {
    setItemToDelete(item);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteMutation.mutateAsync(itemToDelete.id);
      Toast.show({
        type: "success",
        text1: "Đã xóa vật tư",
        text2: `Đã xóa "${itemToDelete.itemName}" khỏi kho lưu động của đội.`,
      });
      setItemToDelete(null);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Không thể xóa",
        text2: err?.message || "Đã xảy ra lỗi khi xóa vật tư.",
      });
    }
  };

  const headerRight = isLeader ? (
    <Pressable
      onPress={handleOpenAdd}
      hitSlop={8}
      className="p-2 active:opacity-60 flex-row items-center gap-1"
    >
      <Ionicons name="add-circle-outline" size={22} color={theme.colors.onPrimary} />
    </Pressable>
  ) : undefined;

  const renderHeader = () => (
    <View className="mb-3">
      {/* Thanh tìm kiếm */}
      {inventories.length > 0 && (
        <SearchBar
          value={searchKeyword}
          onChangeText={setSearchKeyword}
          onClear={() => setSearchKeyword("")}
          placeholder="Tìm vật phẩm theo tên..."
          className="mb-1"
        />
      )}
    </View>
  );

  const renderEmpty = () => {
    if (isLoading) return null;

    if (inventories.length === 0) {
      return (
        <View className="py-12 items-center justify-center px-4">
          <View
            style={{
              backgroundColor: `${theme.colors.primary}12`,
              borderColor: `${theme.colors.primary}25`,
            }}
            className="w-20 h-20 rounded-full border items-center justify-center mb-4"
          >
            <Ionicons
              name="cube-outline"
              size={40}
              color={theme.colors.primary}
            />
          </View>
          <Text className="text-base font-bold text-text text-center mb-1.5">
            Kho lưu động chưa có vật tư
          </Text>
          <Text className="text-xs text-text-muted text-center max-w-[280px] leading-5 mb-5">
            {isLeader
              ? "Đội trưởng có thể tự bổ sung các vật phẩm đã chuẩn bị sẵn hoặc đợi Ban quản lý cấp phát từ kho trung tâm."
              : "Đội hiện chưa mang theo vật phẩm cứu trợ nào trên xe."}
          </Text>
        </View>
      );
    }

    return (
      <View className="py-10 items-center justify-center">
        <Text className="text-xs text-text-muted italic">
          Không tìm thấy vật phẩm nào khớp với "{searchKeyword}".
        </Text>
      </View>
    );
  };

  if (!isAuthenticated || user?.role === "CITIZEN") {
    const isCitizen = isAuthenticated && user?.role === "CITIZEN";
    return (
      <ScreenContainer
        scrollable={false}
        header={
          <Header
            title="Vật tư & Trang bị đội"
            showBackButton={true}
            onBackPress={handleBack}
          />
        }
        className="bg-background flex-1"
      >
        <View className="flex-1 items-center justify-center p-6">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-amber-500/10 mb-4">
            <Ionicons
              name={isCitizen ? "cube-outline" : "lock-closed-outline"}
              size={42}
              color="#f59e0b"
            />
          </View>
          <Text className="text-lg font-bold text-text text-center">
            {isCitizen ? "Không có quyền truy cập" : "Yêu cầu đăng nhập"}
          </Text>
          <Text className="mt-2 text-center text-xs text-text-muted leading-5 px-4">
            {isCitizen
              ? "Kho vật tư nội bộ chỉ dành cho thành viên của đội cứu hộ. Người dân có thể xem danh sách kho cứu trợ chung từ màn hình Bản đồ."
              : "Tính năng quản lý tồn kho và trang thiết bị nội bộ chỉ dành cho thành viên của đội cứu hộ. Khách chỉ có thể xem danh sách kho cứu trợ chung."}
          </Text>
          <Pressable
            onPress={() =>
              isCitizen
                ? router.push("/(app)/setting")
                : router.push("/(auth)/login")
            }
            className="mt-6 flex-row items-center rounded-xl bg-primary px-5 py-3 active:opacity-85"
          >
            <Ionicons
              name={isCitizen ? "settings-outline" : "log-in-outline"}
              size={18}
              color="#ffffff"
            />
            <Text className="ml-2 text-xs font-bold text-white">
              {isCitizen ? "Nâng cấp tài khoản" : "Đăng nhập ngay"}
            </Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      scrollable={false}
      header={
        <Header
          title="Vật tư & Trang bị đội"
          showBackButton={true}
          onBackPress={handleBack}
          right={headerRight}
        />
      }
      className="bg-background flex-1"
    >
      {isLoading ? (
        <View className="flex-1 items-center justify-center py-20">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text className="mt-3 text-sm text-text-muted">
            Đang tải danh sách vật tư của đội...
          </Text>
        </View>
      ) : (
        <View className="flex-1">
          <FlatList
            data={filteredInventories}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={renderHeader}
            ListEmptyComponent={renderEmpty}
            contentContainerStyle={{
              paddingBottom: isDirty
                ? Math.max(insets.bottom, 20) + 90
                : Math.max(insets.bottom, 20) + 40,
            }}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={refetch}
                colors={[theme.colors.primary]}
                tintColor={theme.colors.primary}
              />
            }
            renderItem={({ item }) => (
              <TeamInventoryCard
                item={item}
                draftQuantity={draftMap[item.id] ?? item.currentQuantity}
                onQuantityChange={(qty) => handleQuantityChange(item.id, qty)}
                isLeader={isLeader}
                onDelete={handleRequestDelete}
              />
            )}
          />

          {/* Thanh hành động nổi cố định khi có thay đổi chưa lưu (Floating Bottom Action Bar) */}
          {isDirty && isLeader && (
            <View
              style={{
                bottom: insets.bottom,
                left: Spacing.screenHorizontal,
                right: Spacing.screenHorizontal,
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.15,
                shadowRadius: 1,
                elevation: 6,
              }}
              className="absolute p-3 rounded-xl border flex-row items-center justify-between"
            >
              <View className="flex-1 mr-2">
                <Text className="text-xs font-bold text-text">
                  Đã sửa {changedItems.length} mặt hàng
                </Text>
                <Text className="text-[11px] text-text-muted">
                  Bấm cập nhật để lưu thay đổi
                </Text>
              </View>

              <View className="flex-row items-center gap-2">
                {/* Nút Hủy */}
                <Button
                  title="Hủy"
                  size="sm"
                  variant="outline"
                  disabled={updateMutation.isPending}
                  onPress={handleResetDraft}
                />

                {/* Nút Cập nhật hàng loạt */}
                <Button
                  title={`Cập nhật`}
                  size="sm"
                  variant="primary"
                  loading={updateMutation.isPending}
                  disabled={updateMutation.isPending}
                  onPress={handleBatchUpdate}
                  icon={
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color="#fff"
                    />
                  }
                />
              </View>
            </View>
          )}
        </View>
      )}

      {/* BottomSheet Thêm mới nhiều vật tư */}
      {effectiveTeamId && (
        <AddTeamInventoryBottomSheet
          ref={addBottomSheetRef}
          teamId={effectiveTeamId}
          existingInventories={inventories}
          onSuccess={() => refetch()}
        />
      )}

      {/* Modal xác nhận xóa */}
      <ConfirmModal
        visible={Boolean(itemToDelete)}
        title="Xác nhận xóa vật tư?"
        message={`Bạn có chắc chắn muốn xóa "${itemToDelete?.itemName}" khỏi danh sách trang bị của đội không?`}
        type="danger"
        confirmText="Xóa vật tư"
        cancelText="Hủy"
        isLoading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setItemToDelete(null)}
      />
    </ScreenContainer>
  );
}
