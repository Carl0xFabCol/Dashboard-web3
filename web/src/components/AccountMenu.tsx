import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Cloud,
  CloudOff,
  LogOut,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import {
  authError,
  getClient,
  normalizeUsername,
  usernameToEmail,
  USERNAME_RE,
  type AccountState,
} from '../lib/account';
import { ago } from '../lib/format';
import { t } from '../lib/i18n';
import { orderedSections, sectionPrefs } from '../lib/sectionPrefs';

/** Cuenta y personalización: entrar, crear cuenta, sincronizar y elegir secciones. */
export function AccountMenu({ account, now }: { account: AccountState; now: number }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'main' | 'sections'>('main');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  const signedIn = account.status === 'in';
  const label = signedIn
    ? account.username
    : account.status === 'off'
      ? t('Personalizar')
      : t('Entrar');
  return (
    <div className="picker relative" ref={ref}>
      <button
        onClick={() => {
          setOpen((o) => !o);
          setView('main');
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          signedIn ? t('Tu cuenta: {x}', { x: account.username }) : t('Entrar o personalizar')
        }
        className="picker-btn flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] text-ink-2 transition hover:text-ink"
      >
        <User size={14} className={signedIn ? 'text-good' : 'text-accent'} />
        <span className="hidden max-w-[12ch] truncate sm:inline">{label}</span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t('Cuenta')}
          className="picker-pop glass dropdown-in absolute right-0 top-11 z-50 w-80 p-4 text-[13px] shadow-2xl"
        >
          {view === 'sections' ? (
            <SectionsEditor onBack={() => setView('main')} />
          ) : (
            <>
              {account.status === 'in' && <SignedIn account={account} now={now} />}
              {account.status === 'out' && <SignInForm />}
              {account.status === 'off' && (
                <p className="text-ink-2">
                  {t(
                    'Las cuentas no están activadas en este servidor. Tus ajustes se guardan en este navegador.',
                  )}
                </p>
              )}
              {account.status === 'loading' && <div className="skeleton h-16" />}
              <button
                onClick={() => setView('sections')}
                className="mt-3 flex w-full items-center gap-2 rounded-lg border border-line px-3 py-2 text-left hover:bg-ink/5"
              >
                <SlidersHorizontal size={14} className="text-accent" />
                {t('Personalizar secciones')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SignInForm() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const name = normalizeUsername(username);
    if (!USERNAME_RE.test(name))
      return setMsg({
        tone: 'error',
        text: t(
          'El nombre de usuario lleva de 3 a 24 letras sin acentos, números, punto, guion o guion bajo.',
        ),
      });
    setBusy(true);
    const sb = await getClient();
    if (!sb) return setBusy(false);
    const email = usernameToEmail(name);
    if (mode === 'in') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMsg({ tone: 'error', text: authError(error)! });
    } else {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { username: name } },
      });
      if (error) setMsg({ tone: 'error', text: authError(error)! });
      else if (!data.session)
        setMsg({
          tone: 'error',
          text: t('La cuenta está pendiente de confirmar. Desactiva «Confirm email» en Supabase.'),
        });
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5">
      <div className="seg self-start" role="tablist" aria-label={t('Cuenta')}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'in'}
          onClick={() => setMode('in')}
        >
          {t('Entrar')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'up'}
          onClick={() => setMode('up')}
        >
          {t('Crear cuenta')}
        </button>
      </div>
      <p className="text-[12px] leading-snug text-ink-2">
        {t(
          'Guarda tu diseño, tema, idioma, secciones y comparaciones, y recupéralos en cualquier dispositivo.',
        )}
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-ink-3">{t('Nombre de usuario')}</span>
        <input
          type="text"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={24}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="field"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-ink-3">{t('Contraseña')}</span>
        <input
          type="password"
          required
          minLength={8}
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
        />
        {mode === 'up' && (
          <span className="text-[11px] text-ink-3">{t('Mínimo 8 caracteres.')}</span>
        )}
      </label>
      {msg && (
        <p
          role={msg.tone === 'error' ? 'alert' : 'status'}
          className={msg.tone === 'error' ? 'text-critical' : 'text-good'}
        >
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary">
        {busy ? t('Un momento…') : mode === 'in' ? t('Entrar') : t('Crear cuenta')}
      </button>
      <p className="text-[11px] leading-snug text-ink-3">
        {t('Sin cuenta, tus ajustes se guardan solo en este navegador.')}
      </p>
    </form>
  );
}

function SignedIn({
  account,
  now,
}: {
  account: Extract<AccountState, { status: 'in' }>;
  now: number;
}) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signOut = async () => (await getClient())?.auth.signOut();
  const remove = async () => {
    const sb = await getClient();
    if (!sb) return;
    const { error: e } = await sb.rpc('delete_my_account');
    if (e) return setError(t('No se pudo borrar la cuenta: {x}', { x: e.message }));
    // El usuario ya no existe en el servidor: basta con cerrar la sesión aquí.
    await sb.auth.signOut({ scope: 'local' });
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div>
        <div className="text-[11px] text-ink-3">{t('Has entrado como')}</div>
        <div className="truncate font-medium text-ink">{account.username}</div>
      </div>
      <div className="flex items-center gap-2 text-[12px] text-ink-2">
        {account.syncError ? (
          <>
            <CloudOff size={14} className="text-critical" />
            {t('No se pudo sincronizar: {x}', { x: account.syncError })}
          </>
        ) : (
          <>
            <Cloud size={14} className="text-good" />
            {account.syncedAt
              ? t('Ajustes sincronizados {x}', { x: ago(account.syncedAt, now) })
              : t('Sincronizando…')}
          </>
        )}
      </div>
      <button
        onClick={signOut}
        className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-left hover:bg-ink/5"
      >
        <LogOut size={14} />
        {t('Cerrar sesión')}
      </button>
      {confirm ? (
        <div className="rounded-lg border border-critical/50 p-2.5">
          <p className="text-[12px] text-ink-2">
            {t('Se borran tu cuenta y tus ajustes guardados. No se puede deshacer.')}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              onClick={remove}
              className="rounded-md bg-critical px-2.5 py-1 text-[12px] font-medium text-white"
            >
              {t('Borrar mi cuenta')}
            </button>
            <button
              onClick={() => setConfirm(false)}
              className="rounded-md px-2.5 py-1 text-[12px] hover:bg-ink/5"
            >
              {t('Cancelar')}
            </button>
          </div>
          {error && <p className="mt-2 text-[12px] text-critical">{error}</p>}
        </div>
      ) : (
        <button
          onClick={() => setConfirm(true)}
          className="self-start text-[12px] text-ink-3 hover:text-critical"
        >
          {t('Borrar mi cuenta…')}
        </button>
      )}
    </div>
  );
}

