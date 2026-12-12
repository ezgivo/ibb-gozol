import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contrastRatio } from '../src/lib/contrast.ts';
import { buttonVariants, colors } from '../src/theme.ts';

function atLeast(a: string, b: string, minimum: number) {
  const ratio = contrastRatio(a, b);
  assert.ok(ratio >= minimum, `${a} / ${b}: ${ratio.toFixed(2)} < ${minimum}`);
}

test('WCAG formülü bilinen değerleri verir', () => {
  assert.equal(contrastRatio('#000000', '#FFFFFF').toFixed(1), '21.0');
  assert.equal(contrastRatio('#FFFFFF', '#FFFFFF'), 1);
});

test('A11Y-TESTS A: buton yazıları ≥ 4.5', () => {
  atLeast(colors.black, colors.yellow, 4.5);
  atLeast(colors.white, colors.blue, 4.5);
  atLeast(colors.white, colors.red, 4.5);
  for (const variant of Object.values(buttonVariants)) atLeast(variant.text, variant.background, 4.5);
});

test('A11Y-TESTS A: sarı ve mavi buton açıklık farkıyla ayrılır (≥ 3)', () => {
  atLeast(colors.yellow, colors.blue, 3);
});

test('A11Y-TESTS A: buton kenarı koyu arka plana karşı ≥ 3', () => {
  for (const background of [colors.black, colors.background]) {
    for (const variant of Object.values(buttonVariants)) {
      atLeast(variant.border ?? variant.background, background, 3);
    }
  }
  // Blue alone fails against the dark camera view, which is why it has a white border.
  assert.ok(contrastRatio(colors.blue, colors.black) < 3);
  assert.equal(buttonVariants.blue.border, colors.white);
  assert.equal(buttonVariants.red.border, colors.white);
});

test('ekran yazıları ≥ 4.5', () => {
  for (const background of [colors.background, colors.surface]) {
    atLeast(colors.white, background, 4.5);
    atLeast(colors.textMuted, background, 4.5);
  }
});
