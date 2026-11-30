# Fintech Live — Base de la app (Expo + TypeScript)

Seguimiento en tiempo real de acciones de EE. UU., acciones de BYMA y CEDEARs.
Este paquete incluye la **pantalla de Detalle del Activo completa**, funcionando con un **simulador de WebSocket**.

## 0. Publicar en la web (Vercel)

El proyecto ya trae `package.json`, `app.json` y `vercel.json`. Al importar el repositorio en Vercel:
- Vercel instala dependencias, ajusta versiones con `npx expo install --fix` y compila con `npx expo export -p web`.
- La salida (`dist/`) se sirve como sitio estático; todas las rutas apuntan a `index.html`.
- Para probar en tu computadora: `npm install && npm run web`.

## 1. Puesta en marcha (desde cero)

```bash
npx create-expo-app@latest fintech-live --template blank-typescript
cd fintech-live
# copiar encima los archivos de este zip (app/, src/, backend/, configs)

npx expo install expo-router react-native-reanimated react-native-gesture-handler \
  react-native-safe-area-context react-native-screens expo-status-bar \
  react-native-svg @expo/vector-icons expo-haptics \
  @react-native-async-storage/async-storage
npm i react-native-draggable-flatlist
npm i nativewind tailwindcss@^3 zustand react-native-wagmi-charts d3-shape
cp .env.example .env
npx expo start
```

En `package.json` poné `"main": "expo-router/entry"`.

> `npx expo install` resuelve versiones compatibles con tu SDK de Expo. Si `react-native-wagmi-charts`
> pide una versión de Reanimated distinta a la de tu SDK, la alternativa es `victory-native` (Skia):
> solo hay que reemplazar `src/components/chart/LiveChart.tsx`, el resto no cambia.

## 2. Arquitectura de carpetas

```
fintech-live/
├── app/                              # Rutas (expo-router)
│   ├── _layout.tsx                   # Providers + arranque del motor de tiempo real (Stack)
│   ├── (tabs)/                       # Barra inferior
│   │   ├── _layout.tsx               # Mercados · Noticias · Mi lista
│   │   ├── index.tsx                 # → ExplorerScreen
│   │   ├── news.tsx                  # → NewsScreen
│   │   └── watchlist.tsx             # → WatchlistScreen
│   └── asset/[id].tsx                # → AssetDetailScreen
│
├── src/
│   ├── types/market.ts               # Modelo de dominio (Asset, Cedear, PriceTick, NewsItem…)
│   ├── config/
│   │   ├── markets.ts                # Horarios NYSE/NASDAQ/BYMA + parámetros de tiempo real
│   │   └── theme.ts                  # Paleta (compartida con Reanimated)
│   │
│   ├── services/                     # Capa de datos (sin React)
│   │   ├── realtime/
│   │   │   ├── RealtimeClient.ts     # Interfaz común de transporte
│   │   │   ├── MockRealtimeClient.ts # Simulador (tick cada 1,5 s, GBM, CEDEAR derivado)
│   │   │   ├── FinnhubWsClient.ts    # Adaptador WS real con backoff y re-suscripción
│   │   │   └── RealtimeManager.ts    # Refcount de suscripciones, batching, AppState
│   │   ├── market/historyService.ts  # Velas históricas + seed intradiario
│   │   ├── market/logoService.ts     # Logos oficiales vía backend (cache compartida)
│   │   ├── ai/insightService.ts      # Llama al backend de resúmenes IA (o mock)
│   │   ├── news/newsService.ts       # Refresh del feed + "Resumen rápido" bajo demanda
│   │   ├── watchlist/watchlistSync.ts# Sync local-first con el servidor (última escritura gana)
│   │   └── auth/session.ts           # Token de sesión (placeholder hasta integrar login)
│   │
│   ├── store/
│   │   ├── useMarketStore.ts         # Zustand normalizado por AssetId
│   │   ├── useWatchlistStore.ts      # Favoritos persistidos (AsyncStorage) + estado de sync
│   │   └── useNewsStore.ts           # Feed de noticias + cache de resúmenes
│   ├── hooks/                        # useLiveAsset, useMarketStatus, useAssetInsight
│   ├── components/
│   │   ├── ui/                       # FlashPrice, LiveBadge, FxTickerBar, ConnectionBanner, AssetLogo, FavoriteButton
│   │   ├── explorer/                 # SearchBar, CategoryTabs, MarketStatusStrip, AssetRow
│   │   ├── watchlist/                # WatchlistSummary, EditableRow (drag), EmptyWatchlist
│   │   ├── news/                     # NewsCard, TickerChip
│   │   ├── chart/LiveChart.tsx       # Línea/velas, 1D en vivo, selector 1D…5A, scrub con hora exacta
│   │   └── asset/                    # AssetHeader, AIInsightCard, StatsGrid
│   ├── screens/                      # ExplorerScreen, NewsScreen, WatchlistScreen, AssetDetailScreen
│   ├── utils/                        # marketHours, cedear, format, news, search, watchlistSort, random
│   └── mocks/assets.ts               # Activos y cotizaciones de ejemplo
│
└── backend/
    ├── prompts/asset-insight.system.md   # System Prompt de "¿Qué está pasando…?"
    ├── prompts/news-quicktake.system.md  # System Prompt del "Resumen rápido"
    └── src/insightGuard.ts               # Validación anti-recomendación de la salida del LLM
```