function SectionsEditor({ onBack }: { onBack: () => void }) {
  const prefs = sectionPrefs.use();
  const list = orderedSections(prefs);
  const move = (i: number, d: -1 | 1) => {
    const ids = list.map((s) => s.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    sectionPrefs.set((p) => ({ ...p, order: ids }));
  };
  const toggle = (id: string) =>
    sectionPrefs.set((p) => ({
      ...p,
      hidden: p.hidden.includes(id) ? p.hidden.filter((x) => x !== id) : [...p.hidden, id],
    }));
  const visible = list.filter((s) => !prefs.hidden.includes(s.id)).length;

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-2 flex items-center gap-1 text-[12px] text-ink-2 hover:text-ink"
      >
        <ArrowLeft size={14} /> {t('Volver')}
      </button>
      <h3 className="font-medium text-ink">{t('Personalizar secciones')}</h3>
      <p className="mt-1 text-[12px] text-ink-2">
        {t('Elige qué secciones ves y en qué orden. Vale para los tres diseños.')}
      </p>
      <ul className="mt-3 flex flex-col gap-1">
        {list.map((s, i) => {
          const shown = !prefs.hidden.includes(s.id);
          return (
            <li
              key={s.id}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ink/5"
            >
              <input
                type="checkbox"
                id={`sec-${s.id}`}
                checked={shown}
                disabled={shown && visible === 1}
                onChange={() => toggle(s.id)}
                className="accent-[var(--color-accent)]"
              />
              <label
                htmlFor={`sec-${s.id}`}
                className={`flex-1 ${shown ? 'text-ink' : 'text-ink-3'}`}
              >
                {s.title}
              </label>
              <button
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label={t('Subir {x}', { x: s.title })}
                className="rounded p-1 text-ink-2 hover:text-ink disabled:opacity-30"
              >
                <ArrowUp size={13} />
              </button>
              <button
                onClick={() => move(i, 1)}
                disabled={i === list.length - 1}
                aria-label={t('Bajar {x}', { x: s.title })}
                className="rounded p-1 text-ink-2 hover:text-ink disabled:opacity-30"
              >
                <ArrowDown size={13} />
              </button>
            </li>
          );
        })}
      </ul>
      <button
        onClick={() => sectionPrefs.set({ order: [], hidden: [] })}
        className="mt-2 text-[12px] text-ink-3 hover:text-ink"
      >
        {t('Restablecer')}
      </button>
    </div>
  );
}
