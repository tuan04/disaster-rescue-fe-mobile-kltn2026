import AppImage from "@/components/common/AppImage";
import Badge from "@/components/common/Badge";
import { useAppTheme } from "@/constants/theme";
import type { TeamMobileInventoryResponse } from "@/types/inventory";
import { itemUnitLabels, ItemUnit } from "@/types/item";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, Text, TextInput, View } from "react-native";

export interface TeamInventoryCardItem {
  id: string;
  itemName: string;
  itemUnit: ItemUnit | string;
  itemImageUrl?: string | null;
  currentQuantity?: number;
}

export interface TeamInventoryCardProps {
  item: TeamMobileInventoryResponse | TeamInventoryCardItem;
  draftQuantity: number;
  onQuantityChange?: (newQuantity: number) => void;
  isLeader?: boolean;
  onDelete?: (item: any) => void;
  minQuantity?: number;
}

export const TeamInventoryCard = React.memo<TeamInventoryCardProps>(
  ({
    item,
    draftQuantity,
    onQuantityChange,
    isLeader = false,
    onDelete,
    minQuantity = 0,
  }) => {
    const theme = useAppTheme();
    const unitLabel = itemUnitLabels[item.itemUnit as ItemUnit] || item.itemUnit;

    const handleMinus = () => {
      if (draftQuantity > minQuantity) {
        onQuantityChange?.(draftQuantity - 1);
      }
    };

    const handlePlus = () => {
      onQuantityChange?.(draftQuantity + 1);
    };

    const handleTextChange = (text: string) => {
      const cleanText = text.replace(/[^0-9]/g, "");
      const parsed = parseInt(cleanText || minQuantity.toString(), 10);
      onQuantityChange?.(isNaN(parsed) ? minQuantity : Math.max(minQuantity, parsed));
    };

    return (
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderWidth: 1,
        }}
        className="flex-row items-center p-3 rounded-2xl mb-2.5 shadow-xs"
      >
        {/* Ảnh vật phẩm */}
        <AppImage
          source={item.itemImageUrl}
          variant="custom"
          borderRadius={12}
          fallbackIcon="cube-outline"
          width={46}
          height={46}
          className="mr-3 bg-gray-100"
        />

        {/* Thông tin vật phẩm */}
        <View className="flex-1 mr-2">
          <Text
            className="text-sm font-bold text-text leading-tight mb-1"
            numberOfLines={1}
          >
            {item.itemName}
          </Text>

          <Text className="text-[11px] text-text-muted font-medium">
            ĐVT: {unitLabel}
          </Text>
        </View>

        {/* Cụm điều khiển số lượng Inline (Dành cho Đội trưởng) */}
        {isLeader ? (
          <View className="flex-row items-center gap-1.5">
            {/* Bộ tăng giảm inline */}
            <View
              style={{
                backgroundColor: theme.colors.background,
                borderColor: theme.colors.border,
              }}
              className="flex-row items-center rounded-xl border p-0.5"
            >
              {/* Nút trừ */}
              <Pressable
                onPress={handleMinus}
                disabled={draftQuantity <= minQuantity}
                hitSlop={6}
              >
                <Ionicons
                  name="remove"
                  size={16}
                  color={
                    draftQuantity <= minQuantity
                      ? theme.colors.textMuted
                      : theme.colors.danger
                  }
                />
              </Pressable>

              {/* Ô gõ số trực tiếp */}
              <TextInput
                value={draftQuantity.toString()}
                onChangeText={handleTextChange}
                keyboardType="number-pad"
                style={{
                  color: theme.colors.text,
                  minWidth: 36,
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: 13,
                  paddingVertical: 2,
                  paddingHorizontal: 4,
                }}
              />

              {/* Nút cộng */}
              <Pressable
                onPress={handlePlus}
                hitSlop={6}
              >
                <Ionicons
                  name="add"
                  size={16}
                  color={theme.colors.primary}
                />
              </Pressable>
            </View>

            {/* Nút Xóa / Bỏ chọn mặt hàng */}
            {onDelete && (
              <Pressable
                onPress={() => onDelete(item)}
                hitSlop={8}
              >
                <Ionicons name="trash-outline" size={15} color={theme.colors.danger} />
              </Pressable>
            )}
          </View>
        ) : (
          /* Đội viên thường: chỉ xem */
          <View className="items-end">
            <Text className="text-sm font-bold text-primary">
              {item.currentQuantity}
            </Text>
            <Text className="text-[11px] text-text-muted">{unitLabel}</Text>
          </View>
        )}
      </View>
    );
  },
);

TeamInventoryCard.displayName = "TeamInventoryCard";

export default TeamInventoryCard;
