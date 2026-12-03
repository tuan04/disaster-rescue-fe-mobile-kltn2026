import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import SearchBar from "@/components/common/SearchBar";
import FAB from "@/components/common/FAB";
import RescueTeamCard from "@/components/rescue-team/RescueTeamCard";
import ConfirmModal from "@/components/common/ConfirmModal";
import MyTeamManagement from "@/components/rescue-team/MyTeamManagement";
import CreateTeamBottomSheet from "@/components/rescue-team/CreateTeamBottomSheet";
import { useAppTheme } from "@/constants/theme";
import {
  useActiveTeamsQuery,
  useMyActiveTeamQuery,
  useMyInvitationsQuery,
  useRequestJoinTeamMutation,
  useTeamMembersQuery,
} from "@/hooks/queries/useRescueTeamQueries";
import type { RootState } from "@/store";
import type { TeamSummaryResponse } from "@/types/rescueTeam";
import { ROLE_OPTIONS, type TeamAssignableRole } from "@/constants/rescueTeam";
import RadioGroup from "@/components/common/RadioGroup";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

export default function RescueTeamScreen() {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [teamToJoin, setTeamToJoin] = useState<TeamSummaryResponse | null>(null);
  const [selectedRole, setSelectedRole] = useState<TeamAssignableRole>("MEMBER");

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedKeyword(searchQuery.trim());
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const {
    data: myTeam,
    isLoading: isLoadingMyTeam,
    isRefetching: isRefetchingMyTeam,
    refetch: refetchMyTeam,
  } = useMyActiveTeamQuery({ enabled: isAuthenticated });

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
  } = useActiveTeamsQuery(debouncedKeyword);

  const teams = data?.content ?? [];

  const handleOpenInvitations = () => {
    router.push("/(pages)/team-invitations");
  };

  const handleOpenQR = () => {
    Toast.show({
      type: "info",
      text1: "Mã QR",
      text2: "Tính năng quét mã QR đội cứu hộ hoặc chia sẻ thông tin đội.",
    });
  };

  const handleTeamPress = (team: TeamSummaryResponse) => {
    Toast.show({
      type: "info",
      text1: team.teamName,
      text2: `Chiến dịch: ${team.campaignName || "Chưa cập nhật"} | Đội trưởng: ${team.leaderName || "Chưa cập nhật"}`,
    });
  };

  const requestJoinTeamMutation = useRequestJoinTeamMutation();

  const handleJoinTeam = useCallback(
    (team: TeamSummaryResponse) => {
      if (!isAuthenticated) {
        Toast.show({
          type: "error",
          text1: "Yêu cầu đăng nhập",
          text2: "Vui lòng đăng nhập để gửi yêu cầu gia nhập đội cứu hộ.",
        });
        return;
      }

      if (user?.role !== "RESCUER") {
        Toast.show({
          type: "info",
          text1: "Chỉ dành cho Cứu hộ viên",
          text2: "Chỉ tài khoản cứu hộ viên mới có quyền xin gia nhập đội cứu hộ.",
        });
        return;
      }

      setSelectedRole("MEMBER");
      setTeamToJoin(team);
    },
    [isAuthenticated, user?.role]
  );

  const handleConfirmJoin = useCallback(async () => {
    if (!teamToJoin) return;
    try {
      await requestJoinTeamMutation.mutateAsync({
        teamId: teamToJoin.id,
        payload: { roleInTeam: selectedRole },
      });
      Toast.show({
        type: "success",
        text1: "Đã gửi yêu cầu",
        text2: `Đã gửi yêu cầu tham gia đội "${teamToJoin.teamName}". Vui lòng chờ Đội trưởng phê duyệt.`,
      });
      setTeamToJoin(null);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Không thể gửi yêu cầu",
        text2: err?.message || "Đã xảy ra lỗi khi xin gia nhập đội.",
      });
    }
  }, [teamToJoin, selectedRole, requestJoinTeamMutation]);

  const createTeamSheetRef = useRef<BottomSheetModal>(null);

  const handleCreateTeam = useCallback(() => {
    if (!isAuthenticated) {
      Toast.show({
        type: "error",
        text1: "Yêu cầu đăng nhập",
        text2: "Vui lòng đăng nhập để gửi yêu cầu thành lập đội cứu hộ.",
      });
      return;
    }
    createTeamSheetRef.current?.present();
  }, [isAuthenticated]);

  const handleCreateTeamSuccess = useCallback(() => {
    refetchMyTeam();
    refetch();
  }, [refetchMyTeam, refetch]);

  const isLeader = Boolean(user?.id && myTeam?.leaderId === user?.id);
  const { data: teamMembers = [] } = useTeamMembersQuery(myTeam?.id, {
    enabled: Boolean(myTeam?.id && isLeader),
  });
  const { data: myInvitations = [] } = useMyInvitationsQuery({
    enabled: Boolean(isAuthenticated && !isLeader),
  });

  const pendingBadgeCount = useMemo(() => {
    if (isLeader) {
      return teamMembers.filter(
        (m) => m.membershipStatus === "REQUESTED" || m.membershipStatus === "INVITED",
      ).length;
    }
    return myInvitations.filter((inv) => inv.membershipStatus === "INVITED").length;
  }, [isLeader, teamMembers, myInvitations]);

  const canJoinTeam = Boolean(
    isAuthenticated && user?.role === "RESCUER" && !myTeam
  );
  const canCreateTeam = Boolean(
    isAuthenticated && user?.role === "RESCUER" && !myTeam
  );

  const canShowInvitations = Boolean(
    isAuthenticated && (user?.role === "RESCUER" || user?.role === "LEADER")
  );

  const headerRightButtons = (
    <View className="flex-row items-center gap-1">
      {canShowInvitations && (
        <Pressable
          onPress={handleOpenInvitations}
          className="p-2 active:opacity-60 relative"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MaterialCommunityIcons
            name="email-plus-outline"
            size={20}
            color={theme.colors.onPrimary}
          />
          {pendingBadgeCount > 0 && (
            <View
              style={{ backgroundColor: theme.colors.warning }}
              className="absolute top-1 right-1 min-w-[15px] h-[15px] rounded-full items-center justify-center px-0.5 border border-primary"
            >
              <Text className="text-[9px] font-bold text-white">
                {pendingBadgeCount > 9 ? "9+" : pendingBadgeCount}
              </Text>
            </View>
          )}
        </Pressable>
      )}

      <Pressable
        onPress={handleOpenQR}
        className="p-2 active:opacity-60"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <MaterialCommunityIcons
          name="qrcode-scan"
          size={20}
          color={theme.colors.onPrimary}
        />
      </Pressable>
    </View>
  );

  const renderEmptyState = () => {
    if (isLoading) return null;

    const isSearching = debouncedKeyword.length > 0;

    return (
      <View className="items-center justify-center py-16 px-6">
        <View
          style={{
            backgroundColor: `${theme.colors.primary}12`,
            borderColor: `${theme.colors.primary}25`,
          }}
          className="mb-4 h-20 w-20 items-center justify-center rounded-full border"
        >
          <MaterialCommunityIcons
            name={isSearching ? "text-search" : "account-group-outline"}
            size={40}
            color={theme.colors.primary}
          />
        </View>

        <Text className="text-base font-bold text-text text-center mb-1.5">
          {isSearching
            ? `Không tìm thấy kết quả cho "${debouncedKeyword}"`
            : "Chưa có đội cứu hộ nào hoạt động"}
        </Text>

        <Text className="text-xs text-text-muted text-center leading-5 max-w-[280px]">
          {isSearching
            ? "Vui lòng thử tìm kiếm với tên đội hoặc số điện thoại khác."
            : "Các đội cứu hộ đang tham gia chiến dịch cứu nạn sẽ xuất hiện tại đây khi được phê duyệt."}
        </Text>

        {isSearching && (
          <Pressable
            onPress={() => setSearchQuery("")}
            style={{
              backgroundColor: `${theme.colors.primary}1A`,
              borderColor: `${theme.colors.primary}33`,
            }}
            className="mt-4 rounded-xl px-4 py-2 border active:opacity-70"
          >
            <Text className="text-xs font-semibold text-primary">
              Xóa tìm kiếm
            </Text>
          </Pressable>
        )}
      </View>
    );
  };

  if (isAuthenticated && isLoadingMyTeam) {
    return (
      <ScreenContainer
        scrollable={false}
        header={<Header title="Đội cứu hộ" showBackButton={true} />}
        className="bg-background flex-1"
      >
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text className="mt-3 text-sm text-text-muted">
            Đang tải thông tin đội cứu hộ...
          </Text>
        </View>
      </ScreenContainer>
    );
  }

  if (myTeam) {
    return (
      <ScreenContainer
        scrollable={false}
        header={
          <Header
            title="Quản lý đội cứu hộ"
            showBackButton={true}
            right={headerRightButtons}
          />
        }
        className="bg-background flex-1"
        noPaddingHorizontal
      >
        <MyTeamManagement
          team={myTeam}
          onRefresh={refetchMyTeam}
          isRefreshing={isRefetchingMyTeam}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      scrollable={false}
      header={
        <Header
          title="Đội cứu hộ"
          showBackButton={true}
          right={headerRightButtons}
        />
      }
      className="bg-background flex-1"
    >
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        onClear={() => setSearchQuery("")}
        placeholder="Tìm kiếm đội cứu hộ, chiến dịch, SĐT..."
        isLoading={isLoading}
        className="mb-3"
      />

      {isLoading ? (
        <View className="flex-1 items-center justify-center py-20">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text className="mt-3 text-sm text-text-muted">
            Đang tải danh sách đội cứu hộ...
          </Text>
        </View>
      ) : (
        <FlatList
          data={teams}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16) + 76,
            gap: 3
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
            <RescueTeamCard
              item={item}
              onPress={handleTeamPress}
              onJoin={canJoinTeam ? handleJoinTeam : undefined}
              showJoinButton={canJoinTeam}
              isJoining={
                requestJoinTeamMutation.isPending &&
                requestJoinTeamMutation.variables?.teamId === item.id
              }
            />
          )}
          ListEmptyComponent={renderEmptyState}
        />
      )}

      {canCreateTeam && (
        <FAB
          icon="add"
          onPress={handleCreateTeam}
          style={{
            bottom: Math.max(insets.bottom, 16) + 12,
            right: 16,
          }}
          className="absolute"
          accessibilityLabel="Tạo đội cứu hộ"
        />
      )}

      <CreateTeamBottomSheet
        ref={createTeamSheetRef}
        onSuccess={handleCreateTeamSuccess}
      />

      {/* Modal xác nhận xin gia nhập đội với lựa chọn vai trò */}
      <ConfirmModal
        visible={Boolean(teamToJoin)}
        title="Xin gia nhập đội cứu hộ"
        message={`Bạn đang gửi yêu cầu tham gia đội "${teamToJoin?.teamName}".`}
        confirmText="Gửi yêu cầu"
        cancelText="Để sau"
        type="primary"
        icon="person-add-outline"
        isLoading={requestJoinTeamMutation.isPending}
        onConfirm={handleConfirmJoin}
        onCancel={() => setTeamToJoin(null)}
      >
        <View className="p-2 mb-3">
          <RadioGroup<TeamAssignableRole>
            label="Vai trò tham gia:"
            options={ROLE_OPTIONS}
            value={selectedRole}
            onChange={setSelectedRole}
            direction="row"
          />
        </View>
      </ConfirmModal>
    </ScreenContainer>
  );
}

