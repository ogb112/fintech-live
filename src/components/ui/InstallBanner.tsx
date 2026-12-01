import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { colors } from '@/config/theme';

type Mode = 'prompt' | 'ios' | 'android' | null;
const KEY = 'fl-install-dismissed';

/**
 * Solo en la web: invita a instalar la app en el celular.
 * - Android/Chrome: botón "Instalar" que abre el diálogo nativo.
 * - iPhone/Safari: explica "Compartir → Agregar a inicio" (Apple no permite un botón directo).
 * - Ya instalada (abierta desde el ícono) o cerrada por el usuario: no aparece.
 */
export function InstallBanner() {
  const [mode, setMode] = useState<Mode>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const w = window as any;
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || w.navigator.standalone;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(KEY) === '1';
    } catch {}
    if (standalone || dismissed) return;
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua);
    const android = /Android/.test(ua);
    const pick = () => setMode(w.__pwaPrompt ? 'prompt' : ios ? 'ios' : android ? 'android' : null);
    pick();
    window.addEventListener('pwa-ready', pick);
    const installed = () => setMode(null);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('pwa-ready', pick);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);

  if (!mode) return null;

  const close = () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {}
    setMode(null);
  };
  const install = async () => {
    const p = (window as any).__pwaPrompt;
    if (!p) return;
    p.prompt();
    const r = await p.userChoice.catch(() => null);
    (window as any).__pwaPrompt = null;
    if (r?.outcome === 'accepted') setMode(null);
  };

  return (
    <View className="mx-4 mt-3 flex-row items-center rounded-2xl bg-accent/15 px-3 py-2.5">
      <Ionicons name="phone-portrait-outline" size={20} color={colors.text} />
      <View className="ml-2.5 flex-1">
        <Text className="text-[13px] font-semibold text-text">Instalá la app en tu celular</Text>
        <Text className="text-[11px] text-muted">
          {mode === 'prompt'
            ? 'Queda en tu pantalla de inicio, a pantalla completa.'
            : mode === 'ios'
              ? 'En Safari tocá Compartir y después "Agregar a inicio".'
              : 'Tocá el menú ⋮ del navegador y después "Instalar app".'}
        </Text>
      </View>
      {mode === 'prompt' && (
        <Pressable onPress={install} accessibilityRole="button" className="ml-2 rounded-full bg-accent px-3.5 py-1.5 active:opacity-80">
          <Text className="text-[13px] font-semibold text-white">Instalar</Text>
        </Pressable>
      )}
      <Pressable onPress={close} hitSlop={10} accessibilityLabel="Cerrar aviso" className="ml-2">
        <Ionicons name="close" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}
