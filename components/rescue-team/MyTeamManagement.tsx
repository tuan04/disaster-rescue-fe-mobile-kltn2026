import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import ConfirmModal from "@/components/common/ConfirmModal";
import Section from "@/components/common/Section";
import Tip from "@/components/common/Tip";
import { getRoleLabel, VEHICLE_ICONS } from "@/constants/rescueTeam";
import { Spacing, useAppTheme } from "@/constants/theme";
import {
  inventoryQueryKeys,
  useTeamInventoriesQuery,
} from "@/hooks/queries/useInventoryQueries";
import {
  useDisbandTeamMutation,
  useTeamMembersQuery,
  useUpdateTeamStatusMutation,
} from "@/hooks/queries/useRescueTeamQueries";
import { ApiError } from "@/services/api";
import type { RootState } from "@/store";
import type { MemberResponse, TeamResponse } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import { AddMemberBottomSheet } from "./AddMemberBottomSheet";
import EditTeamBottomSheet from "./EditTeamBottomSheet";
import MemberActionBottomSheet from "./MemberActionBottomSheet";
import TeamMemberCard from "./TeamMemberCard";
import {
  ActivityIndicator,
  AppState,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

export interface MyTeamManagementProps {
  team: TeamResponse;
  onRefresh?: () => void | Promise<unknown>;
  isRefreshing?: boolean;
}


export const MyTeamManagement = React.memo<MyTeamManagementProps>(
  ({ team, onRefresh, isRefreshing = false }) => {
    const theme = useAppTheme();
    const { user } = useSelector((state: RootState) => state.auth);

    const isLeader = user?.id === team.leaderId;
    const isPending = team.approvalStatus === "PENDING";
    const isApproved = team.approvalStatus === "APPROVED";

    const isReady = team.status === "READY";
    const isOffline = team.status === "OFFLINE";
    const isBusy = team.status === "BUSY";

    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [isRefreshingMembers, setIsRefreshingMembers] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState<"OFFLINE" | "READY" | null>(null);
    const [selectedMember, setSelectedMember] = useState<MemberResponse | null>(null);
    const addMemberBottomSheetRef = useRef<BottomSheetModal>(null);
    const editTeamBottomSheetRef = useRef<BottomSheetModal>(null);
    const memberActionBottomSheetRef = useRef<BottomSheetModal>(null);

    const queryClient = useQueryClient();

    const handleOpenAddMember = useCallback(() => {
      addMemberBottomSheetRef.current?.present();
    }, []);

    const handleOpenEditTeam = useCallback(() => {
      if (!isLeader) return;
      editTeamBottomSheetRef.current?.present();
    }, [isLeader]);

    const handlePressMember = useCallback((member: MemberResponse) => {
      setSelectedMember(member);
      memberActionBottomSheetRef.current?.present();
    }, []);

    const disbandTeamMutation = useDisbandTeamMutation();
    const updateTeamStatusMutation = useUpdateTeamStatusMutation();
    const {
      data: members = [],
      isLoading: isLoadingMembers,
      refetch: refetchMembers,
    } = useTeamMembersQuery(isApproved ? team.id : undefined, { status: "ACCEPTED" });

    // Changes made on another device need a fresh request on this device.
    useFocusEffect(
      useCallback(() => {
        if (!isApproved || !team.id) return;

        const refreshMembers = () => {
          if (AppState.currentState === "active") {
            void refetchMembers({ cancelRefetch: false });
            void queryClient.invalidateQueries({
              queryKey: inventoryQueryKeys.teamInventories(team.id),
            });
          }
        };
        refreshMembers();

        const subscription = AppState.addEventListener("change", (state) => {
          if (state === "active") refreshMembers();
        });

        return () => {
          subscription.remove();
        };
      }, [isApproved, team.id, refetchMembers, queryClient]),
    );

    const handleRefresh = useCallback(async () => {
      setIsRefreshingMembers(true);
      try {
        await Promise.all([
          onRefresh?.(),
          ...(isApproved ? [refetchMembers()] : []),
          ...(isApproved && team.id
            ? [
                queryClient.invalidateQueries({
                  queryKey: inventoryQueryKeys.teamInventories(team.id),
                }),
              ]
            : []),
        ]);
      } finally {
        setIsRefreshingMembers(false);
      }
    }, [onRefresh, isApproved, refetchMembers, team.id, queryClient]);

    const handleStatusChange = useCallback(
      async (newStatus: "OFFLINE" | "READY") => {
        if (!isLeader) {
          Toast.show({
            type: "error",
            text1: "Không có quyền",
            text2: "Chỉ đội trưởng mới có quyền thay đổi trạng thái hoạt động.",
          });
          return;
        }
        if (isPending) {
          Toast.show({
            type: "info",
            text1: "Đội chưa được duyệt",
            text2: "Trạng thái chỉ có thể thay đổi sau khi đội được duyệt.",
          });
          return;
        }
        if (team.status === "BUSY") {
          Toast.show({
            type: "info",
            text1: "Đội đang làm nhiệm vụ",
            text2: "Không thể thay đổi trạng thái khi đang có nhiệm vụ cứu hộ.",
          });
          return;
        }
        if (team.status === newStatus) return;

        setUpdatingStatus(newStatus);
        try {
          await updateTeamStatusMutation.mutateAsync({
            teamId: team.id,
            payload: { status: newStatus },
          });
          Toast.show({
            type: "success",
            text1: "Cập nhật trạng thái",
            text2:
              newStatus === "READY"
                ? "Đội đã sẵn sàng nhận nhiệm vụ cứu nạn."
                : "Đội đã chuyển sang trạng thái nghỉ ngơi.",
          });
        } catch (error: unknown) {
          Toast.show({
            type: "error",
            text1: "Cập nhật thất bại",
            text2:
              error instanceof Error && error.message
                ? error.message
                : "Không thể cập nhật trạng thái lúc này.",
          });
        } finally {
          setUpdatingStatus(null);
        }
      },
      [isLeader, isPending, team.id, team.status, updateTeamStatusMutation],
    );

    const handleConfirmDisband = useCallback(async () => {
      try {
        await disbandTeamMutation.mutateAsync(team.id);
        setIsConfirmModalOpen(false);

        Toast.show({
          type: "success",
          text1: isPending ? "Đã hủy yêu cầu" : "Đã giải tán đội",
          text2: isPending
            ? "Yêu cầu thành lập đội đã được hủy."
            : "Đội cứu hộ đã được giải tán thành công.",
        });
      } catch (error: any) {
        const err = error as ApiError;
        Toast.show({
          type: "error",
          text1: "Thao tác thất bại",
          text2: err.message || "Không thể thực hiện yêu cầu lúc này.",
        });
      }
    }, [disbandTeamMutation, isPending, team.id]);

    return (
      <View className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingBottom: 40,
            gap: 5,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing || isRefreshingMembers}
              onRefresh={handleRefresh}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
        >
          {isPending && (
            <Tip
              text="Đang chờ Ban quản lý xét duyệt"
              variant="warning"
              icon="shield-outline"
            />
          )}
          {/* 1. Header Card: Avatar đội & Tên đội / Chiến dịch */}
          <Section>
            <View className="flex-row items-center">
              {/* Bên trái: Avatar đội */}
              <Pressable
                onPress={isLeader ? handleOpenEditTeam : undefined}
                disabled={!isLeader}
                style={{
                  backgroundColor: `${theme.colors.primary}12`,
                  borderColor: `${theme.colors.primary}30`,
                }}
                className="w-24 h-24 rounded-full border items-center justify-center overflow-hidden mr-4 active:opacity-80"
              >
                {team.imageUrl ? (
                  <Image
                    source={{ uri: team.imageUrl }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons
                    name="camera"
                    size={36}
                    color={theme.colors.primary}
                  />
                )}
              </Pressable>

              {/* Bên phải: Tên đội & Tên chiến dịch */}
              <View className="flex-1 justify-center">
                <View className="flex-row items-center gap-1.5">
                  <Text
                    className="flex-1 text-lg font-bold text-text leading-tight"
                    numberOfLines={2}
                  >
                    {team.teamName}
                  </Text>
                  {isLeader && (
                    <Pressable
                      onPress={handleOpenEditTeam}
                      hitSlop={8}
                      style={{
                        backgroundColor: `${theme.colors.primary}12`,
                      }}
                      className="p-1.5 rounded-full active:opacity-80"
                    >
                      <Ionicons
                        name="create-outline"
                        size={16}
                        color={theme.colors.primary}
                      />
                    </Pressable>
                  )}
                </View>
                <View className="flex-row items-center mt-1.5">
                  <Ionicons
                    name="flag-outline"
                    size={13}
                    color={theme.colors.primary}
                    style={{ marginRight: 5 }}
                  />
                  <Text
                    className="text-xs font-semibold text-primary flex-1"
                    numberOfLines={1}
                  >
                    {team.campaignName || "Chiến dịch cứu trợ"}
                  </Text>
                </View>
              </View>
            </View>
          </Section>
          {/* 3. Thẻ Trạng thái hoạt động */}
          <Section
            title="Trạng thái hoạt động"
            headerRight={
              isBusy ? (
                <Badge
                  label="Đang làm nhiệm vụ"
                  variant="warning"
                  size="sm"
                />
              ) : undefined
            }
          >
            <View className="flex-row items-center gap-3">
              {/* Nút bên trái: Nghỉ ngơi */}
              <Button
                key={`btn-offline-${team.status}`}
                title="Nghỉ ngơi"
                size="sm"
                variant={isOffline ? "warning" : "neutral"}
                icon={
                  <Ionicons
                    name={isOffline ? "pause-circle" : "pause-circle-outline"}
                    size={16}
                    color={isOffline ? "#ffffff" : theme.colors.textMuted}
                  />
                }
                className="flex-1 min-h-[42px]"
                disabled={updateTeamStatusMutation.isPending}
                loading={
                  updateTeamStatusMutation.isPending && updatingStatus === "OFFLINE"
                }
                onPress={() => handleStatusChange("OFFLINE")}
              />

              {/* Nút bên phải: Hoạt động */}
              <Button
                key={`btn-ready-${team.status}`}
                title="Hoạt động"
                size="sm"
                variant={isReady || isBusy ? "success" : "neutral"}
                icon={
                  <Ionicons
                    name={
                      isReady || isBusy
                        ? "radio-button-on"
                        : "radio-button-off"
                    }
                    size={16}
                    color={
                      isReady || isBusy ? "#ffffff" : theme.colors.textMuted
                    }
                  />
                }
                className="flex-1 min-h-[42px]"
                disabled={updateTeamStatusMutation.isPending}
                loading={
                  updateTeamStatusMutation.isPending && updatingStatus === "READY"
                }
                onPress={() => handleStatusChange("READY")}
              />
            </View>
          </Section>

          {/* 4. Thẻ Phương tiện của Đội */}
          <Section
            title="Phương tiện của đội"
            headerRight={
              <Text className="text-xs text-text-muted font-medium">
                {team.vehicles?.length || 0} phương tiện
              </Text>
            }
          >
            {team.vehicles && team.vehicles.length > 0 ? (
              <View className="flex-row flex-wrap gap-2">
                {team.vehicles.map((v) => {
                  const iconName = VEHICLE_ICONS[v] || "car-outline";
                  return (
                    <View
                      key={v}
                      style={{
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.border,
                      }}
                      className="flex-row items-center px-3 py-1.5 rounded-xl border"
                    >
                      <Ionicons
                        name={iconName}
                        size={14}
                        color={theme.colors.primary}
                        style={{ marginRight: 6 }}
                      />
                      <Text className="text-xs font-semibold text-text">
                        {v}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text className="text-xs text-text-muted italic">
                Chưa có phương tiện cơ giới nào được đăng ký.
              </Text>
            )}
          </Section>

          {/* 5. Mục chuyển sang Trang Quản lý Vật tư & Trang bị của Đội */}
          {isApproved && (
            <Section>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/(pages)/team-inventory",
                    params: { teamId: team.id, teamName: team.teamName },
                  })
                }
                className="flex-row items-center justify-between py-1 active:opacity-75"
              >
                <View className="flex-row items-center flex-1 mr-3 gap-3">
                    <Ionicons
                      name="cube-outline"
                      size={20}
                      color={theme.colors.primary}
                    />
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-text">
                      Vật tư & Trang bị của đội
                    </Text>
                  </View>
                </View>

  
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={theme.colors.textMuted}
                  />
              </Pressable>
            </Section>
          )}

          {/* 5b. Mục chuyển sang Trang Lịch sử & Hành trình cứu hộ */}
          {isApproved && (
            <Section>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/(pages)/team-rescue-history" as any,
                    params: {
                      teamId: team.id,
                      teamName: team.teamName,
                      campaignName: team.campaignName || "",
                    },
                  })
                }
                className="flex-row items-center justify-between py-1 active:opacity-75"
              >
                <View className="flex-row items-center flex-1 mr-3 gap-3">
                  <Ionicons
                    name="time-outline"
                    size={20}
                    color={theme.colors.primary}
                  />
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-text">
                      Lịch sử & Hành trình cứu hộ
                    </Text>
                  </View>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={theme.colors.textMuted}
                />
              </Pressable>
            </Section>
          )}

          {/* 6. Danh sách Thành viên */}
          <Section
            title="Thành viên đội"
            headerRight={
              isApproved ? (
                <View className="flex-row items-center gap-2">
                  <Text className="text-xs text-text-muted font-medium">
                    {members.length} thành viên
                  </Text>
                  {isLeader && (
                    <Pressable
                      onPress={handleOpenAddMember}
                      hitSlop={6}
                      style={{
                        backgroundColor: `${theme.colors.primary}15`,
                        borderColor: `${theme.colors.primary}30`,
                      }}
                      className="w-7 h-7 rounded-full items-center justify-center border active:opacity-70"
                    >
                      <Ionicons name="add" size={18} color={theme.colors.primary} />
                    </Pressable>
                  )}
                </View>
              ) : undefined
            }
          >
            {isLoadingMembers ? (
              <View className="py-4 items-center justify-center">
                <ActivityIndicator size="small" color={theme.colors.primary} />
                <Text className="text-xs text-text-muted mt-1.5">
                  Đang tải thành viên...
                </Text>
              </View>
            ) : members.length === 0 ? (
              <Text className="text-xs text-text-muted italic py-2">
                Chưa có thành viên nào khác tham gia đội.
              </Text>
            ) : (
              <View className="gap-2">
                {members.map((m: MemberResponse) => (
                  <TeamMemberCard
                    key={m.id}
                    avatarUrl={m.avatarUrl}
                    fullName={m.fullName}
                    phone={m.phone}
                    onPress={() => handlePressMember(m)}
                    rightElement={
                      <View className="flex-row items-center gap-1.5">
                        <Badge
                          label={getRoleLabel(m.roleInTeam)}
                          variant={
                            m.roleInTeam === "LEADER" ? "primary" : "neutral"
                          }
                          size="sm"
                        />
                      </View>
                    }
                  />
                ))}
              </View>
            )}
          </Section>

          {/* 7. Nút Hủy yêu cầu / Giải tán đội */}
          {isLeader && (
            <View style={{ paddingHorizontal: Spacing.screenHorizontal }}>
              <Button
                title={isPending ? "Hủy yêu cầu tạo đội" : "Giải tán đội cứu hộ"}
                variant="outline"
                onPress={() => setIsConfirmModalOpen(true)}
                disabled={disbandTeamMutation.isPending}
                loading={disbandTeamMutation.isPending}
                style={{ borderColor: theme.colors.danger }}
                textStyle={{ color: theme.colors.danger }}
              />
            </View>
          )}
        </ScrollView>

        {/* Modal xác nhận Hủy / Giải tán */}
        <ConfirmModal
          visible={isConfirmModalOpen}
          title={isPending ? "Hủy yêu cầu tạo đội?" : "Giải tán đội cứu hộ?"}
          message={
            isPending
              ? "Bạn có chắc chắn muốn hủy yêu cầu thành lập đội cứu hộ này không? Thao tác này không thể hoàn tác."
              : "Bạn có chắc chắn muốn giải tán đội cứu hộ? Tất cả hoạt động cứu nạn của đội sẽ ngừng lại."
          }
          type="danger"
          confirmText="Xác nhận"
          cancelText="Quay lại"
          isLoading={disbandTeamMutation.isPending}
          onConfirm={handleConfirmDisband}
          onCancel={() => setIsConfirmModalOpen(false)}
        />
        {/* Bottom Sheet thêm thành viên */}
        <AddMemberBottomSheet
          ref={addMemberBottomSheetRef}
          teamId={team.id}
          existingMembers={members}
        />

        {/* Bottom Sheet chỉnh sửa thông tin đội (chỉ Đội trưởng) */}
        {isLeader && (
          <EditTeamBottomSheet
            ref={editTeamBottomSheetRef}
            team={team}
            onSuccess={onRefresh}
          />
        )}

        {/* Bottom Sheet thông tin và hành động thành viên */}
        <MemberActionBottomSheet
          ref={memberActionBottomSheetRef}
          member={selectedMember}
          team={team}
          isLeader={isLeader}
          currentUserId={user?.id}
          onDismiss={() => setSelectedMember(null)}
        />
      </View>
    );
  },
);

MyTeamManagement.displayName = "MyTeamManagement";

export default MyTeamManagement;
