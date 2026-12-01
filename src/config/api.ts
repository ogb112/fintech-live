/** Base de las funciones /api: relativa en la web; absoluta en el celular. (Sin otras dependencias.) */
export const API_BASE =
  typeof window !== 'undefined' && window.location?.origin?.startsWith('http') ? '' : process.env.EXPO_PUBLIC_SITE_URL ?? 'https://fintech-live.vercel.app';
