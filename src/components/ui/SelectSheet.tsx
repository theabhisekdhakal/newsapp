import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

export interface SelectOption<T> {
  value: T;
  label: string;
  /** Indents the row (e.g. a sub-category under its parent). */
  nested?: boolean;
}

interface Props<T> {
  label: string;
  placeholder: string;
  options: SelectOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  error?: string | null;
}

/** A form field that opens a full-screen list to pick one value from. */
export function SelectSheet<T extends string | number>({ label, placeholder, options, value, onChange, error }: Props<T>) {
  const t = useT();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={styles.wrap}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={[styles.field, { backgroundColor: colors.surface, borderColor: error ? colors.primary : colors.border }]}>
        <AppText tone={selected ? 'default' : 'faint'} style={styles.flex} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </AppText>
        <Ionicons name="chevron-down" size={18} color={colors.textFaint} />
      </Pressable>
      {error ? (
        <AppText variant="caption" tone="primary">
          {error}
        </AppText>
      ) : null}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={styles.header}>
            <AppText variant="subheading">{label}</AppText>
            <Button title={t('cancel')} variant="ghost" onPress={() => setOpen(false)} />
          </View>
          <FlatList
            data={options}
            keyExtractor={(o) => String(o.value)}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
                style={[styles.option, { borderColor: colors.border }, item.nested && styles.nested]}>
                <AppText style={styles.flex}>{item.label}</AppText>
                {item.value === value ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  field: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  sheet: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: spacing.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  nested: { paddingLeft: spacing.xl + spacing.lg },
});
