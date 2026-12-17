import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
    ActivityIndicator,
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
    isLoading?: boolean;
    showCharCount?: boolean;
    wrapperClassName?: string;
    wrapperStyle?: StyleProp<ViewStyle>;
    containerClassName?: string;
    containerStyle?: StyleProp<ViewStyle>;
    labelClassName?: string;
    labelStyle?: StyleProp<TextStyle>;
    inputClassName?: string;
}

const BottomSheetInput = forwardRef<any, BottomSheetInputProps>(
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
            isLoading = false,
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
        const internalInputRef = useRef<any>(null);
        const isFocusedRef = useRef(false);
        const isReadOnly = restProps.editable === false;
        const initialDefaultValueRef = useRef<string>(
            typeof value === "string"
                ? value
                : typeof restProps.defaultValue === "string"
                    ? restProps.defaultValue
                    : "",
        );
        const lastNativeTextRef = useRef<string>(initialDefaultValueRef.current);

        useImperativeHandle(ref, () => internalInputRef.current, []);

        // Chỉ đồng bộ từ prop `value` xuống native khi ô nhập KHÔNG đang focus
        // để tuyệt đối không ghi đè ký tự khi người dùng đang gõ hoặc xóa nhanh.
        useEffect(() => {
            if (isReadOnly || isFocusedRef.current) return;
            if (typeof value === "string" && value !== lastNativeTextRef.current) {
                lastNativeTextRef.current = value;
                if (value === "") {
                    internalInputRef.current?.clear?.();
                } else {
                    internalInputRef.current?.setNativeProps?.({ text: value });
                }
            }
        }, [value, isReadOnly]);

        const hasError = Boolean(error);
        const isPassword = Boolean(secureTextEntry);
        const isMultiline = Boolean(multiline);
        const currentLength = typeof value === "string" ? value.length : 0;
        const hasValue = typeof value === "string" && value.length > 0;

        const handleChangeText = (text: string) => {
            lastNativeTextRef.current = text;
            onChangeText?.(text);
        };

        const handleClear = () => {
            lastNativeTextRef.current = "";
            internalInputRef.current?.clear?.();
            internalInputRef.current?.setNativeProps?.({ text: "" });
            onChangeText?.("");
            onClear?.();
        };

        return (
            <View style={wrapperStyle} className={wrapperClassName}>
                {label ? (
                    <Text
                        style={labelStyle}
                        className={`mb-1.5 text-xs font-bold ${hasError ? "text-danger" : "text-text"
                            } ${labelClassName}`}
                    >
                        {label}
                        {required && <Text className="text-danger"> *</Text>}
                    </Text>
                ) : null}

                <View
                    style={[
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: hasError
                                ? theme.colors.danger
                                : isFocused
                                    ? theme.colors.primary
                                    : theme.colors.border,
                        },
                        containerStyle,
                    ]}
                    className={`relative flex-row rounded-xl border bg-surface px-3 py-0.5 ${isMultiline
                            ? "items-start py-2.5 min-h-[88px]"
                            : "items-center min-h-[44px]"
                        } ${containerClassName}`}
                >
                    {icon ? (
                        <View
                            className={`items-center justify-center ${isMultiline ? "mt-2" : ""
                                }`}
                        >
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
                        ref={internalInputRef}
                        {...(isReadOnly
                            ? { value }
                            : { defaultValue: initialDefaultValueRef.current })}
                        onChangeText={handleChangeText}
                        onFocus={(e) => {
                            isFocusedRef.current = true;
                            setIsFocused(true);
                            onFocus?.(e);
                        }}
                        onBlur={(e) => {
                            isFocusedRef.current = false;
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
                                fontSize: 14,
                            },
                            style,
                        ]}
                        className={`flex-1 text-sm text-text ${icon ? "px-2" : "px-1"} ${isMultiline ? "min-h-[72px] py-1" : "py-2"
                            } ${inputClassName}`}
                        {...restProps}
                    />

                    {isLoading ? (
                        <ActivityIndicator size="small" color={theme.colors.primary} />
                    ) : clearable && hasValue ? (
                        <Pressable
                            onPress={handleClear}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            className="active:opacity-70"
                        >
                            <Ionicons
                                name="close-circle"
                                size={18}
                                color={theme.colors.textMuted}
                            />
                        </Pressable>
                    ) : null}

                    {isPassword && !rightElement && (
                        <Pressable
                            onPress={() => setShowPassword((prev) => !prev)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            className="ml-2 active:opacity-70"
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

export default BottomSheetInput;
