import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { API_BASE } from '@/config/api';
import { colors, trendColor } from '@/config/theme';
import { ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import { useFeeRate } from '@/store/useToolsStore';
import type { AssetId } from '@/types/market';
import { formatNumber } from '@/utils/format';
import { AssetPicker, Empty, Field, feeTxt, money, ok, parseNum, pctTxt, Result } from './ui';

/** Usa la punta (compra/venta) solo si está cerca del último precio; fuera de horario suele estar muy lejos. */
const near = (side: number | null | undefined, last: number | null | undefined) =>
  side && last && Math.abs(side / last - 1) < 0.02 ? side : last || side || undefined;

const fmtIn = (n: number | undefined) => (n && Number.isFinite(n) ? String(Math.round(n * 100) / 100).replace('.', ',') : '');

/** Precio en vivo del activo (para comprar se usa la mejor punta vendedora si existe). */
function useLivePrice(id: AssetId | null, side: 'buy' | 'last' = 'last') {
  return useMarketStore((s) => {
    if (!id) return undefined;
    const q = s.quotes[id];
    if (!q) return undefined;
    return side === 'buy' ? near(q.ask, q.price) : q.price;
  });
}

// ─────────────────────────────── 1. Calculadora de compra ───────────────────────────────
export function BuyCalculator() {
  const fee = useFeeRate();
  const [id, setId] = useState<AssetId | null>(null);
  const [amount, setAmount] = useState('');
  const price = useLivePrice(id, 'buy');
  const meta = id ? ASSET_BY_ID[id] : null;
  const m = parseNum(amount);

  let result = null;
  if (meta && price && ok(m)) {
    const unit = price * (1 + fee);
    const n = Math.floor(m / unit);
    const gross = n * price;
    const costs = gross * fee;
    result =
      n > 0 ? (
        <Result
          title="Podés comprar"
          big={`${formatNumber(n).replace(/,00$/, '')} ${meta.type === 'CEDEAR' ? 'CEDEARs' : 'acciones'}`}
          rows={[
            ['Precio usado', money(price, meta.currency)],
            ['Subtotal', money(gross, meta.currency)],
            [`Comisiones (${feeTxt(fee)})`, money(costs, meta.currency)],
            ['Total a pagar', money(gross + costs, meta.currency)],
            ['Te sobra', money(m - gross - costs, meta.currency)],
          ]}
          note="Se usa la mejor oferta de venta si está cerca del último precio; si no (por ejemplo con el mercado cerrado), el último precio. El precio final puede variar."
        />
      ) : (
        <Empty text={`No alcanza para 1 unidad: necesitás al menos ${money(unit, meta.currency)}.`} />
      );
  }
  return (
    <View>
      <AssetPicker value={id} onChange={setId} />
      <Field label={`¿Cuánto querés invertir?${meta ? ` (${meta.currency === 'USD' ? 'US$' : '$'})` : ''}`} value={amount} onChange={setAmount} placeholder="500.000" />
      {result ?? <Empty text="Elegí un activo y escribí un monto." />}
    </View>
  );
}

// ─────────────────────────────── 2. Precio de equilibrio ───────────────────────────────
export function BreakEven() {
  const fee = useFeeRate();
  const [id, setId] = useState<AssetId | null>(null);
  const [buy, setBuy] = useState('');
  const [qty, setQty] = useState('');
  const live = useLivePrice(id);
  const meta = id ? ASSET_BY_ID[id] : null;
  const cur = meta?.currency ?? 'ARS';
  useEffect(() => {
    if (live && !buy) setBuy(fmtIn(live));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = parseNum(buy);
  const n = parseNum(qty);
  if (!ok(p))
    return (
      <View>
        <AssetPicker value={id} onChange={setId} label="Activo (opcional)" />
        <Field label="Precio al que compraste" value={buy} onChange={setBuy} placeholder="5.000" />
        <Field label="Cantidad (opcional)" value={qty} onChange={setQty} placeholder="100" />
        <Empty text="Escribí el precio de compra." />
      </View>
    );

  const be = (p * (1 + fee)) / (1 - fee);
  const rows: [string, string][] = [
    ['Precio de compra', money(p, cur)],
    ['Suba necesaria', pctTxt((be / p - 1) * 100)],
    ['Comisiones (ida y vuelta)', feeTxt(fee * 2)],
  ];
  let extra = null;
  if (live && ok(n)) {
    const pnl = n * live * (1 - fee) - n * p * (1 + fee);
    extra = (
      <Result
        title={`Si vendés ahora a ${money(live, cur)}`}
        big={`${pnl >= 0 ? 'Ganás' : 'Perdés'} ${money(Math.abs(pnl), cur)}`}
        color={trendColor(pnl)}
        rows={[['Resultado %', pctTxt((pnl / (n * p * (1 + fee))) * 100)]]}
        note="Ya descontadas las comisiones de compra y venta."
      />
    );
  }
  return (
    <View>
      <AssetPicker value={id} onChange={setId} label="Activo (opcional)" />
      <Field label="Precio al que compraste" value={buy} onChange={setBuy} placeholder="5.000" />
      <Field label="Cantidad (opcional)" value={qty} onChange={setQty} placeholder="100" />
      <Result title="Para no perder plata, vendé a" big={`${money(be, cur)} o más`} rows={rows} />
      {extra}
    </View>
  );
}

// ─────────────────────────────── 3. Promedio de compra ───────────────────────────────
export function AveragePrice() {
  const fee = useFeeRate();
  const [id, setId] = useState<AssetId | null>(null);
  const [rows, setRows] = useState([
    { q: '', p: '' },
    { q: '', p: '' },
  ]);
  const live = useLivePrice(id);
  const cur = id ? ASSET_BY_ID[id]?.currency ?? 'ARS' : 'ARS';
  const set = (i: number, k: 'q' | 'p', v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const valid = rows.map((r) => ({ q: parseNum(r.q), p: parseNum(r.p) })).filter((r) => ok(r.q) && ok(r.p));
  const totQ = valid.reduce((a, r) => a + r.q, 0);
  const totV = valid.reduce((a, r) => a + r.q * r.p, 0);

  return (
    <View>
      <AssetPicker value={id} onChange={setId} label="Activo (opcional, para ver cómo vas)" />
      {rows.map((r, i) => (
        <View key={i} className="flex-row items-end gap-2">
          <View className="flex-1">
            <Field label={`Compra ${i + 1}: cantidad`} value={r.q} onChange={(v) => set(i, 'q', v)} placeholder="50" />
          </View>
          <View className="flex-1">
            <Field label="Precio" value={r.p} onChange={(v) => set(i, 'p', v)} placeholder="4.800" />
          </View>
          {rows.length > 1 && (
            <Pressable onPress={() => setRows((x) => x.filter((_, j) => j !== i))} hitSlop={8} className="mb-3.5" accessibilityLabel="Quitar compra">
              <Ionicons name="close-circle" size={22} color={colors.muted} />
            </Pressable>
          )}
        </View>
      ))}
      <Pressable onPress={() => setRows((x) => [...x, { q: '', p: '' }])} className="mt-3 flex-row items-center self-start rounded-full bg-surface2 px-3 py-1.5">
        <Ionicons name="add" size={16} color={colors.text} />
        <Text className="ml-1 text-[13px] font-semibold text-text">Agregar compra</Text>
      </Pressable>

      {totQ > 0 ? (
        <Result
          title="Tu precio promedio"
          big={money(totV / totQ, cur)}
          rows={[
            ['Con comisiones', money((totV * (1 + fee)) / totQ, cur)],
            ['Cantidad total', formatNumber(totQ).replace(/,00$/, '')],
            ['Total invertido (con comisiones)', money(totV * (1 + fee), cur)],
            ...(live
              ? ([
                  ['Valen hoy', money(totQ * live, cur)],
                  ['Resultado', `${money(totQ * live - totV * (1 + fee), cur)} (${pctTxt(((totQ * live) / (totV * (1 + fee)) - 1) * 100)})`],
                ] as [string, string][])
              : []),
          ]}
        />
      ) : (
        <Empty text="Cargá al menos una compra con cantidad y precio." />
      )}
    </View>
  );
}

// ─────────────────────────────── 4. Conversor CEDEAR ↔ acción ───────────────────────────────
export function CedearConverter() {
  const [id, setId] = useState<AssetId | null>(null);
  const [shares, setShares] = useState('1');
  const [ratioIn, setRatioIn] = useState('');
  const meta = id ? ASSET_BY_ID[id] : null;
  const price = useLivePrice(id);
  const usId = meta?.type === 'CEDEAR' ? meta.underlyingId : null;
  const usPrice = useLivePrice(usId);
  const ccl = useMarketStore((s) => s.fx.CCL?.sell);
  const known = meta?.type === 'CEDEAR' && meta.ratio ? meta.ratio.cedears / meta.ratio.shares : null;
  useEffect(() => {
    setRatioIn(known ? String(known) : '');
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const k = parseNum(ratioIn);
  const n = parseNum(shares);
  let out = null;
  if (meta && price && ok(k) && ok(n)) {
    const cedears = n * k;
    const cost = cedears * price;
    const implied = usPrice ? (price * k) / usPrice : null;
    out = (
      <Result
        title={`${formatNumber(n).replace(/,00$/, '')} acción${n === 1 ? '' : 'es'} de ${meta.ticker} equivale${n === 1 ? '' : 'n'} a`}
        big={`${formatNumber(cedears).replace(/,00$/, '')} CEDEARs`}
        rows={[
          ['Precio del CEDEAR', money(price)],
          ['Costo en pesos', money(cost)],
          ...(ccl ? ([['En dólares (CCL)', money(cost / ccl, 'USD')]] as [string, string][]) : []),
          ...(usPrice ? ([['Acción en Wall Street', money(usPrice * n, 'USD')]] as [string, string][]) : []),
          ...(implied ? ([['Dólar implícito del CEDEAR', money(implied)]] as [string, string][]) : []),
          ...(implied && ccl ? ([['Contra el CCL de mercado', `${pctTxt((implied / ccl - 1) * 100)} ${implied > ccl ? '(más caro)' : '(más barato)'}`]] as [string, string][]) : []),
        ]}
        note="Dólar implícito = precio del CEDEAR × ratio ÷ precio de la acción en EE. UU. Si es mayor que el CCL, el CEDEAR está relativamente caro."
      />
    );
  }
  return (
    <View>
      <AssetPicker value={id} onChange={setId} types={['CEDEAR']} label="CEDEAR" />
      <Field
        label="Ratio: CEDEARs por cada acción"
        value={ratioIn}
        onChange={setRatioIn}
        placeholder="20"
        hint={meta ? (known ? 'Ratio cargado automáticamente.' : 'Este CEDEAR no tiene ratio cargado: buscalo en tu broker o en la web de BYMA.') : undefined}
      />
      <Field label="Cantidad de acciones" value={shares} onChange={setShares} placeholder="1" />
      {out ?? <Empty text="Elegí un CEDEAR para convertir." />}
    </View>
  );
}

// ─────────────────────────────── 5. Dólar MEP con bonos ───────────────────────────────
export function MepCalculator() {
  const fee = useFeeRate();
  const [amount, setAmount] = useState('');
  const [pa, setPa] = useState('');
  const [pd, setPd] = useState('');
  const [state, setState] = useState<'loading' | 'live' | 'manual'>('loading');
  const mepMarket = useMarketStore((s) => s.fx.MEP?.sell);

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/ar-quotes?symbols=AL30,AL30D`)
      .then((r) => r.json())
      .then((j) => {
        if (!alive) return;
        const a = j?.quotes?.AL30;
        const d = j?.quotes?.AL30D;
        const A = near(a?.ask, a?.price);
        const D = near(d?.bid, d?.price);
        if (A) setPa(fmtIn(A));
        if (D) setPd(fmtIn(D));
        setState(a && d ? 'live' : 'manual');
      })
      .catch(() => alive && setState('manual'));
    return () => {
      alive = false;
    };
  }, []);

  const m = parseNum(amount);
  const A = parseNum(pa);
  const D = parseNum(pd);
  let out = null;
  if (ok(m) && ok(A) && ok(D)) {
    const vn = Math.floor(m / ((A / 100) * (1 + fee))); // valor nominal que se compra
    const spent = vn * (A / 100) * (1 + fee);
    const usd = vn * (D / 100) * (1 - fee);
    out =
      vn > 0 ? (
        <Result
          title="Recibís aproximadamente"
          big={money(usd, 'USD')}
          rows={[
            ['1. Comprás AL30 (en pesos)', `${formatNumber(vn).replace(/,00$/, '')} nominales`],
            ['   Pagás', money(spent)],
            ['2. Vendés AL30D (en dólares)', money(usd, 'USD')],
            ['Tu dólar MEP', money(spent / usd)],
            ...(mepMarket ? ([['MEP de referencia', money(mepMarket)]] as [string, string][]) : []),
            ['Te sobran', money(m - spent)],
          ]}
          note="Los bonos cotizan cada 100 nominales. Puede haber plazos mínimos entre la compra y la venta según las normas de la CNV: tu broker te los indica."
        />
      ) : (
        <Empty text="El monto no alcanza para comprar bonos." />
      );
  }
  return (
    <View>
      <Field label="¿Cuántos pesos querés pasar a dólares?" value={amount} onChange={setAmount} placeholder="1.000.000" />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Field label="AL30 (pesos, c/100)" value={pa} onChange={setPa} placeholder="—" />
        </View>
        <View className="flex-1">
          <Field label="AL30D (US$, c/100)" value={pd} onChange={setPd} placeholder="—" />
        </View>
      </View>
      <Text className="mt-1 text-[11px] text-muted">
        {state === 'loading' ? 'Buscando precios en vivo…' : state === 'live' ? 'Precios en vivo de IOL (podés editarlos).' : 'No hay precios en vivo ahora: escribilos a mano.'}
      </Text>
      {out ?? <Empty text="Escribí un monto en pesos." />}
    </View>
  );
}

// ─────────────────────────────── 6. Rendimiento real ───────────────────────────────
type Macro = { inflacion: { pct: number; desde: string; hasta: string | null; meses: number } | null; mepDesde: { valor: number; fecha: string } | null; mepHoy: number | null };

/** "15/03/2025" o "2025-03-15" → "2025-03-15". */
function toIso(s: string) {
  const a = s.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (a) return `${a[3]}-${a[2].padStart(2, '0')}-${a[1].padStart(2, '0')}`;
  const b = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return b ? s.trim() : null;
}
const monthTxt = (ym: string) => {
  const [y, m] = ym.split('-');
  return `${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][Number(m) - 1]} ${y}`;
};

export function RealReturn() {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [date, setDate] = useState('');
  const [macro, setMacro] = useState<Macro | null>(null);
  const [err, setErr] = useState(false);
  const iso = toIso(date);

  useEffect(() => {
    setMacro(null);
    setErr(false);
    if (!iso || iso > new Date().toISOString().slice(0, 10)) return;
    let alive = true;
    fetch(`${API_BASE}/api/macro?from=${iso}`)
      .then((r) => r.json())
      .then((j) => alive && (j.ok ? setMacro(j) : setErr(true)))
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [iso]);

  const a = parseNum(start);
  const b = parseNum(end);
  let out = null;
  if (ok(a) && ok(b) && macro?.inflacion) {
    const nominal = (b / a - 1) * 100;
    const inf = macro.inflacion.pct;
    const real = ((1 + nominal / 100) / (1 + inf / 100) - 1) * 100;
    const usdA = macro.mepDesde ? a / macro.mepDesde.valor : null;
    const usdB = macro.mepHoy ? b / macro.mepHoy : null;
    const usd = usdA && usdB ? (usdB / usdA - 1) * 100 : null;
    out = (
      <Result
        title={real >= 0 ? 'Le ganaste a la inflación' : 'Perdiste contra la inflación'}
        big={`${pctTxt(real)} real`}
        color={trendColor(real)}
        rows={[
          ['Ganancia en pesos', pctTxt(nominal)],
          [`Inflación (${macro.inflacion.hasta ? `${monthTxt(macro.inflacion.desde)} a ${monthTxt(macro.inflacion.hasta)}` : 'sin datos aún'})`, pctTxt(inf)],
          ...(usd != null && usdA && usdB
            ? ([
                ['En dólares MEP', pctTxt(usd)],
                ['   Invertiste', `${money(usdA, 'USD')} (MEP ${money(macro.mepDesde!.valor)})`],
                ['   Hoy tenés', `${money(usdB, 'USD')} (MEP ${money(macro.mepHoy!)})`],
              ] as [string, string][])
            : []),
        ]}
        note="Inflación mensual del INDEC (vía ArgentinaDatos), contando el mes de inicio completo y hasta el último dato publicado. Sirve como referencia, no es exacto al día."
      />
    );
  }
  return (
    <View>
      <Field label="¿Cuánto invertiste? ($)" value={start} onChange={setStart} placeholder="1.000.000" />
      <Field label="¿Cuánto vale hoy? ($)" value={end} onChange={setEnd} placeholder="1.450.000" />
      <Field label="¿Cuándo invertiste? (DD/MM/AAAA)" value={date} onChange={setDate} placeholder="15/03/2025" text />
      {err ? <Empty text="No pudimos traer la inflación ahora. Probá de nuevo en un rato." /> : out ?? <Empty text={iso && !macro ? 'Buscando inflación y dólar…' : 'Completá los tres datos.'} />}
    </View>
  );
}
