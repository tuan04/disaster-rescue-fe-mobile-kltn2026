import AppImage from "@/components/common/AppImage";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import BottomSheetInput from "@/components/common/BottomSheetInput";
import Dropdown, { type DropdownItem } from "@/components/common/Dropdown";
import RadioGroup from "@/components/common/RadioGroup";
import SegmentedTabs, {
  type SegmentedTabItem,
} from "@/components/common/SegmentedTabs";
import {
  GENDERS,
  getRoleLabel,
  ROLE_OPTIONS,
} from "@/constants/rescueTeam";
import { Spacing, useAppTheme } from "@/constants/theme";
import {
  useAddTeamMembersMutation,
  useSearchRescuersQuery,
} from "@/hooks/queries/useRescueTeamQueries";
import { ApiError } from "@/services/api";
import type { AddMemberRequest, MemberResponse, SexEnum } from "@/types/rescueTeam";
import type { UserListResponse } from "@/types/user";
import TeamMemberCard from "./TeamMemberCard";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  guestMemberSchema,
  type GuestMemberFormValues,
} from "@/validations/rescueTeamValidation";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

export interface AddMemberBottomSheetProps {
  teamId: string;
  existingMembers?: MemberResponse[];
  onDismiss?: () => void;
  onSuccess?: () => void;
}

export type RoleType = "MEMBER" | "MEDIC" | "DRIVER";
export type TabType = "REGISTERED" | "GUEST";

export interface DraftMemberItem {
  key: string;
  type: "REGISTERED" | "GUEST";
  memberId?: string;
  fullName: string;
  phone: string;
  avatarUrl?: string | null;
  sex?: SexEnum;
  roleInTeam: RoleType;
}

const SNAP_POINTS = ["80%"];

const MEMBER_TABS: SegmentedTabItem<TabType>[] = [
  { key: "REGISTERED", label: "Người cứu hộ" },
  { key: "GUEST", label: "Tình nguyện viên" },
];

interface RescuerItemProps {
  userItem: UserListResponse;
  isAlreadyInTeam: boolean;
  isInOtherTeam: boolean;
  selectedDraftItem?: DraftMemberItem;
  onToggle: (user: UserListResponse) => void;
  onRoleChange: (key: string, role: RoleType) => void;
}

const RescuerItem = React.memo<RescuerItemProps>(
  ({
    userItem,
    isAlreadyInTeam,
    isInOtherTeam,
    selectedDraftItem,
    onToggle,
    onRoleChange,
  }) => {
    const theme = useAppTheme();
    const isSelected = Boolean(selectedDraftItem);

    return (
      <TeamMemberCard
        avatarUrl={userItem.avatarUrl}
        fullName={userItem.fullName}
        phone={userItem.phone}
        isSelected={isSelected}
        disabled={isAlreadyInTeam || isInOtherTeam}
        onPress={() => onToggle(userItem)}
        subContent={
          isSelected && selectedDraftItem ? (
            <Dropdown<RoleType>
              items={ROLE_OPTIONS}
              value={selectedDraftItem.roleInTeam}
              onSelect={(selectedRole) =>
                onRoleChange(selectedDraftItem.key, selectedRole.value)
              }
              width={140}
              trigger={({ isOpen }) => (
                <View className="flex-row items-center mt-1">
                  <Text className="text-[11px] font-bold text-primary">
                    {getRoleLabel(selectedDraftItem.roleInTeam)}
                  </Text>
                  <Ionicons
                    name={isOpen ? "chevron-up" : "chevron-down"}
                    size={12}
                    color={theme.colors.primary}
                    style={{ marginLeft: 3 }}
                  />
                </View>
              )}
            />
          ) : null
        }
        rightElement={
          isAlreadyInTeam ? (
            <Badge label="Đã trong đội" variant="neutral" size="sm" />
          ) : isInOtherTeam ? (
            <Badge label={`Ở ${userItem.teamName}`} variant="warning" size="sm" />
          ) : (
            <Ionicons
              name={isSelected ? "checkmark-circle" : "ellipse-outline"}
              size={24}
              color={isSelected ? theme.colors.primary : theme.colors.textMuted}
            />
          )
        }
      />
    );
  }
);
RescuerItem.displayName = "RescuerItem";

interface DraftMemberChipProps {
  item: DraftMemberItem;
  onRoleChange: (key: string, role: RoleType) => void;
  onRemove: (key: string) => void;
}

