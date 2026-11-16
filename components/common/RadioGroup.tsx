import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Pressable,
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";

export interface RadioOption<T = any> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioButtonProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  description?: string;
  size?: number;
  color?: string;
  labelClassName?: string;
  containerClassName?: string;
  style?: StyleProp<ViewStyle>;
}

export const RadioButton = React.memo<RadioButtonProps>(
  ({
    label,
    selected,
    onPress,
    disabled = false,
    description,
    size = 18,
    color,
    labelClassName = "",
    containerClassName = "",
    style,
  }) => {
    const theme = useAppTheme();
    const activeColor = color || theme.colors.primary;

    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        hitSlop={6}
        style={style}
        className={`flex-row items-center ${
          disabled ? "opacity-40" : "active:opacity-75"
        } ${containerClassName}`}
      >
        <Ionicons
          name={selected ? "radio-button-on" : "radio-button-off"}
          size={size}
          color={selected ? activeColor : theme.colors.textMuted}
          style={{ marginRight: 6 }}
        />
        <View>
          <Text
            className={`text-xs ${
              selected ? "font-bold text-text" : "font-medium text-text-muted"
            } ${labelClassName}`}
          >
            {label}
          </Text>
          {description ? (
            <Text className="text-[11px] text-text-muted mt-0.5">
              {description}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  },
);

RadioButton.displayName = "RadioButton";

export interface RadioGroupProps<T = any> {
  label?: string;
  required?: boolean;
  options: RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  direction?: "row" | "column";
  disabled?: boolean;
  error?: string | null;
  containerClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
  labelClassName?: string;
  labelStyle?: StyleProp<TextStyle>;
  itemClassName?: string;
  radioSize?: number;
}

export function RadioGroup<T = any>({
  label,
  required = false,
  options,
  value,
  onChange,
  direction = "row",
  disabled = false,
  error,
  containerClassName = "",
  containerStyle,
  labelClassName = "",
  labelStyle,
  itemClassName = "",
  radioSize = 18,
}: RadioGroupProps<T>) {
  const isRow = direction === "row";

  return (
    <View style={containerStyle} className={containerClassName}>
      {label ? (
        <Text
          style={labelStyle}
          className={`text-xs font-bold text-text mb-2 ${labelClassName}`}
        >
          {label}
          {required ? <Text className="text-danger"> *</Text> : null}
        </Text>
      ) : null}

      <View
        className={
          isRow
            ? "flex-row items-center flex-wrap gap-x-6 gap-y-2"
            : "flex-col gap-y-2.5"
        }
      >
        {options.map((opt) => {
          const isSelected = value === opt.value;
          const isDisabled = disabled || Boolean(opt.disabled);

          return (
            <RadioButton
              key={String(opt.value)}
              label={opt.label}
              description={opt.description}
              selected={isSelected}
              disabled={isDisabled}
              size={radioSize}
              containerClassName={itemClassName}
              onPress={() => {
                if (!isDisabled) {
                  onChange(opt.value);
                }
              }}
            />
          );
        })}
      </View>

      {error ? (
        <View className="flex-row items-center mt-1.5">
          <Ionicons
            name="alert-circle-outline"
            size={14}
            color="#ef4444"
            style={{ marginRight: 4 }}
          />
          <Text className="text-xs text-danger font-medium">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default React.memo(RadioGroup) as typeof RadioGroup;
