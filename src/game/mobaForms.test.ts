import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog';
import {
  MOBA_PROGRESSION,
  getMobaFormCount,
  getMobaUnlockedFormTier,
} from '../../shared/mobaRules';
import { canTransformToForm } from './combatRules';
import { resolveHeroAuraPalette } from './FormAuraRig';
import { getCharacterSpec } from './specsLoader';
import {
  resolveCanonicalFormKey,
  resolveManifestBaseEntryForForm,
} from './UniversalAnimeModelLoader';

const manifest = JSON.parse(
  readFileSync(new URL('../../public/specs/model_manifest.json', import.meta.url), 'utf8')
);

function modelPathFor(heroId: string, formId: string): string | undefined {
  const key = resolveCanonicalFormKey(formId, 'boundman');
  return (
    resolveManifestBaseEntryForForm(manifest, heroId as never, key)?.modelPath ??
    manifest.forms[key]?.modelPath
  );
}

test('3v3: every hero unlocks one form per level step and can switch to it and back', () => {
  for (const id of ALL_FIGHTER_IDS) {
    const spec = getCharacterSpec(id);
    assert.equal(spec.forms.length, getMobaFormCount(id), id);
    spec.forms.forEach((form, tier) => {
      assert.equal(form.tier, tier, form.id);
      assert.ok(form.name, form.id);
      if (tier === 0) return;
      const level = MOBA_PROGRESSION.formUnlockLevels[tier - 1];
      assert.equal(getMobaUnlockedFormTier(id, level - 1), tier - 1, `${form.id} locked`);
      assert.equal(getMobaUnlockedFormTier(id, level), tier, `${form.id} unlocked`);
      // 3v3 switches with the Haki gate bypassed, so an empty gauge must not block it.
      assert.equal(canTransformToForm(spec, tier, 0, 0, true).allowed, true, form.id);
      assert.equal(canTransformToForm(spec, 0, tier, 0, true).allowed, true, `${form.id} revert`);
      assert.notDeepEqual(form.skills, spec.forms[tier - 1].skills, `${form.id} skills`);
    });
  }
});

test('3v3: every form has a model on disk and looks different from the previous one', () => {
  for (const id of ALL_FIGHTER_IDS) {
    const { forms } = getCharacterSpec(id);
    forms.forEach((form, tier) => {
      const path = modelPathFor(id, form.id);
      assert.ok(path, `${form.id} has no manifest model`);
      const file = new URL(`../../public${path.split('?')[0]}`, import.meta.url);
      assert.ok(existsSync(file), `${form.id}: missing ${path}`);
      // Base to tier 1 always switches the aura on, so only compare transformed tiers.
      if (tier < 2) return;
      const prev = forms[tier - 1];
      const aura = (f: typeof form, i: number) =>
        resolveHeroAuraPalette(id, i, f.id, 'boundman', false, true).primaryHex;
      assert.ok(
        path !== modelPathFor(id, prev.id) ||
          aura(form, tier) !== aura(prev, tier - 1) ||
          Math.abs(form.multipliers.scale - prev.multipliers.scale) >= 0.1,
        `${form.id} looks identical to ${prev.id}`
      );
    });
  }
});

test('3v3-only final-form auras leave other modes unchanged', () => {
  const normal = resolveHeroAuraPalette('ace_flame', 2, 'ace_flame_entei', 'boundman', false);
  const base = resolveHeroAuraPalette('ace_flame', 1, 'ace_flame_hidaruma', 'boundman', false);
  assert.deepEqual(normal, base);
});
