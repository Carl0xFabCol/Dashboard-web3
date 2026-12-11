import { Fragment, type ReactNode } from 'react';
import { t } from './i18n';

/** Como t(), pero los huecos {k} pueden ser elementos (cifras en negrita, etc.). */
export function tj(es: string, parts: Record<string, ReactNode>): ReactNode {
  const text = t(es);
  return text.split(/(\{\w+\})/).map((chunk, i) => {
    const m = /^\{(\w+)\}$/.exec(chunk);
    return <Fragment key={i}>{m && m[1] in parts ? parts[m[1]] : chunk}</Fragment>;
  });
}
