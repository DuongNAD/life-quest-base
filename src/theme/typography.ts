import type { TextStyle } from 'react-native';

import { fonts } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

export const textVariants = {
  display: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 40,
    color: colors.ivory,
    letterSpacing: 1,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 28,
    lineHeight: 34,
    color: colors.ivory,
    letterSpacing: 0.6,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ivory,
    letterSpacing: 0.3,
  },
  stat: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    color: colors.ivory,
  },
  label: {
    fontFamily: fonts.label,
    fontSize: 11,
    lineHeight: 16,
    color: colors.gold,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 17,
    lineHeight: 24,
    color: colors.parchment,
  },
  subtitle: {
    fontFamily: fonts.bodyItalic,
    fontSize: 18,
    lineHeight: 24,
    color: colors.parchmentDim,
  },
  caption: {
    fontFamily: fonts.caption,
    fontSize: 15,
    lineHeight: 20,
    color: colors.parchmentDim,
  },
} as const satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textVariants;
