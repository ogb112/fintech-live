import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StockenAvatar } from '@/components/stocken/StockenAvatar';
import { colors } from '@/config/theme';
import { useStockenStore, type Msg, type Source } from '@/store/useStockenStore';

const SUGGESTIONS = ['¿Por qué cayó Amazon esta semana?', '¿Qué pasó hoy con GGAL?', '¿Por qué se movió NVIDIA?', '¿Cómo viene el mercado argentino hoy?'];

/** Stocken: preguntas en lenguaje natural, respondidas con precios y noticias reales del momento. */
export function StockenScreen() {
  const { messages, pending, ask, clear } = useStockenStore();
  const [text, setText] = useState('');
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
  }, [messages.length, pending]);

  const send = (q = text) => {
    if (!q.trim() || pending) return;
    setText('');
    ask(q);
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <View className="flex-row items-center border-b border-border px-4 pb-3 pt-2">
        <StockenAvatar size={34} />
        <View className="ml-2.5 flex-1">
          <Text className="text-xl font-bold text-text">Stocken</Text>
          <Text className="text-[12px] text-muted">IA con precios y noticias reales de hoy</Text>
        </View>
        {messages.length > 0 && (
          <Pressable onPress={clear} hitSlop={10} accessibilityRole="button" accessibilityLabel="Nueva conversación">
            <Ionicons name="create-outline" size={22} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 24, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          {messages.length === 0 ? (
            <View className="flex-1 justify-center">
              <View className="items-center">
                <StockenAvatar size={56} />
                <Text className="mt-3 text-center text-lg font-bold text-text">¿Qué querés saber?</Text>
                <Text className="mt-1 px-6 text-center text-[13px] leading-5 text-muted">
                  Preguntá por cualquier acción o CEDEAR. Stocken busca los precios y las noticias de ahora y te explica qué pasó, citando las fuentes.
                </Text>
              </View>
              <View className="mt-6 gap-2">
                {SUGGESTIONS.map((s) => (
                  <Pressable key={s} onPress={() => send(s)} className="rounded-2xl border border-border px-4 py-3 active:bg-surface">
                    <Text className="text-[14px] text-text">{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            messages.map((m) => <Bubble key={m.id} m={m} />)
          )}
          {pending && (
            <View className="mt-3 flex-row items-center">
              <StockenAvatar size={26} />
              <ActivityIndicator size="small" color={colors.muted} style={{ marginLeft: 10 }} />
              <Text className="ml-2 text-[13px] text-muted">Buscando precios y noticias…</Text>
            </View>
          )}
        </ScrollView>

        <View className="border-t border-border bg-bg px-3 pb-2 pt-2">
          <View className="flex-row items-end rounded-3xl border border-border bg-surface pl-4 pr-1.5">
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Ej.: ¿Por qué cayó Amazon?"
              placeholderTextColor={colors.muted}
              multiline
              maxLength={500}
              onSubmitEditing={() => send()}
              blurOnSubmit
              returnKeyType="send"
              className="max-h-28 flex-1 py-3 text-[15px] text-text"
              style={{ outlineStyle: 'none' } as object}
              onKeyPress={(e) => {
                // En la web: Enter envía, Shift+Enter hace salto de línea
                const ne = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
                if (Platform.OS === 'web' && ne.key === 'Enter' && !ne.shiftKey) {
                  (e as unknown as { preventDefault?: () => void }).preventDefault?.();
                  send();
                }
              }}
            />
            <Pressable
              onPress={() => send()}
              disabled={!text.trim() || pending}
              accessibilityRole="button"
              accessibilityLabel="Enviar pregunta"
              className={`mb-1.5 h-9 w-9 items-center justify-center rounded-full ${text.trim() && !pending ? 'bg-accent' : 'bg-surface2'}`}
            >
              <Ionicons name="arrow-up" size={18} color="#fff" />
            </Pressable>
          </View>
          <Text className="mt-1.5 text-center text-[10px] text-muted">Stocken puede equivocarse: revisá las fuentes. No es una recomendación de inversión.</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Bubble({ m }: { m: Msg }) {
  if (m.role === 'user') {
    return (
      <View className="mt-3 max-w-[85%] self-end rounded-2xl rounded-br-md bg-accent px-4 py-2.5">
        <Text className="text-[15px] text-white">{m.text}</Text>
      </View>
    );
  }
  return (
    <View className="mt-3 flex-row">
      <StockenAvatar size={26} />
      <View className="ml-2.5 flex-1">
        <View className={`rounded-2xl rounded-tl-md px-4 py-3 ${m.error ? 'bg-amber-500/10' : 'bg-surface'}`}>
          <RichAnswer text={m.text} sources={m.sources ?? []} error={m.error} />
          {m.warning ? <Text className="mt-2 text-[11px] text-amber-400">⚠ {m.warning}</Text> : null}
        </View>
        {!!m.sources?.length && <Sources list={m.sources} />}
      </View>
    </View>
  );
}

/** Texto con viñetas y citas [n] resaltadas. */
function RichAnswer({ text, sources, error }: { text: string; sources: Source[]; error?: boolean }) {
  const lines = text.split('\n').filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()));
  return (
    <View>
      {lines.map((line, i) => {
        const bullet = /^\s*[-•*]\s+/.test(line);
        const body = line.replace(/^\s*[-•*]\s+/, '').replace(/\*\*/g, '');
        if (!body.trim()) return <View key={i} className="h-2" />;
        const parts = body.split(/(\[\d+\])/g);
        return (
          <View key={i} className={`flex-row ${i ? 'mt-1.5' : ''}`}>
            {bullet && <Text className="mr-2 text-[15px] text-muted">•</Text>}
            <Text className={`flex-1 text-[15px] leading-[22px] ${error ? 'text-amber-300' : 'text-text'}`}>
              {parts.map((p, j) => {
                const n = p.match(/^\[(\d+)\]$/);
                if (!n) return p;
                const s = sources.find((x) => x.n === Number(n[1]));
                return (
                  <Text key={j} onPress={s ? () => Linking.openURL(s.url) : undefined} className="text-[12px] font-bold" style={{ color: colors.accent }}>
                    {` [${n[1]}]`}
                  </Text>
                );
              })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Fuentes citadas (solo las que la respuesta usa; si no citó ninguna, las 3 más recientes). */
function Sources({ list }: { list: Source[] }) {
  const [open, setOpen] = useState(false);
  const shown = open ? list : list.slice(0, 3);
  return (
    <View className="mt-2">
      <Text className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Fuentes</Text>
      {shown.map((s) => (
        <Pressable key={s.n} onPress={() => Linking.openURL(s.url)} className="flex-row py-1 active:opacity-70">
          <Text className="w-6 text-[12px] font-bold" style={{ color: colors.accent }}>
            [{s.n}]
          </Text>
          <Text className="flex-1 text-[12px] text-muted" numberOfLines={2}>
            <Text className="text-text">{s.title}</Text> · {s.source}
          </Text>
        </Pressable>
      ))}
      {list.length > 3 && (
        <Pressable onPress={() => setOpen((o) => !o)} className="py-1">
          <Text className="text-[12px] font-semibold" style={{ color: colors.accent }}>
            {open ? 'Ver menos' : `Ver las ${list.length} fuentes`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
