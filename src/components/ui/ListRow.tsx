import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { spacing, useTheme } from '@/theme';
import { AppText } from './AppText';

interface Props {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
}

/** A settings/menu row: icon, title, optional value, chevron. */
export function ListRow({ icon, title, value, onPress, destructive = false }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
      {icon ? <Ionicons name={icon} size={22} color={destructive ? colors.primary : colors.textMuted} /> : null}
      <View style={styles.text}>
        <AppText tone={destructive ? 'primary' : 'default'}>{title}</AppText>
        {value ? (
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {value}
          </AppText>
        ) : null}
      </View>
      {onPress && !destructive ? <Ionicons name="chevron-forward" size={18} color={colors.textFaint} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: 2 },
});
