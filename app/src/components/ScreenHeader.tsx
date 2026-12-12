import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, MIN_TOUCH } from '../theme';

type Props = {
  title: string;
  /** Read by VoiceOver on the back button. */
  backHint: string;
  onBack: () => void;
};

export function ScreenHeader({ title, backHint, onBack }: Props) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Geri"
        accessibilityHint={backHint}
        onPress={onBack}
        style={styles.back}
      >
        <Text allowFontScaling={false} style={styles.backIcon}>
          ‹
        </Text>
      </Pressable>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.6} style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 40, lineHeight: 44 },
  title: { flex: 1, color: colors.white, fontFamily: fonts.extraBold, fontSize: 32 },
});
