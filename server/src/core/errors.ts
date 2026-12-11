export type ErrorKind =
  'timeout' | 'network' | 'rate_limit' | 'auth' | 'http' | 'parse' | 'unconfigured' | 'upstream';

export class ApiError extends Error {
  constructor(
    public readonly provider: string,
    public readonly kind: ErrorKind,
    message: string,
    public readonly status?: number,
    public readonly url?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const KIND_LABEL: Record<ErrorKind, string> = {
  timeout: 'Tiempo de espera agotado',
  network: 'Error de red',
  rate_limit: 'Límite de peticiones alcanzado',
  auth: 'Clave API inválida o sin permiso',
  http: 'Error HTTP',
  parse: 'Respuesta inesperada',
  unconfigured: 'Falta clave API',
  upstream: 'Error devuelto por la API',
};

export function toApiError(provider: string, err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  return new ApiError(provider, 'upstream', msg);
}

/** Quita claves API y parámetros sensibles de una URL antes de mostrarla o registrarla. */
export function redactUrl(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) {
      if (/key|token|secret|signature/i.test(k)) u.searchParams.set(k, '***');
    }
    return u.toString();
  } catch {
    return url.replace(/(apikey|api_key|key|token)=[^&]+/gi, '$1=***');
  }
}
