import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { k, t } from './i18n';

/**
 * Cuentas de usuario con Supabase (plan gratuito). Sin cuenta todo se guarda en
 * este navegador; con cuenta las mismas preferencias se copian a la nube y se
 * recuperan en cualquier dispositivo.
 */

/** Claves de localStorage que forman las preferencias del usuario. */
export const SYNC_KEYS = [
  'pulso-layout',
  'pulso-theme',
  'chainboard-lang',
  'pulso-densidad',
  'pulso-comparar',
  'chainboard-secciones',
  'chainboard-comparaciones',
] as const;
const TABLE = 'user_settings';
const SYNC_EVERY_MS = 4000;

type Settings = Record<string, string>;

export function snapshot(): Settings {
  const out: Settings = {};
  for (const key of SYNC_KEYS) {
    const v = localStorage.getItem(key);
    if (v !== null) out[key] = v;
  }
  return out;
}
const same = (a: Settings, b: Settings) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = (s: Settings) =>
  Object.fromEntries(Object.entries(s).sort(([a], [b]) => a.localeCompare(b)));

/** Escribe las preferencias de la nube en este navegador. Devuelve si algo cambió. */
export function applySettings(remote: unknown): boolean {
  if (!remote || typeof remote !== 'object') return false;
  const next: Settings = {};
  for (const key of SYNC_KEYS) {
    const v = (remote as Settings)[key];
    if (typeof v === 'string') next[key] = v;
  }
  // Hay cambios si al aplicar la nube sobre lo local el resultado difiere de lo local.
  const local = snapshot();
  if (!Object.keys(next).length || same(local, { ...local, ...next })) return false;
  for (const [key, v] of Object.entries(next)) localStorage.setItem(key, v);
  return true;
}

// ---- Cliente de Supabase (se carga solo si el servidor tiene la configuración)

// ---- Nombre de usuario
// Supabase pide un email para entrar con contraseña. Se usa uno interno que nunca recibe
// correo (usuario@dominio-interno); añadir un email real será una función aparte.

let usernameDomain = '';
export const USERNAME_RE = /^[a-z0-9_][a-z0-9_.-]{2,23}$/;
export const normalizeUsername = (u: string) => u.trim().toLowerCase();
export const usernameToEmail = (u: string) => `${normalizeUsername(u)}@${usernameDomain}`;
/** Nombre que se muestra: el guardado al registrarse o, si falta, la parte antes de la @. */
export const usernameOf = (user: { email?: string; user_metadata?: Record<string, unknown> }) =>
  String(user.user_metadata?.username ?? user.email?.split('@')[0] ?? '');

let clientPromise: Promise<SupabaseClient | null> | null = null;
export function getClient() {
  clientPromise ??= fetch('/api/config')
    .then((r) => (r.ok ? r.json() : { supabase: null }))
    .then(async (c: { supabase: { url: string; key: string; usernameDomain?: string } | null }) => {
      if (!c.supabase) return null;
      if (c.supabase.usernameDomain) usernameDomain = c.supabase.usernameDomain;
      const { createClient } = await import('@supabase/supabase-js');
      return createClient(c.supabase.url, c.supabase.key, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'chainboard-auth' },
      });
    })
    .catch(() => null);
  return clientPromise;
}

// ---- Estado de la cuenta

export type AccountState =
  | { status: 'loading' }
  | { status: 'off' } // el servidor no tiene Supabase configurado
  | { status: 'out' }
  | { status: 'in'; username: string; syncedAt: number | null; syncError: string | null };

const ERRORS: Record<string, string> = {
  invalid_credentials: k('Usuario o contraseña incorrectos.'),
  user_already_exists: k('Ese nombre de usuario ya existe. Elige otro o entra con tu contraseña.'),
  email_exists: k('Ese nombre de usuario ya existe. Elige otro o entra con tu contraseña.'),
  weak_password: k('La contraseña es demasiado débil: usa al menos 8 caracteres.'),
  email_address_invalid: k('El servidor no acepta ese nombre de usuario.'),
  validation_failed: k('Revisa el nombre de usuario y la contraseña.'),
  over_request_rate_limit: k('Demasiados intentos. Espera un minuto y vuelve a probar.'),
  over_email_send_rate_limit: k('Demasiados intentos. Espera un minuto y vuelve a probar.'),
  email_not_confirmed: k(
    'La cuenta está pendiente de confirmar. Desactiva «Confirm email» en Supabase.',
  ),
  signup_disabled: k('El registro está cerrado ahora mismo.'),
};
/** Mensaje claro en el idioma de la interfaz para un error de Supabase. */
export function authError(e: { code?: string; message?: string } | null | undefined) {
  if (!e) return null;
  const known = e.code && ERRORS[e.code];
  if (known) return t(known);
  return t('No se pudo completar: {x}', { x: e.message ?? '?' });
}

/** Sesión y sincronización. Se usa una vez, en App. */
export function useAccount() {
  const [state, setState] = useState<AccountState>({ status: 'loading' });

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let unsubscribe: (() => void) | undefined;
    let last: Settings | null = null;

    const start = async (sb: SupabaseClient, userId: string, username: string) => {
      // 1. Al entrar: si hay preferencias en la nube, mandan; si no, se suben las de aquí.
      const { data, error } = await sb
        .from(TABLE)
        .select('settings')
        .eq('user_id', userId)
        .maybeSingle();
      if (stop) return;
      if (error) {
        setState({ status: 'in', username, syncedAt: null, syncError: error.message });
        return;
      }
      if (data && applySettings(data.settings)) {
        window.location.reload();
        return;
      }
      last = data ? snapshot() : null;
      setState({ status: 'in', username, syncedAt: data ? Date.now() : null, syncError: null });

      // 2. Después: cada pocos segundos se suben los cambios, si los hay.
      const push = async () => {
        const now = snapshot();
        if (last && same(now, last)) return;
        const { error: e } = await sb
          .from(TABLE)
          .upsert({ user_id: userId, settings: now, updated_at: new Date().toISOString() });
        if (stop) return;
        if (!e) last = now;
        setState({
          status: 'in',
          username,
          syncedAt: e ? null : Date.now(),
          syncError: e ? e.message : null,
        });
      };
      clearInterval(timer);
      timer = setInterval(push, SYNC_EVERY_MS);
      void push();
    };

    void getClient().then(async (sb) => {
      if (stop) return;
      if (!sb) return setState({ status: 'off' });
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (user) void start(sb, user.id, usernameOf(user));
      else setState({ status: 'out' });
      const sub = sb.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' && session?.user && session.user.id !== user?.id)
          void start(sb, session.user.id, usernameOf(session.user));
        if (event === 'SIGNED_OUT') {
          clearInterval(timer);
          last = null;
          setState({ status: 'out' });
        }
      });
      unsubscribe = () => sub.data.subscription.unsubscribe();
    });

    return () => {
      stop = true;
      clearInterval(timer);
      unsubscribe?.();
    };
  }, []);

  return state;
}
