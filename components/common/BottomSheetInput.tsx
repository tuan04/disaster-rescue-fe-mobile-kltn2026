import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import React, { forwardRef, useState } from "react";
import {
  Pressable,
  type StyleProp,
  Text,
  type TextInputProps,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";

export interface BottomSheetInputProps extends TextInputProps {
  label?: string;
  required?: boolean;
  error?: string | null;
  helperText?: string;
  icon?: keyof typeof Ionicons.glyphMap | React.ReactNode;
  rightElement?: React.ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  showCharCount?: boolean;
  wrapperClassName?: string;
  wrapperStyle?: StyleProp<ViewStyle>;
  containerClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
  labelClassName?: string;
  labelStyle?: StyleProp<TextStyle>;
  inputClassName?: string;
}

const BottomSheetInputComponent = forwardRef<any, BottomSheetInputProps>(
  (props, ref) => {
    const {
      label,
      required = false,
      error,
      helperText,
      icon,
      rightElement,
      clearable = false,
      onClear,
      showCharCount = false,
      wrapperClassName = "",
      wrapperStyle,
      containerClassName = "",
      containerStyle,
      labelClassName = "",
      labelStyle,
      inputClassName = "",
      style,
      value,
      onChangeText,
      onFocus,
      onBlur,
      placeholderTextColor,
      secureTextEntry,
      multiline,
      numberOfLines,
      textAlignVertical,
      maxLength,
      ...restProps
    } = props;

    const theme = useAppTheme();
    const [isFocused, setIsFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const hasError = Boolean(error);
    const isPassword = Boolean(secureTextEntry);
    const isMultiline = Boolean(multiline);
    const currentLength = typeof value === "string" ? value.length : 0;
    const hasValue = typeof value === "string" && value.length > 0;

    const handleClear = () => {
      onChangeText?.("");
      onClear?.();
    };

    return (
      <View style={wrapperStyle} className={wrapperClassName}>
        {label ? (
          <Text
            style={labelStyle}
            className={`mb-1.5 text-xs font-bold ${
              hasError ? "text-danger" : "text-text"
            } ${labelClassName}`}
          >
            {label}
            {required && <Text className="text-danger"> *</Text>}
          </Text>
        ) : null}

        <View
          style={[
            {
              backgroundColor: theme.colors.background,
              borderColor: hasError
                ? theme.colors.danger
                : isFocused
                ? theme.colors.primary
                : theme.colors.border,
            },
            containerStyle,
          ]}
          className={`flex-row rounded-xl border px-3 ${
            isMultiline
              ? "items-start py-2.5 min-h-[88px]"
              : "items-center min-h-[44px]"
          } ${containerClassName}`}
        >
          {icon ? (
            <View className={`mr-2.5 items-center justify-center ${isMultiline ? "mt-1" : ""}`}>
              {typeof icon === "string" ? (
                <Ionicons
                  name={icon as keyof typeof Ionicons.glyphMap}
                  size={18}
                  color={
                    hasError
                      ? theme.colors.danger
                      : isFocused
                      ? theme.colors.primary
                      : theme.colors.textMuted
                  }
                />
              ) : (
                icon
              )}
            </View>
          ) : null}

          <BottomSheetTextInput
            ref={ref}
            value={value}
            onChangeText={onChangeText}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            placeholderTextColor={placeholderTextColor || theme.colors.textMuted}
            secureTextEntry={isPassword ? !showPassword : false}
            multiline={multiline}
            numberOfLines={numberOfLines}
            maxLength={maxLength}
            textAlignVertical={textAlignVertical || (isMultiline ? "top" : "center")}
            style={[
              {
                color: theme.colors.text,
                fontSize: 13,
              },
              style,
            ]}
            className={`flex-1 text-text ${
              isMultiline ? "min-h-[72px] py-1" : "py-2"
            } ${inputClassName}`}
            {...restProps}
          />

          {clearable && hasValue && (
            <Pressable
              onPress={handleClear}
              hitSlop={8}
              className="p-1 items-center justify-center mr-0.5 active:opacity-60"
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={theme.colors.textMuted}
              />
            </Pressable>
          )}

          {isPassword && (
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              hitSlop={8}
              className="p-1 items-center justify-center ml-0.5 active:opacity-60"
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={18}
                color={theme.colors.textMuted}
              />
            </Pressable>
          )}

          {rightElement}
        </View>

        {hasError || showCharCount || helperText ? (
          <View className="flex-row items-center justify-between mt-1 px-0.5">
            {hasError ? (
              <View className="flex-row items-center flex-1 mr-2">
                <Ionicons
                  name="alert-circle-outline"
                  size={14}
                  color={theme.colors.danger}
                  style={{ marginRight: 4 }}
                />
                <Text className="text-xs text-danger font-medium flex-1">
                  {error}
                </Text>
              </View>
            ) : helperText ? (
              <Text className="text-xs text-text-muted flex-1">{helperText}</Text>
            ) : (
              <View className="flex-1" />
            )}

            {showCharCount && maxLength ? (
              <Text className="text-[11px] text-text-muted ml-2">
                {currentLength}/{maxLength}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }
);

BottomSheetInputComponent.displayName = "BottomSheetInput";

export const BottomSheetInput = BottomSheetInputComponent;
export default BottomSheetInput;
