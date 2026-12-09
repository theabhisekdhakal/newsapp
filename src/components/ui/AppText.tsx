import { Text, type TextProps, type TextStyle } from 'react-native';
import { fontSize, useTheme } from '@/theme';

type Variant = 'title' | 'heading' | 'subheading' | 'body' | 'caption' | 'label';
type Tone = 'default' | 'muted' | 'faint' | 'primary' | 'inverse';

const VARIANTS: Record<Variant, TextStyle> = {
  title: { fontSize: fontSize.xxl, fontWeight: '700', lineHeight: 36 },
  heading: { fontSize: fontSize.xl, fontWeight: '700', lineHeight: 30 },
  subheading: { fontSize: fontSize.lg, fontWeight: '600', lineHeight: 26 },
  body: { fontSize: fontSize.md, lineHeight: 24 },
  caption: { fontSize: fontSize.xs, lineHeight: 17 },
  label: { fontSize: fontSize.sm, fontWeight: '600', lineHeight: 20 },
};

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
  /** Scale by the reader's text-size preference (article text). */
  scaled?: boolean;
}

export function AppText({ variant = 'body', tone = 'default', scaled = false, style, ...rest }: Props) {
  const { colors, textScale } = useTheme();
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    faint: colors.textFaint,
    primary: colors.primary,
    inverse: colors.primaryText,
  }[tone];
  const base = VARIANTS[variant];
  const scale = scaled ? textScale : 1;
  return (
    <Text
      style={[base, { color, fontSize: (base.fontSize ?? 16) * scale, lineHeight: (base.lineHeight ?? 22) * scale }, style]}
      {...rest}
    />
  );
}
