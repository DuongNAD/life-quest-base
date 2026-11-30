import {
  Cinzel_500Medium,
  Cinzel_600SemiBold,
  Cinzel_700Bold,
} from '@expo-google-fonts/cinzel';
import {
  CormorantGaramond_400Regular,
  CormorantGaramond_500Medium,
  CormorantGaramond_500Medium_Italic,
  CormorantGaramond_600SemiBold,
} from '@expo-google-fonts/cormorant-garamond';

export const fontAssets = {
  Cinzel_500Medium,
  Cinzel_600SemiBold,
  Cinzel_700Bold,
  CormorantGaramond_400Regular,
  CormorantGaramond_500Medium,
  CormorantGaramond_500Medium_Italic,
  CormorantGaramond_600SemiBold,
} as const;

export const fonts = {
  display: 'Cinzel_700Bold',
  title: 'Cinzel_600SemiBold',
  heading: 'Cinzel_600SemiBold',
  label: 'Cinzel_500Medium',
  body: 'CormorantGaramond_500Medium',
  bodyStrong: 'CormorantGaramond_600SemiBold',
  bodyItalic: 'CormorantGaramond_500Medium_Italic',
  caption: 'CormorantGaramond_400Regular',
} as const;
