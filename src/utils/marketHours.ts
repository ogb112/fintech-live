import { MARKET_HOURS, type SessionWindow } from '@/config/markets';
import type { Exchange, MarketSession, MarketStatus } from '@/types/market';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Hora "de pared" en la zona del exchange, independiente de la zona del dispositivo. */
export function getZonedClock(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const hour = Number(get('hour')) % 24;
  return {
    weekday: WEEKDAYS.indexOf(get('weekday')),
    minutes: hour * 60 + Number(get('minute')),
    isoDate: `${get('year')}-${get('month')}-${get('day')}`,
  };
}

const inWindow = (m: number, w?: SessionWindow) => !!w && m >= w.start && m < w.end;

export function getMarketStatus(exchange: Exchange, now: Date = new Date()): MarketStatus {
  const cfg = MARKET_HOURS[exchange];
  const { weekday, minutes, isoDate } = getZonedClock(now, cfg.timeZone);

  let session: MarketSession = 'CLOSED';
  const isTradingDay = weekday >= 1 && weekday <= 5 && !cfg.holidays.includes(isoDate);
  if (isTradingDay) {
    if (inWindow(minutes, cfg.regular)) session = 'OPEN';
    else if (inWindow(minutes, cfg.preMarket)) session = 'PRE_MARKET';
    else if (inWindow(minutes, cfg.afterHours)) session = 'AFTER_HOURS';
  }

  const label = {
    OPEN: cfg.labels.open,
    PRE_MARKET: cfg.labels.pre,
    AFTER_HOURS: cfg.labels.after,
    CLOSED: cfg.labels.closed,
  }[session];

  return { exchange, session, label, isLive: session !== 'CLOSED' };
}