const DraftMemberChip = React.memo<DraftMemberChipProps>(
  ({ item, onRoleChange, onRemove }) => {
    const theme = useAppTheme();

    return (
      <View
        style={{
          backgroundColor: theme.colors.background,
          borderColor: theme.colors.border,
        }}
        className="p-1.5 pl-2 pr-1.5 rounded-2xl border flex-row items-center shadow-sm"
      >
        <AppImage
          source={item.avatarUrl}
          variant="avatar"
          width={32}
          height={32}
          className="mr-2"
        />

        <View className="mr-2 max-w-[110px]">
          <Text className="text-xs font-bold text-text" numberOfLines={1}>
            {item.fullName}
          </Text>
          <Dropdown<RoleType>
            items={ROLE_OPTIONS}
            value={item.roleInTeam}
            onSelect={(selectedRole) =>
              onRoleChange(item.key, selectedRole.value)
            }
            width={140}
            trigger={({ isOpen }) => (
              <View className="flex-row items-center mt-0.5">
                <Text
                  className="text-[10px] font-semibold text-primary"
                  numberOfLines={1}
                >
                  {getRoleLabel(item.roleInTeam)}
                </Text>
                <Ionicons
                  name={isOpen ? "chevron-up" : "chevron-down"}
                  size={10}
                  color={theme.colors.primary}
                  style={{ marginLeft: 2 }}
                />
              </View>
            )}
          />
        </View>

        <Pressable
          onPress={() => onRemove(item.key)}
          hitSlop={6}
          className="w-5 h-5 rounded-full bg-border/60 items-center justify-center active:opacity-60"
        >
          <Ionicons name="close" size={12} color={theme.colors.text} />
        </Pressable>
      </View>
    );
  }
);
DraftMemberChip.displayName = "DraftMemberChip";

export const AddMemberBottomSheet = React.forwardRef<
  BottomSheetModal,
  AddMemberBottomSheetProps
