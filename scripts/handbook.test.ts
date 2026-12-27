import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';

// The build makes this page with a script no type check looks at. If it breaks, the whole build breaks.
test('the handbook page of the build can be made and tells the second part of every R', () => {
  const page = execFileSync(process.execPath, ['--import', 'tsx', 'scripts/grandline-handbook.mjs'], {
    cwd: path.resolve(import.meta.dirname, '..'), encoding: 'utf8',
  });
  assert.equal(page.match(/<section data-level=/g)?.length, 43);
  assert.equal(page.match(/<b>Phần hai<\/b> · /g)?.length, 109);
  assert.ok(!/undefined|NaN|\[object/.test(page.replace(/<script>[\s\S]*<\/script>/, '')));
});
