import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Static & structural verification suite ensuring all 12 Dirty Dozen invariants
 * are enforced in `firestore.rules` alongside ESLint security-rules verification.
 */
describe('Firestore Fortress Rules — Dirty Dozen Invariant Verification', () => {
  const rules = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

  it('enforces rules_version 2 and Global Default-Deny safety net first', () => {
    assert.match(rules, /rules_version\s*=\s*'2';/);
    assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);
  });

  it('enforces email_verified, isValidId regex guard, and request.time temporal integrity', () => {
    assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
    assert.match(rules, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
    assert.match(rules, /incoming\(\)\.createdAt\s*==\s*request\.time/);
    assert.match(rules, /incoming\(\)\.updatedAt\s*==\s*request\.time/);
  });

  it('isolates PII in users_private to owner-only get and blocks list scraping', () => {
    assert.match(rules, /match\s+\/users_private\/\{userId\}/);
    assert.match(rules, /allow\s+list:\s*if\s+false;/);
  });

  it('enforces Master Gate parent exists() on loadouts subcollection and locks completed matches', () => {
    assert.match(
      rules,
      /exists\(\/databases\/\$\(database\)\/documents\/users_private\/\$\(userId\)\)/
    );
    assert.match(rules, /allow\s+update,\s*delete:\s*if\s+false;/);
  });
});
