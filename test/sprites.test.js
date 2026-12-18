import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPRITES } from '../src/sprites.js';

test('every sprite map is a rectangle and uses only its palette', () => {
  for (const [name, { rows, pal }] of Object.entries(SPRITES)) {
    rows.forEach((row, y) => {
      assert.equal(row.length, rows[0].length, `${name} row ${y} width`);
      for (const ch of row) assert.ok(ch === '.' || ch in pal, `${name} row ${y} has unknown '${ch}'`);
    });
  }
});
