import type { NewsItem } from '@/types/market';

export const NEW_BADGE_WINDOW_MS = 15 * 60 * 1000;

/** Etiqueta "NUEVO" si la noticia tiene menos de 15 minutos. */
export const isNewsNew = (item: NewsItem, now = Date.now()) => now - item.publishedAt < NEW_BADGE_WINDOW_MS;
