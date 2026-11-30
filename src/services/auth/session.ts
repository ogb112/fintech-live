/**
 * Punto único de acceso a la sesión del usuario.
 * Hoy la app no tiene login → devuelve null y la Watchlist queda "solo en este dispositivo".
 * Al integrar auth (Supabase, Firebase, Auth0, propio…), alcanza con implementar estas dos funciones.
 */
type Listener = (token: string | null) => void;
const listeners = new Set<Listener>();
let token: string | null = null;

export async function getAccessToken(): Promise<string | null> {
  return token;
}

/** Llamar desde el flujo de login / logout. */
export function setAccessToken(next: string | null) {
  token = next;
  listeners.forEach((l) => l(next));
}

export function onAuthChange(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
