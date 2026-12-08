import AppImage from "@/components/common/AppImage";
import AppModal from "@/components/common/AppModal";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import { getRoleLabel } from "@/constants/rescueTeam";
import { useAppTheme } from "@/constants/theme";
import {
    useRemoveTeamMemberMutation,
    useTransferLeaderMutation,
} from "@/hooks/queries/useRescueTeamQueries";
import { userQueryKeys } from "@/hooks/queries/useUserQueries";
import { ApiError, refreshSessionTokens } from "@/services/api";
import { useQueryClient } from "@tanstack/react-query";
import type { MemberResponse, TeamResponse } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import {
    BottomSheetBackdrop,
    type BottomSheetBackdropProps,
    BottomSheetModal,
    BottomSheetView,
} from "@gorhom/bottom-sheet";
import React, { forwardRef, useCallback, useState } from "react";
import {
    Pressable,
    Text,
    TouchableHighlight,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

export interface MemberActionBottomSheetProps {
    member: MemberResponse | null;
    team: TeamResponse;
    isLeader: boolean;
    currentUserId?: string;
    onDismiss?: () => void;
    onSuccess?: () => void;
}

type ActiveActionModal = "APPOINT" | "REMOVE" | null;

export const MemberActionBottomSheet = forwardRef<
    BottomSheetModal,
    MemberActionBottomSheetProps
>(
    (
        { member, team, isLeader, currentUserId, onDismiss, onSuccess },
        ref
    ) => {
        const theme = useAppTheme();
        const insets = useSafeAreaInsets();
        const queryClient = useQueryClient();

        // Quản lý Modal popup xác nhận nổi lên giữa màn hình
        const [activeModal, setActiveModal] = useState<ActiveActionModal>(null);

        const transferLeaderMutation = useTransferLeaderMutation();
        const removeMemberMutation = useRemoveTeamMemberMutation(team.id);

        const isSelf = Boolean(member && member.memberId === currentUserId);
        const isMemberLeader = member?.roleInTeam === "LEADER";
        const isInvited = member?.membershipStatus === "INVITED";

        // Chỉ có Đội trưởng mới được bổ nhiệm hoặc mời ra khỏi đội với thành viên khác
        const canManage = isLeader && !isSelf && !isMemberLeader;

        const renderBackdrop = useCallback(
            (props: BottomSheetBackdropProps) => (
                <BottomSheetBackdrop
                    {...props}
                    disappearsOnIndex={-1}
                    appearsOnIndex={0}
                    opacity={0.5}
                    pressBehavior="close"
                />
            ),
            []
        );

        const handleCloseSheet = useCallback(() => {
            if (ref && "current" in ref) {
                ref.current?.dismiss();
            }
        }, [ref]);

        const handleDismiss = useCallback(() => {
            setActiveModal(null);
            onDismiss?.();
        }, [onDismiss]);

        // Xác nhận Bổ nhiệm Đội trưởng
        const handleConfirmAppointLeader = useCallback(async () => {
            if (!member) return;

            try {
                await transferLeaderMutation.mutateAsync({
                    teamId: team.id,
                    payload: {
                        newLeaderId: member.memberId,
                    },
                });

                queryClient.invalidateQueries({ queryKey: userQueryKeys.profile });
                void refreshSessionTokens();

                Toast.show({
                    type: "success",
                    text1: "Bổ nhiệm thành công",
                    text2: `Đã bổ nhiệm ${member.fullName} làm Đội trưởng mới.`,
                });

                setActiveModal(null);
                handleCloseSheet();
                onSuccess?.();
            } catch (error: any) {
                const err = error as ApiError;
                Toast.show({
                    type: "error",
                    text1: "Bổ nhiệm thất bại",
                    text2: err.message || "Không thể chuyển giao quyền Đội trưởng.",
                });
            }
        }, [queryClient, handleCloseSheet, member, onSuccess, team.id, transferLeaderMutation]);

        // Xác nhận Mời ra khỏi đội
        const handleConfirmRemoveMember = useCallback(async () => {
            if (!member) return;

            try {
                await removeMemberMutation.mutateAsync({
                    teamId: team.id,
                    memberId: member.id,
                });

                Toast.show({
                    type: "success",
                    text1: isInvited ? "Đã thu hồi lời mời" : "Đã xóa thành viên",
                    text2: isInvited
                        ? `Đã thu hồi lời mời tham gia của ${member.fullName}.`
                        : `Đã mời ${member.fullName} rời khỏi đội cứu hộ.`,
                });

                setActiveModal(null);
                handleCloseSheet();
                onSuccess?.();
            } catch (error: any) {
                const err = error as ApiError;
                Toast.show({
                    type: "error",
                    text1: "Thao tác thất bại",
                    text2:
                        err.message ||
                        (isInvited
                            ? "Không thể thu hồi lời mời lúc này."
                            : "Không thể xóa thành viên khỏi đội."),
                });
            }
        }, [handleCloseSheet, isInvited, member, onSuccess, removeMemberMutation, team.id]);

        if (!member) return null;

        return (
            <>
                <BottomSheetModal
                    ref={ref}
                    enableDynamicSizing
                    enablePanDownToClose={
                        !transferLeaderMutation.isPending && !removeMemberMutation.isPending
                    }
                    backdropComponent={renderBackdrop}
                    backgroundStyle={{ backgroundColor: theme.colors.surface }}
                    handleIndicatorStyle={{ backgroundColor: theme.colors.border }}
                    onDismiss={handleDismiss}
                >
                    <BottomSheetView style={{ paddingBottom: insets.bottom + 12 }}>
                        {/* Header thanh tiêu đề */}
                        <View className="flex-row items-center justify-between px-4 pb-3 pt-1 border-b border-border">
                            <Text className="text-base font-bold text-text">
                                Thông tin thành viên
                            </Text>
                            <Pressable
                                onPress={handleCloseSheet}
                                hitSlop={8}
                                style={({ pressed }) => ({
                                    opacity: pressed ? 0.6 : 1,
                                })}
                                className="w-8 h-8 rounded-full items-center justify-center"
                            >
                                <Ionicons name="close" size={20} color={theme.colors.textMuted} />
                            </Pressable>
                        </View>

                        {/* Thông tin vắn tắt thành viên: Avatar + Tên + Badge vai trò */}
                        <View className="flex-row items-center px-4 py-3 border-b border-border">
                            <AppImage
                                source={member.avatarUrl}
                                variant="avatar"
                                width={48}
                                height={48}
                                className="mr-3"
                            />
                            <View className="flex-1">
                                <Text
                                    className="text-base font-bold text-text"
                                    numberOfLines={1}
                                >
                                    {member.fullName}
                                </Text>
                                <View className="flex-row items-center gap-2 mt-1">
                                    {isInvited && (
                                        <Badge
                                            label="Chờ phản hồi"
                                            variant="warning"
                                            size="sm"
                                        />
                                    )}
                                    <Badge
                                        label={getRoleLabel(member.roleInTeam)}
                                        variant={
                                            member.roleInTeam === "LEADER" ? "primary" : "neutral"
                                        }
                                        size="sm"
                                    />
                                </View>
                            </View>
                        </View>

                        {/* Menu các tùy chọn thao tác với hiệu ứng TouchableHighlight tức thì */}
                        <View className="py-2">
                            {/* 1. Xem thông tin (Có hiệu ứng chạm/hover rõ rệt, nhưng không phản hồi hành động) */}
                            <TouchableHighlight
                                onPress={() => {
                                    // Không thực hiện phản hồi gì theo yêu cầu
                                }}
                                underlayColor={`${theme.colors.border}70`}
                                className="px-5 py-3.5"
                            >
                                <View>
                                    <Text className="text-md font-medium text-text">
                                        Xem thông tin
                                    </Text>
                                </View>
                            </TouchableHighlight>

                            {/* Các tùy chọn quản lý dành riêng cho Đội trưởng với thành viên khác */}
                            {canManage && (
                                <>
                                    {/* 2. Bổ nhiệm đội trưởng (Chỉ khi đã là thành viên chính thức) */}
                                    {!isInvited && (
                                        <TouchableHighlight
                                            onPress={() => setActiveModal("APPOINT")}
                                            underlayColor={`${theme.colors.border}70`}
                                            className="px-5 py-3.5"
                                        >
                                            <View>
                                                <Text className="text-md font-medium text-text">
                                                    Bổ nhiệm đội trưởng
                                                </Text>
                                            </View>
                                        </TouchableHighlight>
                                    )}

                                    {/* 3. Mời ra khỏi đội hoặc Thu hồi lời mời */}
                                    <TouchableHighlight
                                        onPress={() => setActiveModal("REMOVE")}
                                        underlayColor={`${theme.colors.danger}25`}
                                        className="px-5 py-3.5"
                                    >
                                        <View>
                                            <Text
                                                style={{ color: theme.colors.danger }}
                                                className="text-md font-medium"
                                            >
                                                {isInvited ? "Thu hồi lời mời" : "Mời ra khỏi đội"}
                                            </Text>
                                        </View>
                                    </TouchableHighlight>
                                </>
                            )}
                        </View>
                    </BottomSheetView>
                </BottomSheetModal>

                {/* Modal popup 1: Xác nhận Bổ nhiệm Đội trưởng (Nổi đè lên trên BottomSheet) */}
                <AppModal
                    visible={activeModal === "APPOINT"}
                    title="Bổ nhiệm Đội trưởng?"
                    dismissable={!transferLeaderMutation.isPending}
                    onClose={() => !transferLeaderMutation.isPending && setActiveModal(null)}
                    description={
                        <Text className="text-xs text-text-muted text-center leading-5">
                            Bạn có chắc chắn muốn chuyển giao vai trò Đội trưởng cho{" "}
                            <Text className="font-bold text-primary">
                                {member.fullName}
                            </Text>
                            ? Sau khi chuyển giao, bạn sẽ trở thành thành viên thường và
                            người này sẽ nắm toàn quyền quản lý đội.
                        </Text>
                    }
                >
                    <Button
                        title="Hủy"
                        variant="outline"
                        onPress={() => setActiveModal(null)}
                        disabled={transferLeaderMutation.isPending}
                        className="flex-1"
                    />
                    <Button
                        title="Xác nhận"
                        variant="primary"
                        onPress={handleConfirmAppointLeader}
                        loading={transferLeaderMutation.isPending}
                        disabled={transferLeaderMutation.isPending}
                        className="flex-1"
                    />
                </AppModal>

                {/* Modal popup 2: Xác nhận Mời ra khỏi đội hoặc Thu hồi lời mời */}
                <AppModal
                    visible={activeModal === "REMOVE"}
                    title={isInvited ? "Thu hồi lời mời?" : "Mời ra khỏi đội?"}
                    dismissable={!removeMemberMutation.isPending}
                    onClose={() => !removeMemberMutation.isPending && setActiveModal(null)}
                    description={
                        <Text className="text-xs text-text-muted text-center leading-5">
                            {isInvited ? (
                                <>
                                    Bạn có chắc chắn muốn thu hồi lời mời tham gia của{" "}
                                    <Text className="font-bold text-danger">
                                        {member.fullName}
                                    </Text>{" "}
                                    không?
                                </>
                            ) : (
                                <>
                                    Bạn có chắc chắn muốn mời{" "}
                                    <Text className="font-bold text-danger">
                                        {member.fullName}
                                    </Text>{" "}
                                    rời khỏi đội cứu hộ này không? Thao tác này không thể hoàn tác.
                                </>
                            )}
                        </Text>
                    }
                >
                    <Button
                        title="Hủy"
                        variant="outline"
                        onPress={() => setActiveModal(null)}
                        disabled={removeMemberMutation.isPending}
                        className="flex-1"
                    />
                    <Button
                        title={isInvited ? "Thu hồi" : "Mời ra khỏi đội"}
                        variant="danger"
                        onPress={handleConfirmRemoveMember}
                        loading={removeMemberMutation.isPending}
                        disabled={removeMemberMutation.isPending}
                        className="flex-1"
                    />
                </AppModal>
            </>
        );
    }
);

MemberActionBottomSheet.displayName = "MemberActionBottomSheet";
export default MemberActionBottomSheet;
