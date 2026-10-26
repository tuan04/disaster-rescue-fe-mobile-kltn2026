import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import ConfirmModal from "@/components/common/ConfirmModal";
import Section from "@/components/common/Section";
import { getRoleLabel, VEHICLE_ICONS } from "@/constants/rescueTeam";
import { Spacing, useAppTheme } from "@/constants/theme";
import {
  useDisbandTeamMutation,
  useTeamMembersQuery,
  useUpdateTeamMutation,
} from "@/hooks/queries/useRescueTeamQueries";
import { ApiError } from "@/services/api";
import type { RootState } from "@/store";
import type { MemberResponse, TeamResponse } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import React, { useCallback, useRef, useState } from "react";
import { AddMemberBottomSheet } from "./AddMemberBottomSheet";
import MemberActionBottomSheet from "./MemberActionBottomSheet";
import TeamMemberCard from "./TeamMemberCard";
import {
  ActivityIndicator,
  Modal,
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
  onRefresh?: () => void;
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
    const [updatingStatus, setUpdatingStatus] = useState<"OFFLINE" | "READY" | null>(null);
    const [selectedMember, setSelectedMember] = useState<MemberResponse | null>(null);
    const addMemberBottomSheetRef = useRef<BottomSheetModal>(null);
    const memberActionBottomSheetRef = useRef<BottomSheetModal>(null);

    const handleOpenAddMember = useCallback(() => {
      addMemberBottomSheetRef.current?.present();
    }, []);

    const handlePressMember = useCallback((member: MemberResponse) => {
      setSelectedMember(member);
      memberActionBottomSheetRef.current?.present();
    }, []);

    const disbandTeamMutation = useDisbandTeamMutation();
    const updateTeamMutation = useUpdateTeamMutation();
    const { data: members = [], isLoading: isLoadingMembers } =
      useTeamMembersQuery(isApproved ? team.id : undefined);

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
          await updateTeamMutation.mutateAsync({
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
        } catch (error: any) {
          const err = error as ApiError;
          Toast.show({
            type: "error",
            text1: "Cập nhật thất bại",
            text2: err.message || "Không thể cập nhật trạng thái lúc này.",
          });
        } finally {
          setUpdatingStatus(null);
        }
      },
      [isLeader, isPending, team.id, team.status, updateTeamMutation],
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
            onRefresh ? (
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={onRefresh}
                colors={[theme.colors.primary]}
                tintColor={theme.colors.primary}
              />
            ) : undefined
          }
        >
          {/* 1. Header Card: Avatar đội & Tên đội / Chiến dịch */}
          <Section>
            <View className="flex-row items-center">
              {/* Bên trái: Avatar đội (hình tròn, to, camera icon, không có dấu +) */}
              <Pressable
                style={{
                  backgroundColor: `${theme.colors.primary}12`,
                  borderColor: `${theme.colors.primary}30`,
                }}
                className="w-24 h-24 rounded-full border items-center justify-center mr-4 active:opacity-80"
              >
                <Ionicons
                  name="camera"
                  size={36}
                  color={theme.colors.primary}
                />
              </Pressable>

              {/* Bên phải: Tên đội & Tên chiến dịch */}
              <View className="flex-1 justify-center">
                <Text
                  className="text-lg font-bold text-text leading-tight"
                  numberOfLines={2}
                >
                  {team.teamName}
                </Text>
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
          {/* 2. Banner thông báo khi ở trạng thái PENDING */}
          {isPending && (
            <View
              style={{
                backgroundColor: `${theme.colors.warning}12`,
                borderColor: `${theme.colors.warning}35`,
              }}
              className="p-4 rounded-2xl border"
            >
              <View className="flex-row items-center mb-1.5">
                <Ionicons
                  name="shield-outline"
                  size={20}
                  color={theme.colors.warning}
                  style={{ marginRight: 8 }}
                />
                <Text className="text-sm font-bold text-warning">
                  Đang chờ Ban quản lý xét duyệt
                </Text>
              </View>

              <Text className="text-xs text-text leading-5">
                Yêu cầu tạo đội của bạn đã được tiếp nhận và đang trong quá
                trình thẩm duyệt. Sau khi được duyệt, bạn có thể nhận nhiệm vụ
                cứu hộ và mời thành viên vào đội.
              </Text>

              {team.requestedAt && (
                <Text className="text-[11px] text-text-muted mt-2">
                  Thời gian gửi: {team.requestedAt}
                </Text>
              )}
            </View>
          )}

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
                disabled={updateTeamMutation.isPending}
                loading={
                  updateTeamMutation.isPending && updatingStatus === "OFFLINE"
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
                disabled={updateTeamMutation.isPending}
                loading={
                  updateTeamMutation.isPending && updatingStatus === "READY"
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

          {/* 5. Danh sách Thành viên */}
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
                {members.map((m: MemberResponse) => {
                  const isInvited = m.membershipStatus === "INVITED";
                  return (
                    <TeamMemberCard
                      key={m.id}
                      avatarUrl={m.avatarUrl}
                      fullName={m.fullName}
                      phone={m.phone}
                      onPress={() => handlePressMember(m)}
                      rightElement={
                        <View className="flex-row items-center gap-1.5">
                          {isInvited ? (
                            <Badge
                              label="Chờ phản hồi"
                              variant="warning"
                              size="sm"
                            />
                          ) : (
                            <Badge
                              label={getRoleLabel(m.roleInTeam)}
                              variant={
                                m.roleInTeam === "LEADER" ? "primary" : "neutral"
                              }
                              size="sm"
                            />
                          )}
                        </View>
                      }
                    />
                  );
                })}
              </View>
            )}
          </Section>

          {/* 6. Nút Hủy yêu cầu / Giải tán đội */}
          {isLeader && (
            <View style={{ paddingHorizontal: Spacing.screenHorizontal}}>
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
