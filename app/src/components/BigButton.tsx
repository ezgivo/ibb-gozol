import * as Haptics from 'expo-haptics';
import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import type { ViewRef } from '../lib/view-ref';
import { BUTTON_RADIUS, buttonVariants, fonts, MIN_TOUCH, type ButtonVariant } from '../theme';

type Props = {
  /** Visible text. */
  title: string;
  subtitle?: string;
  accessibilityLabel: string;
  accessibilityHint: string;
  variant: ButtonVariant;
  onPress: () => void;
  /** Corner radii, so stacked buttons keep the outer corners concentric with the screen. */
  radii?: { top: number; bottom: number };
  titleSize?: number;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<ViewRef>;
};

export function BigButton({
  title,
  subtitle,
  accessibilityLabel,
  accessibilityHint,
  variant,
  onPress,
  radii = { top: BUTTON_RADIUS, bottom: BUTTON_RADIUS },
  titleSize = 40,
  style,
  ref,
}: Props) {
  const color = buttonVariants[variant];

  const press = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onPress();
  };

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={press}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: color.background,
          borderColor: color.border ?? color.background,
          borderTopLeftRadius: radii.top,
          borderTopRightRadius: radii.top,
          borderBottomLeftRadius: radii.bottom,
          borderBottomRightRadius: radii.bottom,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.4}
        style={[styles.title, { color: color.text, fontSize: titleSize }]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text allowFontScaling maxFontSizeMultiplier={1.6} style={[styles.subtitle, { color: color.text }]}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 16,
  },
  title: { fontFamily: fonts.extraBold, textAlign: 'center' },
  subtitle: { fontFamily: fonts.semiBold, fontSize: 20, textAlign: 'center' },
});
