import Badge from "@/components/common/Badge";
import ConfirmModal from "@/components/common/ConfirmModal";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import SegmentedTabs, {
  type SegmentedTabItem,
} from "@/components/common/SegmentedTabs";
import SentInvitationCard from "@/components/rescue-team/SentInvitationCard";
import TeamInvitationCard from "@/components/rescue-team/TeamInvitationCard";
import { getRoleLabel } from "@/constants/rescueTeam";
import { useAppTheme } from "@/constants/theme";
import {Pressable} from "react-native"; 
import {
  useAcceptTeamInvitationMutation,
  useApproveJoinRequestMutation,
  useCancelJoinRequestMutation,
  useDeclineTeamInvitationMutation,
  useMyActiveTeamQuery,
  useMyInvitationsQuery,
  useRejectJoinRequestMutation,
  useRemoveTeamMemberMutation,
  useTeamMembersQuery,
} from "@/hooks/queries/useRescueTeamQueries";
import type { RootState } from "@/store";
import type { MemberResponse, TeamInvitationResponse } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

export type InvitationTab = "RECEIVED" | "SENT";

export default function TeamInvitationsScreen() {
  const theme = useAppTheme();
  const [activeTab, setActiveTab] = useState<InvitationTab>("RECEIVED");
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);

  // Modals xác nhận cho Cứu hộ viên
  const [invitationToDecline, setInvitationToDecline] =
    useState<TeamInvitationResponse | null>(null);
  const [requestToCancel, setRequestToCancel] =
    useState<TeamInvitationResponse | null>(null);

  // Modals xác nhận cho Đội trưởng
  const [memberToApprove, setMemberToApprove] = useState<MemberResponse | null>(
    null,
  );
  const [memberToReject, setMemberToReject] = useState<MemberResponse | null>(
    null,
  );
  const [memberToRevoke, setMemberToRevoke] = useState<MemberResponse | null>(
    null,
  );

  // Query đội hiện tại để xác định vai trò Đội trưởng
  const { data: myTeam } = useMyActiveTeamQuery();
  const isLeader = Boolean(user?.id && myTeam?.leaderId === user?.id);

  // 1. DỮ LIỆU ĐỘI TRƯỞNG: Lấy danh sách thành viên đội (gồm REQUESTED & INVITED)
  const {
    data: teamMembers = [],
    isLoading: isLoadingMembers,
    isRefetching: isRefetchingMembers,
    refetch: refetchMembers,
  } = useTeamMembersQuery(myTeam?.id, {
    enabled: Boolean(myTeam?.id && isLeader),
  });

  // Yêu cầu xin vào đội từ cứu hộ viên gửi tới (cần Đội trưởng duyệt)
  const joinRequests = useMemo(
    () =>
      isLeader
        ? teamMembers.filter((m) => m.membershipStatus === "REQUESTED")
        : [],
    [isLeader, teamMembers],
  );

  // Lời mời do chính Đội trưởng đã gửi đi cho người khác
  const sentInvitations = useMemo(
    () =>
      isLeader
        ? teamMembers.filter((m) => m.membershipStatus === "INVITED")
        : [],
    [isLeader, teamMembers],
  );

  // 2. DỮ LIỆU CỨU HỘ VIÊN: Lấy danh sách lời mời & yêu cầu cá nhân
  const {
    data: myInvitations = [],
    isLoading: isLoadingMyInvitations,
    isRefetching: isRefetchingMyInvitations,
    refetch: refetchMyInvitations,
  } = useMyInvitationsQuery({ enabled: !isLeader });

  // Lời mời các đội gửi đến cho cứu hộ viên
  const receivedInvitations = useMemo(
    () => myInvitations.filter((i) => i.membershipStatus === "INVITED"),
    [myInvitations],
  );

  // Yêu cầu do chính cứu hộ viên gửi đi xin gia nhập các đội
  const sentRequests = useMemo(
    () => myInvitations.filter((i) => i.membershipStatus === "REQUESTED"),
    [myInvitations],
  );

  // Mutations cho Cứu hộ viên
  const acceptMutation = useAcceptTeamInvitationMutation();
  const declineMutation = useDeclineTeamInvitationMutation();
  const cancelRequestMutation = useCancelJoinRequestMutation();

  // Mutations cho Đội trưởng
  const approveMutation = useApproveJoinRequestMutation(myTeam?.id);
  const rejectMutation = useRejectJoinRequestMutation(myTeam?.id);
  const removeMemberMutation = useRemoveTeamMemberMutation(myTeam?.id);

  // Tabs hiển thị tương ứng theo vai trò (Đội trưởng vs Cứu hộ viên)
  const tabs: SegmentedTabItem<InvitationTab>[] = useMemo(() => {
    if (isLeader) {
      return [
        {
          key: "RECEIVED",
          label: "Yêu cầu gia nhập",
          icon: "person-add-outline",
          badge: joinRequests.length > 0 ? joinRequests.length : undefined,
        },
        {
          key: "SENT",
          label: "Lời mời đã gửi",
          icon: "paper-plane-outline",
          badge:
            sentInvitations.length > 0 ? sentInvitations.length : undefined,
        },
      ];
    }

    return [
      {
        key: "RECEIVED",
        label: "Lời mời đã nhận",
        icon: "mail-unread-outline",
        badge:
          receivedInvitations.length > 0
            ? receivedInvitations.length
            : undefined,
      },
      {
        key: "SENT",
        label: "Yêu cầu đã gửi",
        icon: "paper-plane-outline",
        badge: sentRequests.length > 0 ? sentRequests.length : undefined,
      },
    ];
  }, [
    isLeader,
    joinRequests.length,
    sentInvitations.length,
    receivedInvitations.length,
    sentRequests.length,
  ]);

  // --- HANDLERS DÀNH CHO CỨU HỘ VIÊN ---
  const handleAccept = useCallback(
    async (item: TeamInvitationResponse) => {
      try {
        await acceptMutation.mutateAsync(item.membershipId);
        Toast.show({
          type: "success",
          text1: "Gia nhập đội thành công!",
          text2: `Bạn đã trở thành thành viên của "${item.teamName}".`,
        });
      } catch (err: any) {
        Toast.show({
          type: "error",
          text1: "Lỗi",
          text2: err?.message || "Không thể đồng ý lời mời. Vui lòng thử lại.",
        });
      }
    },
    [acceptMutation],
  );

  const handleConfirmDecline = useCallback(async () => {
    if (!invitationToDecline) return;
    try {
      await declineMutation.mutateAsync(invitationToDecline.membershipId);
      Toast.show({
        type: "info",
        text1: "Đã từ chối lời mời",
        text2: `Bạn đã từ chối tham gia "${invitationToDecline.teamName}".`,
      });
      setInvitationToDecline(null);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Lỗi",
        text2: err?.message || "Không thể từ chối lời mời. Vui lòng thử lại.",
      });
    }
  }, [invitationToDecline, declineMutation]);

  const handleConfirmCancelRequest = useCallback(async () => {
    if (!requestToCancel) return;
    try {
      await cancelRequestMutation.mutateAsync(requestToCancel.membershipId);
      Toast.show({
        type: "success",
        text1: "Đã hủy yêu cầu",
        text2: `Đã hủy yêu cầu xin gia nhập đội "${requestToCancel.teamName}".`,
      });
      setRequestToCancel(null);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Lỗi",
        text2: err?.message || "Không thể hủy yêu cầu lúc này.",
      });
    }
  }, [requestToCancel, cancelRequestMutation]);

  // --- HANDLERS DÀNH CHO ĐỘI TRƯỞNG ---
  const handleConfirmApprove = useCallback(async () => {
    if (!memberToApprove) return;
    try {
      await approveMutation.mutateAsync(memberToApprove.id);
      Toast.show({
        type: "success",
        text1: "Duyệt thành viên thành công",
        text2: `"${memberToApprove.fullName}" đã chính thức gia nhập đội.`,
      });
      setMemberToApprove(null);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Lỗi",
        text2: err?.message || "Không thể duyệt yêu cầu gia nhập lúc này.",
      });
    }
  }, [memberToApprove, approveMutation]);

  const handleConfirmReject = useCallback(async () => {
    if (!memberToReject) return;
    try {
      await rejectMutation.mutateAsync(memberToReject.id);
      Toast.show({
        type: "info",
        text1: "Đã từ chối yêu cầu",
        text2: `Đã từ chối yêu cầu gia nhập của "${memberToReject.fullName}".`,
      });
      setMemberToReject(null);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Lỗi",
        text2: err?.message || "Không thể từ chối yêu cầu lúc này.",
      });
    }
  }, [memberToReject, rejectMutation]);

  const handleConfirmRevoke = useCallback(async () => {
    if (!memberToRevoke || !myTeam?.id) return;
    try {
      await removeMemberMutation.mutateAsync({
        teamId: myTeam.id,
        memberId: memberToRevoke.id,
      });
      Toast.show({
        type: "success",
        text1: "Đã thu hồi lời mời",
        text2: `Đã thu hồi lời mời tham gia của ${memberToRevoke.fullName}.`,
      });
      setMemberToRevoke(null);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Lỗi",
        text2: err?.message || "Không thể thu hồi lời mời lúc này.",
      });
    }
  }, [memberToRevoke, myTeam?.id, removeMemberMutation]);

  // --- RENDER ITEMS ---
  const renderRescuerReceivedItem = useCallback(
    ({ item }: { item: TeamInvitationResponse }) => (
      <TeamInvitationCard
        item={item}
        onAccept={handleAccept}
        onDecline={(inv) => setInvitationToDecline(inv)}
        isAccepting={
          acceptMutation.isPending &&
          acceptMutation.variables === item.membershipId
        }
        isDeclining={
          declineMutation.isPending &&
          declineMutation.variables === item.membershipId
        }
        isActionDisabled={acceptMutation.isPending || declineMutation.isPending}
      />
    ),
    [
      acceptMutation.isPending,
      acceptMutation.variables,
      declineMutation.isPending,
      declineMutation.variables,
      handleAccept,
    ],
  );

  const renderRescuerSentItem = useCallback(
    ({ item }: { item: TeamInvitationResponse }) => (
      <TeamInvitationCard
        item={item}
        onCancelRequest={(inv) => setRequestToCancel(inv)}
        isCancelling={
          cancelRequestMutation.isPending &&
          cancelRequestMutation.variables === item.membershipId
        }
        isActionDisabled={cancelRequestMutation.isPending}
      />
    ),
    [cancelRequestMutation.isPending, cancelRequestMutation.variables],
  );

  const renderLeaderRequestItem = useCallback(
    ({ item }: { item: MemberResponse }) => (
      <SentInvitationCard
        member={item}
        onApprove={(m) => setMemberToApprove(m)}
        onReject={(m) => setMemberToReject(m)}
        isApproving={
          approveMutation.isPending && approveMutation.variables === item.id
        }
        isRejecting={
          rejectMutation.isPending && rejectMutation.variables === item.id
        }
      />
    ),
    [
      approveMutation.isPending,
      approveMutation.variables,
      rejectMutation.isPending,
      rejectMutation.variables,
    ],
  );

  const renderLeaderSentItem = useCallback(
    ({ item }: { item: MemberResponse }) => (
      <SentInvitationCard
        member={item}
        onRevoke={(m) => setMemberToRevoke(m)}
        isRevoking={
          removeMemberMutation.isPending &&
          removeMemberMutation.variables?.memberId === item.id
        }
      />
    ),
    [
      removeMemberMutation.isPending,
      removeMemberMutation.variables?.memberId,
    ],
  );

  // --- EMPTY STATES ---
  const renderEmptyState = useCallback(() => {
    const isLoading = isLeader ? isLoadingMembers : isLoadingMyInvitations;

    if (isLoading) {
      return (
        <View className="py-20 items-center justify-center">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text className="text-xs text-text-muted mt-3">
            Đang tải dữ liệu...
          </Text>
        </View>
      );
    }

    if (isLeader) {
      if (activeTab === "RECEIVED") {
        return (
          <View className="flex-1 items-center justify-center py-20 px-6">
            <View
              style={{ backgroundColor: `${theme.colors.primary}15` }}
              className="mb-4 h-16 w-16 items-center justify-center rounded-full"
            >
              <Ionicons
                name="person-add-outline"
                size={32}
                color={theme.colors.primary}
              />
            </View>
            <Text className="mb-1 text-base font-bold text-text text-center">
              Chưa có yêu cầu gia nhập
            </Text>
            <Text className="text-xs text-text-muted text-center leading-4 max-w-[260px]">
              Hiện tại chưa có cứu hộ viên nào gửi yêu cầu xin gia nhập đội của bạn.
            </Text>
          </View>
        );
      }

      return (
        <View className="flex-1 items-center justify-center py-20 px-6">
          <View
            style={{ backgroundColor: `${theme.colors.secondary}15` }}
            className="mb-4 h-16 w-16 items-center justify-center rounded-full"
          >
            <Ionicons
              name="paper-plane-outline"
              size={32}
              color={theme.colors.secondary}
            />
          </View>
          <Text className="mb-1 text-base font-bold text-text text-center">
            Chưa gửi lời mời nào
          </Text>
          <Text className="text-xs text-text-muted text-center leading-4 max-w-[260px]">
            Các lời mời do bạn gửi tới các cứu hộ viên khác sẽ hiển thị tại đây khi đang chờ họ phản hồi.
          </Text>
        </View>
      );
    }

    // Rescuer
    if (activeTab === "RECEIVED") {
      return (
        <View className="flex-1 items-center justify-center py-20 px-6">
          <View
            style={{ backgroundColor: `${theme.colors.primary}15` }}
            className="mb-4 h-16 w-16 items-center justify-center rounded-full"
          >
            <Ionicons
              name="mail-unread-outline"
              size={32}
              color={theme.colors.primary}
            />
          </View>
          <Text className="mb-1 text-base font-bold text-text text-center">
            Chưa có lời mời nào
          </Text>
          <Text className="text-xs text-text-muted text-center leading-4 max-w-[260px]">
            Khi các đội cứu trợ gửi lời mời tham gia đến bạn, thông tin lời mời sẽ hiển thị tại đây.
          </Text>
        </View>
      );
    }

    return (
      <View className="flex-1 items-center justify-center py-20 px-6">
        <View
          style={{ backgroundColor: `${theme.colors.secondary}15` }}
          className="mb-4 h-16 w-16 items-center justify-center rounded-full"
        >
          <Ionicons
            name="paper-plane-outline"
            size={32}
            color={theme.colors.secondary}
          />
        </View>
        <Text className="mb-1 text-base font-bold text-text text-center">
          Chưa gửi yêu cầu nào
        </Text>
        <Text className="text-xs text-text-muted text-center leading-4 max-w-[260px]">
          Các đội cứu hộ mà bạn đã bấm xin gia nhập sẽ hiển thị tại đây trong lúc chờ Đội trưởng duyệt.
        </Text>
      </View>
    );
  }, [
    isLeader,
    isLoadingMembers,
    isLoadingMyInvitations,
    activeTab,
    theme.colors.primary,
    theme.colors.secondary,
  ]);

  // Cấu hình dữ liệu hiển thị theo vai trò & tab
  const listData = useMemo(() => {
    if (isLeader) {
      return activeTab === "RECEIVED" ? joinRequests : sentInvitations;
    }
    return activeTab === "RECEIVED" ? receivedInvitations : sentRequests;
  }, [
    isLeader,
    activeTab,
    joinRequests,
    sentInvitations,
    receivedInvitations,
    sentRequests,
  ]);

  const isRefreshing = isLeader
    ? isRefetchingMembers
    : isRefetchingMyInvitations;

  const handleRefresh = isLeader ? refetchMembers : refetchMyInvitations;

  // CITIZEN không có quyền truy cập trang lời mời tham gia đội
  if (!isAuthenticated || user?.role === "CITIZEN") {
    const isCitizen = isAuthenticated && user?.role === "CITIZEN";
    return (
      <ScreenContainer
        scrollable={false}
        className="flex-1 bg-background"
        header={
          <Header
            title="Lời mời tham gia đội"
            showBackButton={true}
            onBackPress={() => router.back()}
          />
        }
      >
        <View className="flex-1 items-center justify-center p-6">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-amber-500/10 mb-4">
            <Ionicons
              name={isCitizen ? "people-outline" : "lock-closed-outline"}
              size={42}
              color="#f59e0b"
            />
          </View>
          <Text className="text-lg font-bold text-text text-center">
            {isCitizen ? "Không có quyền truy cập" : "Yêu cầu đăng nhập"}
          </Text>
          <Text className="mt-2 text-center text-xs text-text-muted leading-5 px-4">
            {isCitizen
              ? "Tính năng lời mời và quản lý đội chỉ dành cho tài khoản Cứu hộ viên hoặc Đội trưởng. Bạn có thể nâng cấp tài khoản trong mục Cài đặt."
              : "Bạn cần đăng nhập với vai trò cứu hộ viên để xem và quản lý các lời mời tham gia đội cứu hộ."}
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
      noPaddingHorizontal
      header={
        <Header
          title={
            isLeader ? "Quản lý yêu cầu & lời mời" : "Lời mời tham gia đội"
          }
          onBackPress={() => router.back()}
        />
      }
    >
      {/* Tabs chuyển đổi */}
      <SegmentedTabs
        tabs={tabs}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        variant="line"
      />

      {/* Danh sách tương ứng */}
      <View className="flex-1">
        <FlatList
          data={listData as any[]}
          keyExtractor={(item) =>
            isLeader ? item.id : item.membershipId
          }
          renderItem={
            isLeader
              ? activeTab === "RECEIVED"
                ? (renderLeaderRequestItem as any)
                : (renderLeaderSentItem as any)
              : activeTab === "RECEIVED"
                ? (renderRescuerReceivedItem as any)
                : (renderRescuerSentItem as any)
          }
          ListEmptyComponent={renderEmptyState}
          contentContainerStyle={{
            flexGrow: 1,
            padding: 16,
            gap: 4,
          }}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
        />
      </View>

      {/* --- CÁC MODAL XÁC NHẬN --- */}

      {/* 1. Cứu hộ viên từ chối lời mời */}
      <ConfirmModal
        visible={Boolean(invitationToDecline)}
        title="Từ chối lời mời"
        message={`Bạn có chắc muốn từ chối lời mời tham gia "${invitationToDecline?.teamName}" không?`}
        confirmText="Từ chối"
        cancelText="Quay lại"
        type="danger"
        isLoading={declineMutation.isPending}
        onConfirm={handleConfirmDecline}
        onCancel={() => setInvitationToDecline(null)}
      />

      {/* 2. Cứu hộ viên hủy yêu cầu xin gia nhập */}
      <ConfirmModal
        visible={Boolean(requestToCancel)}
        title="Hủy yêu cầu xin gia nhập"
        message={`Bạn có chắc chắn muốn hủy yêu cầu xin gia nhập đội "${requestToCancel?.teamName}" không?`}
        confirmText="Hủy yêu cầu"
        cancelText="Quay lại"
        type="warning"
        icon="close-circle-outline"
        isLoading={cancelRequestMutation.isPending}
        onConfirm={handleConfirmCancelRequest}
        onCancel={() => setRequestToCancel(null)}
      />

      {/* 3. Đội trưởng duyệt yêu cầu gia nhập */}
      <ConfirmModal
        visible={Boolean(memberToApprove)}
        title="Duyệt thành viên vào đội"
        message={`Bạn có chắc muốn duyệt "${memberToApprove?.fullName}" vào đội với vai trò ${getRoleLabel(
          memberToApprove?.roleInTeam,
        )} không?`}
        confirmText="Duyệt vào đội"
        cancelText="Quay lại"
        type="success"
        icon="checkmark-circle-outline"
        isLoading={approveMutation.isPending}
        onConfirm={handleConfirmApprove}
        onCancel={() => setMemberToApprove(null)}
      />

      {/* 4. Đội trưởng từ chối yêu cầu gia nhập */}
      <ConfirmModal
        visible={Boolean(memberToReject)}
        title="Từ chối yêu cầu gia nhập"
        message={`Bạn có chắc muốn từ chối yêu cầu xin gia nhập của "${memberToReject?.fullName}" không?`}
        confirmText="Từ chối"
        cancelText="Quay lại"
        type="danger"
        isLoading={rejectMutation.isPending}
        onConfirm={handleConfirmReject}
        onCancel={() => setMemberToReject(null)}
      />

      {/* 5. Đội trưởng thu hồi lời mời đã gửi */}
      <ConfirmModal
        visible={Boolean(memberToRevoke)}
        title="Thu hồi lời mời"
        message={`Bạn có chắc chắn muốn thu hồi lời mời tham gia của "${memberToRevoke?.fullName}" không?`}
        confirmText="Thu hồi"
        cancelText="Quay lại"
        type="warning"
        isLoading={removeMemberMutation.isPending}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setMemberToRevoke(null)}
      />
    </ScreenContainer>
  );
}
