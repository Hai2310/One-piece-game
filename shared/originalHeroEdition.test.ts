import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_FIGHTER_IDS, SKIN_CATALOG } from './economyCatalog.ts';
import {
  ORIG_HERO_META,
  getOriginalCharacterProfile,
  resolveOriginalCharacterPortrait,
  resolveOriginalOutfitPortrait,
  sanitizeOriginalIpText,
  toOriginalHeroGlbPath,
  toOriginalOutfitGlbPath,
} from './originalHeroEdition.ts';

const FORBIDDEN_OP_TRADEMARKS =
  /(?:^|[^a-z])(Luffy|Luffytaro|Zoro|Roronoa|Sanji|Vinsmoke|Nami|Usopp|Sogeking|Chopper|Nico\s*Robin|Robin|Franky|Brook|Jinbe|Boa|Hancock|Smoker|Trafalgar|Portgas|Ace|Enel|Magellan|Marco|Doflamingo|Kizaru|Borsalino|Akainu|Sakazuki|Aokiji|Kuzan|Katakuri|Fujitora|Issho|Kaido|Big\s*Mom|Bigmom|Linlin|Lucci|Hattori|Sengoku|Shanks|Garp|Whitebeard|Newgate|Blackbeard|Teach|Rayleigh|Roger|Loki|Elbaf|One\s*Piece|Straw\s*Hat|Gomu|Nika|CP0|Marineford|Onigashima|Egghead|Vegapunk|Dressrosa|Alabasta|Skypiea|Impel\s*Down|Enies\s*Lobby|Whole\s*Cake|Punk\s*Hazard|Sabaody|Wano|Hachinosu)(?:$|[^a-z])/i;

const VN_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

test('Original-IP Hero & Outfit Edition covers all 43 fighters, 124 manifest forms & 108 skins with zero One Piece trademarks in text, JSON or filenames', () => {
  assert.equal(ALL_FIGHTER_IDS.length, 43);

  for (const fid of ALL_FIGHTER_IDS) {
    const meta = ORIG_HERO_META[fid];
    assert.ok(meta, `Missing ORIG_HERO_META for ${fid}`);
    for (const [k, val] of Object.entries(meta)) {
      assert.ok(typeof val === 'string' && val.trim().length > 0, `${fid}.${k} empty`);
      assert.equal(
        FORBIDDEN_OP_TRADEMARKS.test(val),
        false,
        `${fid}.${k} leaked trademark term: ${val}`
      );
      if (k.endsWith('En')) {
        assert.equal(
          VN_DIACRITIC_RE.test(val),
          false,
          `${fid}.${k} leaked Vietnamese diacritics in English: ${val}`
        );
      }
    }
    const port = resolveOriginalCharacterPortrait(fid);
    assert.ok(port.startsWith('/assets/portraits_orig/'));
    assert.equal(FORBIDDEN_OP_TRADEMARKS.test(port), false, `Portrait leaked IP term: ${port}`);

    const profile = getOriginalCharacterProfile(fid);
    assert.equal(FORBIDDEN_OP_TRADEMARKS.test(profile.codename), false, `Codename leaked: ${profile.codename}`);
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public' + profile.modelPath)), `Missing 3D GLB: ${profile.modelPath}`);
  }

  // Check raw model_manifest_orig.json has ZERO trademark substrings anywhere in keys, IDs, labels, or paths
  const origManPath = path.resolve(process.cwd(), 'public/specs/model_manifest_orig.json');
  const rawManText = fs.readFileSync(origManPath, 'utf8');
  const leakMatch = rawManText.match(FORBIDDEN_OP_TRADEMARKS);
  assert.equal(leakMatch, null, `model_manifest_orig.json leaked IP substring: ${leakMatch?.[0]}`);

  const origMan = JSON.parse(rawManText) as {
    forms: Record<string, { label: string; modelPath: string }>;
  };
  const formEntries = Object.entries(origMan.forms);
  assert.equal(formEntries.length, 124);
  for (const [fk, fv] of formEntries) {
    assert.ok(
      fv.modelPath.startsWith('/models/heroes_orig/'),
      `Form ${fk} did not remap to /models/heroes_orig/: ${fv.modelPath}`
    );
    assert.ok(
      fs.existsSync(path.resolve(process.cwd(), 'public' + fv.modelPath)),
      `Missing manifest GLB on disk: ${fv.modelPath}`
    );
  }

  // Check every file on disk inside heroes_orig, outfits_orig, and portraits_orig has ZERO IP substrings
  for (const relDir of [
    'public/models/heroes_orig',
    'public/models/outfits_orig',
    'public/assets/portraits_orig',
    'public/assets/portraits_orig/forms',
    'public/assets/portraits_orig/outfits',
  ]) {
    for (const fn of fs.readdirSync(path.resolve(process.cwd(), relDir))) {
      if (!fn.endsWith('.glb') && !fn.endsWith('.jpg')) continue;
      assert.equal(
        FORBIDDEN_OP_TRADEMARKS.test(fn),
        false,
        `Filename in ${relDir} leaked IP term: ${fn}`
      );
    }
  }

  // Check all skins sanitize cleanly & resolve to pure-codename GLBs and 2D portraits
  for (const skin of SKIN_CATALOG) {
    const viName = sanitizeOriginalIpText(skin.name, 'vi');
    const enName = sanitizeOriginalIpText(skin.name, 'en');
    if (skin.modelPath) {
      const mapped = toOriginalOutfitGlbPath(skin.modelPath);
      assert.ok(mapped?.startsWith('/models/outfits_orig/'));
      assert.equal(FORBIDDEN_OP_TRADEMARKS.test(mapped!), false, `Outfit GLB leaked IP: ${mapped}`);
      const outPort = resolveOriginalOutfitPortrait(skin.modelPath);
      assert.equal(FORBIDDEN_OP_TRADEMARKS.test(outPort!), false, `Outfit JPG leaked IP: ${outPort}`);
    }
    assert.ok(viName.length > 0 && enName.length > 0);
  }

  assert.equal(
    toOriginalHeroGlbPath('/models/luffy-gear5/luffy-gear5-fast.glb'),
    '/models/heroes_orig/kaelen_solar_zenith.glb'
  );
});
