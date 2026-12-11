import { k, t } from '../../lib/i18n';
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge, Button, Panel, StatTile, Tabs, type Tone } from './ui';

const COLORS = [
  ['--color-bg', k('Fondo'), k('Lienzo de la aplicación.')],
  ['--color-panel', k('Panel'), k('Superficie de nivel 1.')],
  ['--color-panel-2', k('Panel elevado'), k('Menús y elementos sobre un panel.')],
  ['--color-line', k('Línea'), k('Bordes y separadores.')],
  ['--color-ink', k('Texto'), k('Texto principal y cifras.')],
  ['--color-ink-2', k('Texto secundario'), k('Descripciones.')],
  ['--color-ink-3', k('Texto terciario'), k('Notas y metadatos.')],
  ['--color-accent', k('Acento'), k('Selección, foco y acción principal.')],
] as const;
const STATUS: [Tone, string, string][] = [
  ['good', k('Correcto'), '●'],
  ['warn', k('Aviso'), '▲'],
  ['serious', k('Grave'), '⚿'],
  ['critical', k('Crítico'), '✕'],
];
const TYPE = [
  ['--ss-text-xs', '11', k('Etiquetas de tabla')],
  ['--ss-text-sm', '12', k('Notas, insignias')],
  ['--ss-text-md', '13', k('Texto de interfaz')],
  ['--ss-text-lg', '15', k('Títulos de panel')],
  ['--ss-text-xl', '18', k('Subtítulos')],
  ['--ss-text-2xl', '24', k('Cifras clave')],
  ['--ss-text-3xl', '32', k('Título de página')],
] as const;
const SPACE = [1, 2, 3, 4, 6, 8, 12];
const RADIUS = [
  ['--ss-radius-sm', '4', k('Insignias, celdas')],
  ['--ss-radius-md', '8', k('Botones, pestañas')],
  ['--ss-radius-lg', '12', k('Paneles')],
] as const;

/** Guía de estilo: tokens, componentes y reglas de uso del diseño "Sistema". */
export function Guide() {
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  return (
    <div className="ss-guide">
      <Panel title={t('Color')}>
        <div className="ss-swatches">
          {COLORS.map(([v, name, use]) => (
            <div key={v} className="ss-swatch">
              <span style={{ background: `var(${v})` }} />
              <b>{t(name)}</b>
              <code>{v}</code>
              <small>{t(use)}</small>
            </div>
          ))}
        </div>
        <h4 className="ss-h4">{t('Estado (reservados, siempre con icono y texto)')}</h4>
        <div className="ss-row">
          {STATUS.map(([tn, label, icon]) => (
            <Badge key={tn} tone={tn} icon={icon}>
              {t(label)}
            </Badge>
          ))}
        </div>
      </Panel>

      <Panel title={t('Tipografía · Inter')}>
        <ul className="ss-typescale">
          {TYPE.map(([v, px, use]) => (
            <li key={v}>
              <code>{px} px</code>
              <span style={{ fontSize: `var(${v})` }}>{t('Volumen 24 h')}</span>
              <small>{t(use)}</small>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t('Espaciado, radio, elevación y movimiento')}>
        <h4 className="ss-h4">{t('Espaciado (múltiplos de 4 px)')}</h4>
        <div className="ss-space">
          {SPACE.map((n) => (
            <div key={n}>
              <span style={{ width: n * 4, height: n * 4 }} />
              <code>{n * 4}</code>
            </div>
          ))}
        </div>
        <h4 className="ss-h4">{t('Radio por jerarquía')}</h4>
        <div className="ss-row">
          {RADIUS.map(([v, px, use]) => (
            <div key={v} className="ss-radius" style={{ borderRadius: `var(${v})` }}>
              <code>{px} px</code>
              <small>{t(use)}</small>
            </div>
          ))}
        </div>
        <h4 className="ss-h4">{t('Elevación')}</h4>
        <div className="ss-row">
          {[0, 1, 2].map((n) => (
            <div key={n} className="ss-elev" style={{ boxShadow: `var(--ss-elev-${n})` }}>
              {t('Nivel {n}', { n })}
            </div>
          ))}
        </div>
        <h4 className="ss-h4">{t('Movimiento')}</h4>
        <p className="ss-p">
          <code>--ss-dur-fast</code> {t('120 ms para cambios de estado (hover, pulsado).')}{' '}
          <code>--ss-dur-base</code>{' '}
          {t(
            '200 ms para elementos que aparecen. Sin animación si el sistema pide reducir movimiento.',
          )}
        </p>
      </Panel>

      <Panel title={t('Componentes')}>
        <h4 className="ss-h4">{t('Button')}</h4>
        <div className="ss-row">
          <Button variant="primary">{t('Actualizar')}</Button>
          <Button>{t('Exportar')}</Button>
          <Button variant="ghost">{t('Cancelar')}</Button>
          <Button variant="secondary" size="sm">
            <RefreshCw size={12} /> {t('Pequeño')}
          </Button>
          <Button disabled>{t('Desactivado')}</Button>
        </div>
        <h4 className="ss-h4">{t('Tabs')}</h4>
        <Tabs
          label={t('Ejemplo')}
          value={tab}
          onChange={setTab}
          items={[
            ['a', 'Spot'],
            ['b', 'Derivados'],
            ['c', 'DEX'],
          ]}
        />
        <h4 className="ss-h4">{t('StatTile')}</h4>
        <div className="ss-stats ss-stats-3">
          <StatTile label={t('Capitalización')} value="3,41 B$" delta={1.24} />
          <StatTile label={t('BTC neto a exchanges')} value="−120 M$" note={t('salida neta')} />
          <StatTile label={t('Contratos 24 h')} value="48.210" note={t('9 cadenas EVM')} />
        </div>
      </Panel>

      <Panel title={t('Reglas de uso')} flush>
        <table className="ss-table ss-dodont">
          <thead>
            <tr>
              <th>{t('Hacer')}</th>
              <th>{t('Evitar')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t('Usar los colores de estado solo para estados, con icono y texto.')}</td>
              <td>{t('Pintar una serie de un gráfico con verde o rojo de estado.')}</td>
            </tr>
            <tr>
              <td>{t('Una acción principal por panel; el resto, secundarias o fantasma.')}</td>
              <td>{t('Varios botones primarios juntos.')}</td>
            </tr>
            <tr>
              <td>{t('Cifras con números tabulares, alineadas a la derecha en tablas.')}</td>
              <td>{t('Centrar columnas numéricas.')}</td>
            </tr>
            <tr>
              <td>{t('Espaciado y radios solo desde los tokens.')}</td>
              <td>{t('Valores sueltos como 13 px o 7 px de radio.')}</td>
            </tr>
            <tr>
              <td>{t('Explicar qué falló y qué pasará después (reintento, datos guardados).')}</td>
              <td>{t('Mensajes genéricos como «Error».')}</td>
            </tr>
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
