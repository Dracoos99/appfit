import { Text, type TextProps } from 'react-native';

import { text, useTheme, type ThemeColors } from '@/theme';

export type TextVariant = keyof typeof text;
export type TextTone = 'primary' | 'secondary' | 'muted' | 'accent' | 'green' | 'amber' | 'red';

const TONE_COLOR: Record<TextTone, keyof ThemeColors> = {
  primary: 'text',
  secondary: 'textSecondary',
  muted: 'textMuted',
  accent: 'accent',
  green: 'statusGreen',
  amber: 'statusAmber',
  red: 'statusRed',
};

type Props = TextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  /** Tabular figures for every number (docs/estilos/01-reglas.md, rule 12). */
  tabular?: boolean;
};

/** Text in one of the type styles of the design system, colored by its level. */
export function AppText({ variant = 'body', tone = 'primary', tabular, style, ...props }: Props) {
  const { colors } = useTheme();
  return (
    <Text
      {...props}
      style={[
        text[variant],
        { color: colors[TONE_COLOR[tone]] },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
