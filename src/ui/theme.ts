import { useColorScheme } from 'react-native';

const light = {
  bg: '#F4F5F7',
  card: '#FFFFFF',
  text: '#14161A',
  textMuted: '#5F6672',
  border: '#E1E4E8',
  primary: '#2F6FED',
  primaryText: '#FFFFFF',
  danger: '#D93B3B',
  warning: '#B86E00',
  warningBg: '#FFF4E0',
  success: '#1E8A4C',
  chip: '#EEF1F5',
};

export type Colors = typeof light;

const dark: Colors = {
  bg: '#0E0F12',
  card: '#1A1C21',
  text: '#F2F3F5',
  textMuted: '#A0A6B0',
  border: '#2C2F36',
  primary: '#5B8CFF',
  primaryText: '#FFFFFF',
  danger: '#FF6B6B',
  warning: '#FFB547',
  warningBg: '#3A2A10',
  success: '#45C27A',
  chip: '#262931',
};

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16 };
