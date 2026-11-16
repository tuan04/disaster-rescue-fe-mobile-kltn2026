import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Dimensions,
  type GestureResponderEvent,
  Modal,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface DropdownItem<T = any> {
  value: T;
  label: string;
  subtitle?: string;
  disabled?: boolean;
}

export type DropdownPlacement = "auto" | "top" | "bottom";
export type DropdownAlign = "left" | "right" | "center";

export interface DropdownAnchor {
  pageX: number;
  pageY: number;
  width?: number;
  height?: number;
}

export interface DropdownRef {
  open: () => void;
  close: () => void;
  toggle: () => void;
}

export interface DropdownProps<T = any> {
  /** Danh sách các item để hiển thị trong dropdown */
  items: DropdownItem<T>[];
  /** Giá trị đang được chọn */
  value?: T;
  /** Callback khi chọn 1 item */
  onSelect?: (item: DropdownItem<T>) => void;

  /** Phần tử trigger (nút bấm để mở dropdown). Có thể là ReactNode hoặc render function nhận state */
  trigger?:
    | React.ReactNode
    | ((props: { isOpen: boolean; open: () => void; close: () => void }) => React.ReactNode);
  children?: React.ReactNode;
  disabled?: boolean;

  /** Chế độ điều khiển bên ngoài (Controlled mode) */
  visible?: boolean;
  onClose?: () => void;
  anchor?: DropdownAnchor | null;
  anchorRef?: React.RefObject<any>;

  /** Tùy chọn vị trí & layout */
  placement?: DropdownPlacement;
  align?: DropdownAlign;
  offset?: number;
  width?: number;
  maxHeight?: number;
  screenMargin?: number;

  /** Kiểu dáng & Tùy biến */
  showCheckmark?: boolean;
  animationType?: "none" | "fade";
  renderItem?: (params: {
    item: DropdownItem<T>;
    isSelected: boolean;
    onSelect: () => void;
  }) => React.ReactNode;
  renderEmpty?: () => React.ReactNode;

  /** Style tùy chỉnh */
  triggerStyle?: StyleProp<ViewStyle>;
  triggerClassName?: string;
  menuStyle?: StyleProp<ViewStyle>;
  menuClassName?: string;
  itemClassName?: string;
}

