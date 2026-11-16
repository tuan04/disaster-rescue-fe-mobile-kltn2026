import AppImage from "@/components/common/AppImage";
import BottomSheetInput from "@/components/common/BottomSheetInput";
import Button from "@/components/common/Button";
import Section from "@/components/common/Section";
import TeamInventoryCard from "@/components/rescue-team/TeamInventoryCard";
import { Spacing, useAppTheme } from "@/constants/theme";
import {
  useCreateTeamInventoryMutation,
  useItemsQuery,
} from "@/hooks/queries/useInventoryQueries";
import { ApiError } from "@/services/api";
import type { TeamMobileInventoryResponse } from "@/types/inventory";
import { itemUnitLabels, type ItemResponse } from "@/types/item";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

export interface AddTeamInventoryBottomSheetProps {
  teamId: string;
  existingInventories?: TeamMobileInventoryResponse[];
  onSuccess?: () => void;
}

interface SelectedItemEntry {
  item: ItemResponse;
  quantity: number;
}

export const AddTeamInventoryBottomSheet = forwardRef<
  BottomSheetModal,
  AddTeamInventoryBottomSheetProps
>(({ teamId, existingInventories = [], onSuccess }, ref) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const internalRef = useRef<BottomSheetModal>(null);

  useImperativeHandle(ref, () => internalRef.current as BottomSheetModal);

  const [searchKeyword, setSearchKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  // Map itemId -> SelectedItemEntry
  const [selectedMap, setSelectedMap] = useState<Record<string, SelectedItemEntry>>({});
  const [errorText, setErrorText] = useState<string | null>(null);

  // Debounce tìm kiếm 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchKeyword.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  const snapPoints = useMemo(() => ["88%"], []);

  const isSearching = debouncedKeyword.length > 0;

  // Chỉ tải khi người dùng tìm kiếm
  const { data: itemsPage, isLoading: isLoadingItems } = useItemsQuery(
    {
      keyword: debouncedKeyword,
      size: 10,
    },
    { enabled: isSearching },
  );

  const availableItems = itemsPage?.content ?? [];
  const selectedEntries = Object.values(selectedMap);

  const createMutation = useCreateTeamInventoryMutation(teamId);

  const resetForm = useCallback(() => {
    setSearchKeyword("");
    setDebouncedKeyword("");
    setSelectedMap({});
    setErrorText(null);
  }, []);

  const handleDismiss = useCallback(() => {
    resetForm();
  }, [resetForm]);

  const toggleSelect = (item: ItemResponse) => {
    setErrorText(null);
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[item.id]) {
        delete next[item.id];
      } else {
        next[item.id] = { item, quantity: 1 };
      }
      return next;
    });
  };

  const handleQuantityChange = (itemId: string, qty: number) => {
    setErrorText(null);
    setSelectedMap((prev) => {
      if (!prev[itemId]) return prev;
      return {
        ...prev,
        [itemId]: { ...prev[itemId], quantity: Math.max(1, qty) },
      };
    });
  };

  const handleSubmit = async () => {
    if (selectedEntries.length === 0) {
      setErrorText("Vui lòng chọn ít nhất một vật phẩm từ danh mục.");
      return;
    }

    try {
      const itemsPayload = selectedEntries.map((entry) => ({
        itemId: entry.item.id,
        currentQuantity: entry.quantity,
      }));

      await createMutation.mutateAsync({
        campaignTeamId: teamId,
        items: itemsPayload,
      });

      Toast.show({
        type: "success",
        text1: "Nhập kho thành công",
        text2: `Đã bổ sung ${selectedEntries.length} mặt hàng vào kho xe của đội.`,
      });

      onSuccess?.();
      internalRef.current?.dismiss();
      resetForm();
    } catch (err) {
      const errorMessage =
        err instanceof ApiError
          ? err.message
          : "Đã xảy ra lỗi khi thêm vật tư vào kho đội.";
      Toast.show({
        type: "error",
        text1: "Không thể bổ sung vật tư",
        text2: errorMessage,
      });
    }
  };

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
      />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={internalRef}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      onDismiss={handleDismiss}
      handleIndicatorStyle={{ backgroundColor: theme.colors.border, width: 40 }}
      backgroundStyle={{ backgroundColor: theme.colors.surface }}
      enablePanDownToClose
    >
      <View className="flex-1">
        {/* Header */}
        <View className="px-4 py-3 border-b border-border flex-row items-center justify-between">
          <Text className="text-lg font-bold text-text">
            Thêm vật tư vào đội
          </Text>
          <Pressable
            onPress={() => internalRef.current?.dismiss()}
            hitSlop={8}
            className="p-1"
          >
            <Ionicons name="close" size={22} color={theme.colors.textMuted} />
          </Pressable>
        </View>

        <BottomSheetScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 80 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Section: Chọn vật phẩm từ danh mục */}
          <Section
            title="Chọn vật phẩm từ danh mục"
          >
            <BottomSheetInput
              placeholder="Tìm kiếm vật phẩm (ví dụ: Áo phao, Nước...)"
              value={searchKeyword}
              onChangeText={setSearchKeyword}
              icon="search"
              clearable
              isLoading={isLoadingItems && isSearching}
              containerClassName={isSearching ? "mb-3" : ""}
            />

            {/* Chỉ khi tìm kiếm mới hiện danh sách vật phẩm */}
            {isSearching && (
              <View className="border border-border rounded-xl overflow-hidden bg-background">
                {isLoadingItems ? (
                  <View className="py-6 items-center justify-center">
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                    <Text className="text-xs text-text-muted mt-1.5">
                      Đang tải danh mục vật tư...
                    </Text>
                  </View>
                ) : availableItems.length === 0 ? (
                  <View className="py-6 items-center justify-center">
                    <Text className="text-xs text-text-muted italic">
                      Không tìm thấy vật phẩm nào khớp với từ khóa.
                    </Text>
                  </View>
                ) : (
                  <View className="p-1">
                    {availableItems.map((item) => {
                      const isSelected = Boolean(selectedMap[item.id]);
                      const unitLabel = itemUnitLabels[item.unit] || item.unit;
                      const existing = existingInventories.find(
                        (inv) => inv.itemId === item.id,
                      );

                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => toggleSelect(item)}
                          style={{
                            backgroundColor: isSelected
                              ? `${theme.colors.primary}15`
                              : "transparent",
                            borderColor: isSelected
                              ? theme.colors.primary
                              : "transparent",
                          }}
                          className="flex-row items-center p-2 rounded-lg border mb-1"
                        >
                          {/* Checkbox Icon */}
                          <Ionicons
                            name={isSelected ? "checkbox" : "square-outline"}
                            size={20}
                            color={
                              isSelected
                                ? theme.colors.primary
                                : theme.colors.textMuted
                            }
                            style={{ marginRight: 8 }}
                          />

                          <AppImage
                            source={item.imageUrl}
                            variant="custom"
                            borderRadius={8}
                            fallbackIcon="cube-outline"
                            width={34}
                            height={34}
                            className="mr-2 bg-gray-200"
                          />
                          <View className="flex-1">
                            <Text
                              className={`text-xs font-bold ${isSelected ? "text-primary" : "text-text"
                                }`}
                              numberOfLines={1}
                            >
                              {item.name}
                            </Text>
                            <Text className="text-[11px] text-text-muted">
                              ĐVT: {unitLabel}{" "}
                              {existing
                                ? `(Đang có: ${existing.currentQuantity})`
                                : ""}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            )}
          </Section>

          {/* Section: Danh sách các món đã chọn */}
          <Section
            title={`Vật tư cần bổ sung (${selectedEntries.length})`}
            headerRight={
              selectedEntries.length > 0 ? (
                <Pressable onPress={() => setSelectedMap({})}>
                  <Text className="text-xs text-danger font-medium">
                    Bỏ chọn tất cả
                  </Text>
                </Pressable>
              ) : undefined
            }
          >
            <View>
              {selectedEntries.map(({ item, quantity }) => (
                <TeamInventoryCard
                  key={item.id}
                  item={{
                    id: item.id,
                    itemName: item.name,
                    itemUnit: item.unit,
                    itemImageUrl: item.imageUrl,
                    currentQuantity: quantity,
                  }}
                  draftQuantity={quantity}
                  onQuantityChange={(newQty) =>
                    handleQuantityChange(item.id, newQty)
                  }
                  isLeader={true}
                  minQuantity={1}
                  onDelete={() => toggleSelect(item)}
                />
              ))}
            </View>
          </Section>

          {/* Báo lỗi nếu có */}
          {Boolean(errorText) && (
            <Text className="text-xs text-danger mb-3 font-medium">
              {errorText}
            </Text>
          )}
        </BottomSheetScrollView>

        {/* Footer Nút Xác nhận */}
        <View
          style={{
            paddingBottom: Math.max(insets.bottom, 12),
            paddingHorizontal: Spacing.screenHorizontal,
            backgroundColor: theme.colors.surface,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
          className="pt-2"
        >
          <Button
            title={
              selectedEntries.length > 0
                ? `Thêm (${selectedEntries.length} mặt hàng) vào kho đội`
                : "Thêm vào kho đội"
            }
            variant="primary"
            disabled={selectedEntries.length === 0 || createMutation.isPending}
            loading={createMutation.isPending}
            onPress={handleSubmit}
            icon={
              <Ionicons
                name="add-circle-outline"
                size={18}
                color={theme.colors.onPrimary}
              />
            }
          />
        </View>
      </View>
    </BottomSheetModal>
  );
});

AddTeamInventoryBottomSheet.displayName = "AddTeamInventoryBottomSheet";

export default AddTeamInventoryBottomSheet;
