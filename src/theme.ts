export const font = {
  display: 'SofiaSansExtraCondensed_800ExtraBold',
  body: 'SofiaSans_400Regular',
  semi: 'SofiaSans_600SemiBold',
  bold: 'SofiaSans_700Bold',
} as const;

export const color = {
  night: '#1B1722',
  nightSoft: '#2A2434',
  line: '#4A4158',
  paper: '#FFFFFF',
  muted: '#CFC8DA',
  curtain: '#A32236',
  curtainDark: '#7A1526',
  curtainDeep: '#5A0E1B',
  gold: '#F6C445',
} as const;

/** Her hikâyenin aynı beş adımı. Isınmada öğretilir, hikâyede üstte görünür. */
export const STEPS = ['Rol', 'Olay', 'Karar', 'Gerçek', 'Ders'] as const;
