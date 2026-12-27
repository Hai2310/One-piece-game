import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_FRAMES_CATALOG,
  PROFILE_BANNER_THEMES,
  getBestAutoVipFrame,
  getMaxAvatarUploadResolution,
  getMaxProfileBioLength,
  isAvatarFrameUnlocked,
  isProfileBannerUnlocked,
  resolveAvatarFrameDefinition,
  resolveProfileBannerTheme,
  sanitizeProfileBio,
} from './profileCustomization.ts';

describe('shared/profileCustomization', () => {
  it('gates sparkling avatar frames & banners accurately by VIP level and VIP monthly pass', () => {
    assert.equal(isAvatarFrameUnlocked('avatar_frame_starter', 0, false), true);
    assert.equal(isAvatarFrameUnlocked('avatar_frame_supernova', 0, false), false);
    assert.equal(isAvatarFrameUnlocked('avatar_frame_supernova', 1, false), true);
    assert.equal(isAvatarFrameUnlocked('avatar_frame_emperor_gold', 0, true), true);
    assert.equal(isAvatarFrameUnlocked('avatar_frame_sovereign_cosmic', 11, true), false);
    assert.equal(isAvatarFrameUnlocked('avatar_frame_sovereign_cosmic', 12, false), true);

    assert.equal(isProfileBannerUnlocked('banner_east_blue', 0, false), true);
    assert.equal(isProfileBannerUnlocked('banner_emperor_gold', 0, true), true);
    assert.equal(isProfileBannerUnlocked('banner_god_valley', 9, false), false);
    assert.equal(isProfileBannerUnlocked('banner_god_valley', 12, false), true);
  });

  it('auto-selects highest unlocked sparkling VIP frame & scales bio + upload limits', () => {
    assert.equal(getBestAutoVipFrame(0, false).id, 'avatar_frame_starter');
    assert.equal(getBestAutoVipFrame(3, false).id, 'avatar_frame_emperor_gold');
    assert.equal(getBestAutoVipFrame(12, false).id, 'avatar_frame_sovereign_cosmic');

    assert.equal(resolveAvatarFrameDefinition('unknown_frame', 5, false).id, 'avatar_frame_yonko_crimson');
    assert.equal(resolveProfileBannerTheme('unknown_banner', 9, false).id, 'banner_nika_cloud');

    assert.equal(getMaxProfileBioLength(0, false), 60);
    assert.equal(getMaxProfileBioLength(1, false), 140);
    assert.equal(getMaxAvatarUploadResolution(0, false), 256);
    assert.equal(getMaxAvatarUploadResolution(1, false), 320);
    assert.equal(getMaxAvatarUploadResolution(3, false), 384);

    const dirty = '  <b>Captain</b>\n of the Grand Line \t' + 'x'.repeat(200);
    assert.equal(sanitizeProfileBio(dirty, 0, false).length, 60);
    assert.equal(sanitizeProfileBio(dirty, 2, false).length, 140);
    assert.ok(!sanitizeProfileBio('<a>test</a>', 1, false).includes('<'));

    assert.equal(AVATAR_FRAMES_CATALOG.length, 8);
    assert.equal(PROFILE_BANNER_THEMES.length, 6);
  });
});
