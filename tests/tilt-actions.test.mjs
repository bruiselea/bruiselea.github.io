import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const page = (path) => readFileSync(resolve('dist', path, 'index.html'), 'utf8');
const base = 'works/tilt-actions';

for (const suffix of ['', '/support', '/privacy']) {
  test(`Tilt Actions ${suffix || 'product'} is public and has valid local links`, () => {
    const html = page(base + suffix);
    assert.match(html, /Tilt Actions/);
    assert.match(html, /<html lang="ja"/);
    assert.doesNotMatch(html, /<script|<form|<iframe/);
    assert.doesNotMatch(html, /Do 100 Hours/);
    for (const [, path] of html.matchAll(/(?:src|href)="(\/[^"#?]*)/g)) {
      assert.ok(existsSync(resolve('dist', '.' + path)), `missing local resource ${path}`);
    }
  });
}

test('support and privacy cover setup, sensor and contact', () => {
  for (const text of ['アクションボタン', '背面タップ', '中央にする', '購入を復元', 'mailto:']) assert.ok(page(base + '/support').includes(text), text);
  for (const text of ['モーションセンサー', 'StoreKit', '端末内', 'GitHub Pages', 'not sent to the developer', 'mailto:']) assert.ok(page(base + '/privacy').includes(text), text);
});
