// Loading skeleton with system-aware muted surface.
import { useEffect, useRef } from "react";
import { Animated, type ViewStyle } from "react-native";

import { theme } from "@/shared/theme";
import { useAppTheme } from "@/shared/useAppTheme";

export type SkeletonProps = { width?: number | `${number}%`; height?: number; radius?: number; style?: ViewStyle };

export function Skeleton({ width = "100%", height = 16, radius = theme.radius.s, style }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.55)).current;
  const { colors } = useAppTheme();
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.55, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[{ width, height, borderRadius: radius, backgroundColor: colors.skeletonBase, opacity }, style]} />;
}
