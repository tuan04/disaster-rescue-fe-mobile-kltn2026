import { useAppTheme } from "@/constants/theme";
import React from "react";
import {
  Modal,
  Pressable,
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

export interface AppModalProps {
  visible: boolean;
  title?: string;
  titleClassName?: string;
  description?: string | React.ReactNode;
  header?: React.ReactNode;
  body?: React.ReactNode;
  onClose: () => void;
  dismissable?: boolean;
  avoidKeyboard?: boolean;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export default function AppModal({
  visible,
  title,
  titleClassName = "",
  description,
  header,
  body,
  onClose,
  dismissable = true,
  avoidKeyboard = false,
  children,
  style,
}: AppModalProps) {
  const theme = useAppTheme();

  const handleDismiss = () => {
    if (dismissable) {
      onClose();
    }
  };

  const modalContent = (
    <>
      <Pressable className="absolute inset-0" onPress={handleDismiss} />

      <View
        style={[
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
          style,
        ]}
        className="w-full max-w-sm rounded-md p-5 border z-10"
      >
        {header ? (
          header
        ) : title ? (
          <Text
            className={`text-base font-bold text-text text-center mb-2 ${titleClassName}`}
          >
            {title}
          </Text>
        ) : null}

        {description ? (
          typeof description === "string" ? (
            <Text className="text-sm text-text-muted text-center leading-5">
              {description}
            </Text>
          ) : (
            <View>{description}</View>
          )
        ) : null}

        {body ? <View className="mt-3">{body}</View> : null}

        {children ? (
          <View className="flex-row gap-3 mt-5">{children}</View>
        ) : null}
      </View>
    </>
  );

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={handleDismiss}
    >
      {avoidKeyboard ? (
        <KeyboardAvoidingView
          behavior="padding"
          className="flex-1 bg-black/60 items-center justify-center px-6"
        >
          {modalContent}
        </KeyboardAvoidingView>
      ) : (
        <View className="flex-1 bg-black/60 items-center justify-center px-6">
          {modalContent}
        </View>
      )}
    </Modal>
  );
}
