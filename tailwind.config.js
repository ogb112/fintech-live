/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      // Mantener sincronizado con src/config/theme.ts
      colors: {
        bg: '#0A0D14',
        surface: '#121722',
        surface2: '#1A2130',
        border: '#232B3B',
        text: '#F2F4F8',
        muted: '#8A93A6',
        up: '#22C55E',
        down: '#EF4444',
        accent: '#7C5CFF',
      },
    },
  },
  plugins: [],
};