function DropdownComponent<T = any>(
  props: DropdownProps<T>,
  ref: React.ForwardedRef<DropdownRef>
) {
  const {
    items = [],
    value,
    onSelect,
    trigger,
    children,
    disabled = false,
    visible: controlledVisible,
    onClose: controlledOnClose,
    anchor: controlledAnchor,
    anchorRef,
    placement = "auto",
    align = "left",
    offset = 4,
    width: menuWidth = 150,
    maxHeight = 260,
    screenMargin = 12,
    showCheckmark = true,
    animationType = "none",
    renderItem,
    renderEmpty,
    triggerStyle,
    triggerClassName,
    menuStyle,
    menuClassName,
    itemClassName,
  } = props;

  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const triggerRef = useRef<View>(null);

  const [internalOpen, setInternalOpen] = useState(false);
  const [internalAnchor, setInternalAnchor] = useState<DropdownAnchor | null>(null);

  const isControlled = controlledVisible !== undefined;
  const isOpen = isControlled ? controlledVisible : internalOpen;

  const measureAndOpen = useCallback(() => {
    if (disabled) return;
    const target = anchorRef?.current || triggerRef.current;
    if (target && typeof target.measureInWindow === "function") {
      target.measureInWindow(
        (x: number, y: number, width: number, height: number) => {
          if (typeof y === "number" && !isNaN(y) && y > 0) {
            setInternalAnchor({ pageX: x, pageY: y, width, height });
          }
          setInternalOpen(true);
        }
      );
    } else {
      setInternalOpen(true);
    }
  }, [anchorRef, disabled]);

  const handleClose = useCallback(() => {
    if (isControlled) {
      controlledOnClose?.();
    } else {
      setInternalOpen(false);
    }
  }, [controlledOnClose, isControlled]);

  useImperativeHandle(
    ref,
    () => ({
      open: measureAndOpen,
      close: handleClose,
      toggle: () => {
        if (isOpen) {
          handleClose();
        } else {
          measureAndOpen();
        }
      },
    }),
    [handleClose, isOpen, measureAndOpen]
  );

  const handleTriggerPress = useCallback(
    (event: GestureResponderEvent) => {
      if (disabled) return;
      if (isOpen) {
        handleClose();
        return;
      }

      const target = event.currentTarget as any;
      if (target && typeof target.measureInWindow === "function") {
        target.measureInWindow(
          (x: number, y: number, width: number, height: number) => {
            if (typeof y === "number" && !isNaN(y) && y > 0) {
              setInternalAnchor({
                pageX: x,
                pageY: y,
                width: width || 0,
                height: height || 0,
              });
            } else {
              const { pageX, pageY } = event.nativeEvent;
              setInternalAnchor({
                pageX: Math.max(10, pageX - menuWidth / 2),
                pageY,
                width: 0,
                height: 0,
              });
            }
            setInternalOpen(true);
          }
        );
      } else {
        const { pageX, pageY } = event.nativeEvent;
        setInternalAnchor({
          pageX: Math.max(10, pageX - menuWidth / 2),
          pageY,
          width: 0,
          height: 0,
        });
        setInternalOpen(true);
      }
    },
    [disabled, handleClose, isOpen, menuWidth]
  );

  const activeAnchor = isControlled ? controlledAnchor : internalAnchor;

  const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

  // Tính toán vị trí render menu linh hoạt
  const menuPosition = useMemo(() => {
    if (!isOpen || !activeAnchor) return null;

    const {
      pageX,
      pageY,
      width: anchorWidth = 0,
      height: anchorHeight = 0,
    } = activeAnchor;

    // Chiều cao dự tính của menu
    const itemHeight = 38;
    const paddingY = 8;
    const estimatedHeight = Math.min(items.length * itemHeight + paddingY, maxHeight);

    const spaceBelow = screenHeight - (pageY + anchorHeight) - insets.bottom - offset;
    const spaceAbove = pageY - insets.top - offset;

    let opensUp = false;
    if (placement === "top") {
      opensUp = true;
    } else if (placement === "bottom") {
      opensUp = false;
    } else {
      // "auto": Kiểm tra không gian dưới và trên
      const fitsBelow = spaceBelow >= estimatedHeight;
      const fitsAbove = spaceAbove >= estimatedHeight;

      if (fitsBelow) {
        opensUp = false;
      } else if (fitsAbove) {
        opensUp = true;
      } else {
        opensUp = spaceAbove > spaceBelow;
      }
    }

    // Tọa độ top
    let top = opensUp
      ? pageY - estimatedHeight - offset
      : pageY + anchorHeight + offset;

    top = Math.max(
      insets.top + screenMargin,
      Math.min(top, screenHeight - insets.bottom - estimatedHeight - screenMargin)
    );

    // Tọa độ left theo alignment
    let left = pageX;
    if (align === "right") {
      left = pageX + anchorWidth - menuWidth;
    } else if (align === "center") {
      left = pageX + (anchorWidth - menuWidth) / 2;
    }

    // Đảm bảo không tràn màn hình
    if (left + menuWidth > screenWidth - screenMargin) {
      left = screenWidth - menuWidth - screenMargin;
    }
    if (left < screenMargin) {
      left = screenMargin;
    }

    return { top, left, opensUp };
  }, [
    activeAnchor,
    align,
    insets.bottom,
    insets.top,
    isOpen,
    items.length,
    maxHeight,
    menuWidth,
    offset,
    placement,
    screenHeight,
    screenMargin,
    screenWidth,
  ]);

  const renderTriggerNode = () => {
    const triggerContent =
      typeof trigger === "function"
        ? trigger({ isOpen, open: measureAndOpen, close: handleClose })
        : trigger || children;

    if (!triggerContent) return null;

    return (
      <Pressable
        ref={triggerRef}
        onPress={handleTriggerPress}
        disabled={disabled}
        hitSlop={4}
        style={triggerStyle}
        className={triggerClassName}
      >
        {triggerContent}
      </Pressable>
    );
  };

  return (
    <>
      {renderTriggerNode()}

      <Modal
        visible={isOpen && !!menuPosition}
        transparent={true}
        animationType={animationType}
        onRequestClose={handleClose}
        statusBarTranslucent={true}
      >
        <Pressable style={styles.backdrop} onPress={handleClose}>
          {menuPosition && (
            <Pressable
              style={[
                styles.menuContainer,
                {
                  top: menuPosition.top,
                  left: menuPosition.left,
                  width: menuWidth,
                  maxHeight,
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  shadowOffset: {
                    width: 0,
                    height: menuPosition.opensUp ? -3 : 4,
                  },
                },
                menuStyle,
              ]}
              className={menuClassName}
              onPress={(e) => e.stopPropagation()}
            >
              <ScrollView
                bounces={false}
                showsVerticalScrollIndicator={items.length * 38 > maxHeight}
                style={{ maxHeight }}
                contentContainerStyle={{ paddingVertical: 4 }}
              >
                {items.length === 0 ? (
                  renderEmpty ? (
                    renderEmpty()
                  ) : (
                    <View className="px-3 py-3 items-center justify-center">
                      <Text className="text-xs text-text-muted">Không có mục nào</Text>
                    </View>
                  )
                ) : (
                  items.map((item) => {
                    const isSelected = item.value === value;
                    const itemKey = String(item.value);

                    if (renderItem) {
                      return (
                        <React.Fragment key={itemKey}>
                          {renderItem({
                            item,
                            isSelected,
                            onSelect: () => {
                              if (item.disabled) return;
                              onSelect?.(item);
                              handleClose();
                            },
                          })}
                        </React.Fragment>
                      );
                    }

                    return (
                      <Pressable
                        key={itemKey}
                        disabled={item.disabled}
                        onPress={() => {
                          if (item.disabled) return;
                          onSelect?.(item);
                          handleClose();
                        }}
                        style={{
                          backgroundColor: isSelected
                            ? `${theme.colors.primary}12`
                            : "transparent",
                          opacity: item.disabled ? 0.45 : 1,
                        }}
                        className={`flex-row items-center justify-between px-3 py-2.5 active:opacity-70 ${
                          itemClassName || ""
                        }`}
                      >
                        <View className="flex-1 mr-1">
                          <Text
                            className={`text-xs ${
                              isSelected
                                ? "font-bold text-primary"
                                : "font-medium text-text"
                            }`}
                            numberOfLines={1}
                          >
                            {item.label}
                          </Text>
                          {item.subtitle && (
                            <Text
                              className="text-[10px] text-text-muted mt-0.5"
                              numberOfLines={1}
                            >
                              {item.subtitle}
                            </Text>
                          )}
                        </View>

                        {showCheckmark && isSelected && (
                          <Ionicons
                            name="checkmark"
                            size={15}
                            color={theme.colors.primary}
                          />
                        )}
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </Pressable>
          )}
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  menuContainer: {
    position: "absolute",
    borderWidth: 1,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
    overflow: "hidden",
  },
});

export const Dropdown = forwardRef(DropdownComponent) as <T = any>(
  props: DropdownProps<T> & { ref?: React.ForwardedRef<DropdownRef> }
) => React.ReactElement;

export default Dropdown;
