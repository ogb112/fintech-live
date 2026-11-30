/** Paleta compartida entre NativeWind (tailwind.config.js) y estilos animados de Reanimated. */
export const colors = {
  bg: '#0A0D14',
  surface: '#121722',
  surface2: '#1A2130',
  border: '#232B3B',
  text: '#F2F4F8',
  muted: '#8A93A6',
  up: '#22C55E',
  down: '#EF4444',
  upBg: 'rgba(34,197,94,0.28)',
  downBg: 'rgba(239,68,68,0.28)',
  accent: '#7C5CFF',
  warn: '#F59E0B',
  transparent: 'rgba(0,0,0,0)',
};

export const trendColor = (v: number) => (v > 0 ? colors.up : v < 0 ? colors.down : colors.muted);
