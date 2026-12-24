import fs from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

const ROOT = path.resolve(__dirname, '..');
const TEXT_PROPS = new Set([
  'label',
  'title',
  'message',
  'placeholder',
  'accessibilityLabel',
  'accessibilityHint',
  'subtitle',
  'description',
]);

const collect = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : collect(full);
    }
    return entry.name.endsWith('.tsx') ? [full] : [];
  });

const offenders = (file: string): string[] => {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node) && node.text.trim().length > 0) {
      found.push(`${path.relative(ROOT, file)}: text "${node.text.trim()}"`);
    }
    if (
      ts.isJsxAttribute(node) &&
      TEXT_PROPS.has(node.name.getText()) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer) &&
      node.initializer.text.trim().length > 0
    ) {
      found.push(`${path.relative(ROOT, file)}: ${node.name.getText()}="${node.initializer.text}"`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

describe('no hardcoded UI text', () => {
  it('keeps every visible string in the locale files', () => {
    expect(collect(ROOT).flatMap(offenders)).toEqual([]);
  });
});