### Flujo de datos en tiempo real

```
Proveedor (WS / SSE / poll)  ─┐
Simulador (mock)             ─┴─► RealtimeClient ─► RealtimeManager ─(lote c/100 ms)─► useMarketStore
                                                                                         │ selector por AssetId
                                       FlashPrice · LiveChart · StatsGrid ◄─ useLiveAsset ┘
```

- **Batching**: un feed real puede mandar decenas de ticks por segundo; se aplican en lotes para no saturar el hilo JS.
- **Selectores por activo**: un tick de GGAL no re-renderiza la pantalla de AAPL.
- **Animaciones en el hilo de UI** (Reanimated): el destello no compite con el procesamiento de ticks.
- **CEDEAR**: precio, CCL implícito, prima/descuento y variación explicada se recalculan en cada tick del subyacente o del CCL (`utils/cedear.ts`).
- **Producción**: el celular se conecta a un **relay propio**, nunca directo al proveedor (API keys, licencias de datos, unificación EE. UU. + BYMA + dólares).

## 3. Variables de entorno

### Datos reales gratuitos (modo "live")
Cargá en Vercel → Settings → Environment Variables:

| Variable | Valor |
|---|---|
| `EXPO_PUBLIC_FINNHUB_KEY` | Tu clave gratuita de finnhub.io |

Con esa variable la app pasa sola a modo real (hay que volver a desplegar para que se aplique):
- **Acciones de EE. UU.:** WebSocket de Finnhub (tiempo real) + `/api/quotes` para apertura, máximo, mínimo y cierre anterior.
- **MEP, CCL y riesgo país:** `/api/fx` (DolarApi.com + ArgentinaDatos), cada 60 s.
- **CEDEARs:** calculados = acción real × CCL real ÷ ratio.
- **Acciones de BYMA, noticias y resúmenes IA:** siguen simulados y la app lo indica.
- Sin historial de velas (en Finnhub es pago): 1D muestra la línea desde que se abrió la app.

### Otras variables

| Variable | Valores | Uso |
|---|---|---|
| `EXPO_PUBLIC_DATA_SOURCE` | `mock` / `ws` | Simulador o WebSocket real |
| `EXPO_PUBLIC_REALTIME_WS_URL` | `wss://…` | URL del relay |
| `EXPO_PUBLIC_API_URL` | `https://…` | Backend de resúmenes IA (vacío = mock) |

## 4. Pendientes antes de producción

- Verificar horarios de BYMA y cargar feriados (`src/config/markets.ts`).
- Tabla de ratios de CEDEAR desde backend (cambian con splits).
- Todos los precios y titulares de `src/mocks` son ficticios.
- Integrar login en `src/services/auth/session.ts` para activar la sincronización de la Watchlist.

## 5. Contrato del backend

| Endpoint | Uso |
|---|---|
| `GET /insights/:id` | "¿Qué está pasando con esta acción?" |
| `GET /news?limit=50` | Feed (las nuevas llegan por el stream como evento `news`) |
| `GET /news/:id/quick-take` | "Resumen rápido" → `{ text }` |
| `GET /logos/:assetId` | `{ url }` del logo oficial (el backend lo pide al proveedor y lo cachea) · 404 = sin logo |
| `GET /me/watchlist` | `{ ids, updatedAt }` · 404 si nunca se guardó |
| `PUT /me/watchlist` | `{ ids, updatedAt, baseUpdatedAt }` → 200 o 409 con la versión más nueva |
