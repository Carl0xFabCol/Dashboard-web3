import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { EN } from './locales/en';
import { SERVER_KEYS } from './locales/server-keys';

/** Todos los textos literales pasados a t() o k() en el código de la web. */
function sourceKeys(dir: string, out = new Set<string>()) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) sourceKeys(p, out);
    else if (/\.tsx?$/.test(f) && !/\.test\./.test(f)) {
      const sf = ts.createSourceFile(p, readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true);
      const visit = (n: ts.Node) => {
        if (
          ts.isCallExpression(n) &&
          ts.isIdentifier(n.expression) &&
          (n.expression.text === 't' || n.expression.text === 'k' || n.expression.text === 'tj') &&
          n.arguments.length
        ) {
          const lit = (m: ts.Node) => {
            if (ts.isStringLiteral(m) || ts.isNoSubstitutionTemplateLiteral(m)) out.add(m.text);
            else if (ts.isConditionalExpression(m)) {
              lit(m.whenTrue);
              lit(m.whenFalse);
            } else if (ts.isParenthesizedExpression(m)) lit(m.expression);
          };
          lit(n.arguments[0]);
        }
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
  }
  return out;
}

describe('traducciones', () => {
  const keys = sourceKeys(join(__dirname, '..'));

  it('encuentra los textos del código', () => {
    expect(keys.size).toBeGreaterThan(200);
  });

  it('todo texto de la interfaz tiene inglés', () => {
    const missing = [...keys, ...SERVER_KEYS].filter((k) => !(k in EN));
    expect(missing).toEqual([]);
  });

  it('el inglés conserva los huecos {x}', () => {
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    const bad = Object.entries(EN).filter(([es, en]) => holes(es) !== holes(en));
    expect(bad).toEqual([]);
  });
});
