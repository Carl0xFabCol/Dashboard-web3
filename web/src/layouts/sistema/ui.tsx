import { dec } from '../../lib/format';
import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

/*
 * Componentes del diseño "Sistema". Todos usan solo los tokens de sistema.css
 * (espaciado de 4 px, escala tipográfica, radios por jerarquía, elevación y
 * duraciones). Están documentados en la página "Guía".
 */

export type Tone = 'good' | 'warn' | 'serious' | 'critical' | 'neutral' | 'accent';

/** Etiqueta de estado: siempre icono + texto, nunca solo color. */
export function Badge({
  tone = 'neutral',
  icon,
  children,
}: {
  tone?: Tone;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className="ss-badge" data-tone={tone}>
      {icon && <span aria-hidden>{icon}</span>}
      {children}
    </span>
  );
}

export function Button({
  variant = 'secondary',
  size = 'md',
  children,
  ...rest
}: {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  children: ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className="ss-btn" data-variant={variant} data-size={size} {...rest}>
      {children}
    </button>
  );
}

/** Cifra clave con etiqueta, variación opcional y nota. */
export function StatTile({
  label,
  value,
  delta,
  deltaGoodWhenUp = true,
  note,
  onClick,
}: {
  label: string;
  value: ReactNode;
  delta?: number | null;
  deltaGoodWhenUp?: boolean;
  note?: ReactNode;
  onClick?: () => void;
}) {
  const good = delta === null || delta === undefined ? null : delta >= 0 === deltaGoodWhenUp;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className="ss-stat" onClick={onClick}>
      <span className="ss-stat-label">{label}</span>
      <span className="ss-stat-value num">{value}</span>
      <span className="ss-stat-note">
        {delta !== null && delta !== undefined && Number.isFinite(delta) && (
          <Badge tone={good ? 'good' : 'critical'} icon={delta >= 0 ? '▲' : '▼'}>
            <span className="num">{dec(Math.abs(delta), 2)} %</span>
          </Badge>
        )}
        {note}
      </span>
    </Tag>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  items: readonly (readonly [T, string])[];
  label: string;
}) {
  return (
    <div className="ss-tabs" role="tablist" aria-label={label}>
      {items.map(([id, text]) => (
        <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** Contenedor estándar: cabecera con título y acciones, cuerpo y pie opcional. */
export function Panel({
  title,
  actions,
  children,
  footer,
  flush,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="ss-panel">
      <header className="ss-panel-head">
        <h3>{title}</h3>
        {actions && <div className="ss-panel-actions">{actions}</div>}
      </header>
      <div className={flush ? 'ss-panel-body-flush' : 'ss-panel-body'}>{children}</div>
      {footer && <footer className="ss-panel-foot">{footer}</footer>}
    </section>
  );
}

export interface Column<T> {
  key: string;
  label: string;
  align?: 'left' | 'right';
  sort?: (r: T) => number | string | null;
  render: (r: T) => ReactNode;
}

/** Tabla con ordenación por columna (clic en la cabecera). */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  initialSort,
  caption,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (r: T) => string;
  initialSort?: { key: string; dir: 'asc' | 'desc' };
  caption?: string;
}) {
  const [sort, setSort] = useState(initialSort ?? null);
  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    if (!col?.sort || !sort) return rows;
    const get = col.sort;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      if (x === null) return 1;
      if (y === null) return -1;
      const r =
        typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.dir === 'asc' ? r : -r;
    });
  }, [rows, columns, sort]);

  return (
    <div className="ss-table-wrap scroll-thin">
      <table className="ss-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  data-align={c.align ?? 'left'}
                  aria-sort={
                    active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                >
                  {c.sort ? (
                    <button
                      onClick={() =>
                        setSort({
                          key: c.key,
                          dir: active && sort!.dir === 'desc' ? 'asc' : 'desc',
                        })
                      }
                    >
                      {c.label}
                      {active ? (
                        sort!.dir === 'asc' ? (
                          <ArrowUp size={12} />
                        ) : (
                          <ArrowDown size={12} />
                        )
                      ) : (
                        <ArrowUpDown size={12} className="ss-sort-idle" />
                      )}
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => (
                <td key={c.key} data-align={c.align ?? 'left'}>
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