>(({ teamId, existingMembers = [], onDismiss, onSuccess }, ref) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const addMembersMutation = useAddTeamMembersMutation(teamId);

  const [draftMembers, setDraftMembers] = useState<DraftMemberItem[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>("REGISTERED");

  const [searchInput, setSearchInput] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");

  const {
    control,
    handleSubmit: handleAddGuest,
    reset: resetGuestForm,
    setError: setGuestError,
    clearErrors: clearGuestErrors,
    setValue: setGuestValue,
    watch: watchGuest,
    formState: { errors: guestErrors },
  } = useForm<GuestMemberFormValues>({
    resolver: yupResolver(guestMemberSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      sex: "MALE",
      roleInTeam: "MEMBER",
    },
  });

  const guestSex = watchGuest("sex");
  const guestRole = watchGuest("roleInTeam");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchInput.trim());
    }, 450);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const shouldSearch = debouncedKeyword.length >= 2;
  const { data: searchResults = [], isLoading: isSearching } = useSearchRescuersQuery(
    debouncedKeyword,
    { enabled: shouldSearch && activeTab === "REGISTERED" }
  );

  const existingMemberIdSet = useMemo(() => {
    const set = new Set<string>();
    existingMembers.forEach((m) => {
      if (m.memberId) set.add(m.memberId);
      if (m.phone) set.add(m.phone.trim());
    });
    return set;
  }, [existingMembers]);

  const draftMemberMap = useMemo(
    () => new Map(draftMembers.map((m) => [m.key, m])),
    [draftMembers]
  );

  const resetAll = useCallback(() => {
    setDraftMembers([]);
    setActiveTab("REGISTERED");
    setSearchInput("");
    setDebouncedKeyword("");
    resetGuestForm({
      fullName: "",
      phone: "",
      sex: "MALE",
      roleInTeam: "MEMBER",
    });
  }, [resetGuestForm]);

  const handleClose = useCallback(() => {
    if (ref && "current" in ref && ref.current) {
      ref.current.dismiss();
    }
  }, [ref]);

  const handleDismiss = useCallback(() => {
    resetAll();
    onDismiss?.();
  }, [onDismiss, resetAll]);

  const toggleSelectRescuer = useCallback(
    (userItem: UserListResponse) => {
      const isAlreadyInTeam =
        existingMemberIdSet.has(userItem.id) ||
        (userItem.phone && existingMemberIdSet.has(userItem.phone.trim()));
      const isInOtherTeam = Boolean(userItem.teamName) && !isAlreadyInTeam;

      if (isAlreadyInTeam || isInOtherTeam) return;

      setDraftMembers((prev) => {
        const exists = prev.some((m) => m.key === userItem.id);
        if (exists) {
          return prev.filter((m) => m.key !== userItem.id);
        }
        return [
          ...prev,
          {
            key: userItem.id,
            type: "REGISTERED",
            memberId: userItem.id,
            fullName: userItem.fullName,
            phone: userItem.phone,
            avatarUrl: userItem.avatarUrl,
            roleInTeam: "MEMBER",
          },
        ];
      });
    },
    [existingMemberIdSet]
  );

  const removeDraftMember = useCallback((key: string) => {
    setDraftMembers((prev) => prev.filter((m) => m.key !== key));
  }, []);

  const clearAllDraftMembers = useCallback(() => {
    setDraftMembers([]);
  }, []);

  const updateMemberRole = useCallback((key: string, newRole: RoleType) => {
    setDraftMembers((prev) =>
      prev.map((m) => (m.key === key ? { ...m, roleInTeam: newRole } : m))
    );
  }, []);

  const onAddGuestToQueue = useCallback(
    (data: GuestMemberFormValues) => {
      const cleanPhone = data.phone.trim();

      if (existingMemberIdSet.has(cleanPhone)) {
        setGuestError("phone", {
          type: "manual",
          message: "Số điện thoại này đã có trong danh sách thành viên của đội",
        });
        return;
      }

      let isDuplicate = false;
      setDraftMembers((prev) => {
        if (prev.some((m) => m.phone === cleanPhone)) {
          isDuplicate = true;
          return prev;
        }
        return [
          ...prev,
          {
            key: `guest_${cleanPhone}`,
            type: "GUEST",
            fullName: data.fullName.trim(),
            phone: cleanPhone,
            sex: data.sex,
            roleInTeam: data.roleInTeam,
          },
        ];
      });

      if (isDuplicate) {
        setGuestError("phone", {
          type: "manual",
          message: "Số điện thoại này đã có trong danh sách chờ thêm",
        });
        return;
      }

      resetGuestForm({
        fullName: "",
        phone: "",
        sex: data.sex,
        roleInTeam: data.roleInTeam,
      });
    },
    [existingMemberIdSet, resetGuestForm, setGuestError]
  );

  const handleSubmitBatch = useCallback(async () => {
    if (draftMembers.length === 0) return;

    const requestPayload: AddMemberRequest[] = draftMembers.map((m) => {
      if (m.type === "REGISTERED") {
        return {
          memberId: m.memberId,
          roleInTeam: m.roleInTeam,
        };
      }
      return {
        fullName: m.fullName,
        phone: m.phone,
        sex: m.sex,
        roleInTeam: m.roleInTeam,
      };
    });

    try {
      await addMembersMutation.mutateAsync({
        teamId,
        payload: { members: requestPayload },
      });

      Toast.show({
        type: "success",
        text1: "Thêm thành viên thành công",
        text2: `Đã gửi lời mời / thêm ${draftMembers.length} thành viên vào đội cứu hộ.`,
      });

      onSuccess?.();
      handleClose();
    } catch (error: any) {
      const err = error as ApiError;
      Toast.show({
        type: "error",
        text1: "Thao tác thất bại",
        text2: err.message || "Không thể thêm danh sách thành viên lúc này.",
      });
    }
  }, [addMembersMutation, draftMembers, handleClose, onSuccess, teamId]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        pressBehavior="close"
        opacity={0.5}
      />
    ),
    []
  );

  return (
    <BottomSheetModal
      ref={ref}
      topInset={insets.top}
      snapPoints={SNAP_POINTS}
      enableDynamicSizing={false}
      enablePanDownToClose={!addMembersMutation.isPending}
      enableOverDrag={false}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: theme.colors.surface }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.border }}
      onDismiss={handleDismiss}
    >
      <View className="flex-1">
        <View className="flex-row items-center justify-between px-4 pb-3 pt-1 border-b border-border">
          <Text className="text-lg font-bold text-text">Thêm thành viên</Text>
          <Pressable
            onPress={handleClose}
            hitSlop={8}
            className="w-8 h-8 rounded-full items-center justify-center active:opacity-60"
          >
            <Ionicons name="close" size={20} color={theme.colors.textMuted} />
          </Pressable>
        </View>

        <View className="px-4 pt-3 pb-2">
          <SegmentedTabs
            tabs={MEMBER_TABS}
            activeTab={activeTab}
            onChangeTab={(tab) => {
              setActiveTab(tab);
              if (tab === "REGISTERED") {
                clearGuestErrors();
              }
            }}
            variant="bordered"
          />
        </View>

        <BottomSheetScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: Spacing.screenHorizontal,
            paddingTop: 8,
            paddingBottom: 24,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {activeTab === "REGISTERED" && (
            <View className="gap-3">
              <BottomSheetInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Tìm người cứu hộ theo tên hoặc SĐT..."
                icon="search"
                clearable
                onClear={() => setDebouncedKeyword("")}
                autoCapitalize="none"
                returnKeyType="search"
              />

              {isSearching ? (
                <View className="py-8 items-center justify-center">
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                  <Text className="text-xs text-text-muted mt-2">
                    Đang tìm kiếm người cứu hộ...
                  </Text>
                </View>
              ) : !shouldSearch ? (
                <View className="py-8 items-center justify-center">
                  <Ionicons
                    name="search-outline"
                    size={32}
                    color={theme.colors.textMuted}
                  />
                  <Text className="text-xs text-text-muted text-center mt-2 px-6 leading-4">
                    Nhập tối thiểu 2 ký tự tên hoặc số điện thoại để tìm kiếm người cứu hộ trong hệ thống.
                  </Text>
                </View>
              ) : searchResults.length === 0 ? (
                <View className="py-8 items-center justify-center">
                  <Ionicons
                    name="people-outline"
                    size={32}
                    color={theme.colors.textMuted}
                  />
                  <Text className="text-xs text-text-muted text-center mt-2 px-4">
                    Không tìm thấy người cứu hộ nào phù hợp với từ khóa `{debouncedKeyword}`.
                  </Text>
                </View>
              ) : (
                <View className="gap-2 pb-4">
                  <Text className="text-xs font-semibold text-text-muted uppercase">
                    Kết quả tìm thấy ({searchResults.length})
                  </Text>

                  {searchResults.map((userItem) => {
                    const isAlreadyInTeam =
                      existingMemberIdSet.has(userItem.id) ||
                      (userItem.phone && existingMemberIdSet.has(userItem.phone.trim()));
                    const isInOtherTeam = Boolean(userItem.teamName) && !isAlreadyInTeam;
                    const selectedDraftItem = draftMemberMap.get(userItem.id);

                    return (
                      <RescuerItem
                        key={userItem.id}
                        userItem={userItem}
                        isAlreadyInTeam={Boolean(isAlreadyInTeam)}
                        isInOtherTeam={Boolean(isInOtherTeam)}
                        selectedDraftItem={selectedDraftItem}
                        onToggle={toggleSelectRescuer}
                        onRoleChange={updateMemberRole}
                      />
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {activeTab === "GUEST" && (
            <View className="gap-3.5 pb-4">
              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, value } }) => (
                  <BottomSheetInput
                    label="Họ và tên"
                    required
                    value={value}
                    onChangeText={onChange}
                    placeholder="VD: Nguyễn Văn Nam"
                    maxLength={100}
                    error={guestErrors.fullName?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, value } }) => (
                  <BottomSheetInput
                    label="Số điện thoại"
                    required
                    value={value}
                    onChangeText={onChange}
                    placeholder="VD: 0912345678"
                    keyboardType="phone-pad"
                    maxLength={15}
                    error={guestErrors.phone?.message}
                  />
                )}
              />

              <RadioGroup
                label="Giới tính"
                options={GENDERS}
                value={guestSex}
                onChange={(val) => setGuestValue("sex", val)}
              />

              <RadioGroup
                label="Vai trò trong đội"
                required
                options={ROLE_OPTIONS}
                value={guestRole}
                onChange={(val) => setGuestValue("roleInTeam", val)}
              />

              <View className="pt-1">
                <Button
                  title="Thêm vào danh sách"
                  variant="outline"
                  onPress={handleAddGuest(onAddGuestToQueue)}
                  size="md"
                />
              </View>
            </View>
          )}
        </BottomSheetScrollView>

        {draftMembers.length > 0 && (
          <View
            style={{
              borderTopColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              paddingBottom: Math.max(insets.bottom, 16),
            }}
            className="border-t"
          >
            <View className="px-4 pt-2.5 pb-1 flex-row items-center justify-between">
              <View
                style={{ backgroundColor: `${theme.colors.primary}18` }}
                className="px-2.5 py-0.5 rounded-full"
              >
                <Text className="text-xs font-bold text-primary">
                  Đã chọn {draftMembers.length}
                </Text>
              </View>

              <Pressable onPress={clearAllDraftMembers} hitSlop={6}>
                <Text className="text-xs font-semibold text-danger">Xóa tất cả</Text>
              </Pressable>
            </View>

            <View className="py-2 border-b border-border">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled={true}
                disallowInterruption={true}
                keyboardShouldPersistTaps="handled"
                directionalLockEnabled={true}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
              >
                {draftMembers.map((item) => (
                  <DraftMemberChip
                    key={item.key}
                    item={item}
                    onRoleChange={updateMemberRole}
                    onRemove={removeDraftMember}
                  />
                ))}
              </ScrollView>
            </View>

            <View className="px-4 pt-2.5">
              <Button
                title="Xác nhận"
                loading={addMembersMutation.isPending}
                disabled={addMembersMutation.isPending}
                onPress={handleSubmitBatch}
                size="md"
              />
            </View>
          </View>
        )}
      </View>
    </BottomSheetModal>
  );
});

AddMemberBottomSheet.displayName = "AddMemberBottomSheet";

export default AddMemberBottomSheet;
