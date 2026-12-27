import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyServerIpOnboardingStatus,
  getTrainingBucketLabel,
  hasClearedBotMode,
  hasCompletedAnyBotWarmup,
  hasSeenMapCombatGuide,
  hasSeenSpotlightTour,
  markBotModeCleared,
  markMapCombatGuideSeen,
  markSpotlightTourSeen,
  markSubpageTourSeen,
  resetAllOnboardingProgress,
  resolveTrainingBucket,
  shouldAutoTriggerFirstIpGuide,
} from './onboardingProgress.ts';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as Record<string, unknown>).window = { localStorage: mockStorage };
  return store;
}

describe('src/utils/onboardingProgress', () => {
  beforeEach(() => {
    installMockLocalStorage();
    resetAllOnboardingProgress();
  });

  it('maps OnlineQueueMode cleanly into 1v1 / 2v2 / 3v3 training buckets', () => {
    assert.equal(resolveTrainingBucket('RANKED_1V1'), '1v1');
    assert.equal(resolveTrainingBucket('RANKED_1V1_TEAM_RELAY'), '1v1');
    assert.equal(resolveTrainingBucket('TREASURE_RUSH_2V2'), '2v2');
    assert.equal(resolveTrainingBucket('COOP_BOSS_RAID'), '2v2');
    assert.equal(resolveTrainingBucket('RANKED_3V3'), '3v3');
    assert.ok(getTrainingBucketLabel('3v3', true).includes('5v5'));
    assert.ok(getTrainingBucketLabel('3v3', false).includes('5vs5'));
  });

  it('persists spotlight tour, per-map combat guide flags, and bot-clear unlocks per map', () => {
    assert.equal(hasSeenSpotlightTour(), false);
    markSpotlightTourSeen();
    assert.equal(hasSeenSpotlightTour(), true);

    assert.equal(hasClearedBotMode('1v1'), false);
    assert.equal(hasClearedBotMode('2v2'), false);
    assert.equal(hasClearedBotMode('3v3'), false);

    markBotModeCleared('1v1', true);
    assert.equal(hasClearedBotMode('1v1'), true);
    assert.equal(hasClearedBotMode('2v2'), false);
    assert.equal(hasClearedBotMode('3v3'), false);

    markBotModeCleared('3v3', false);
    assert.equal(hasClearedBotMode('3v3'), true);

    assert.equal(hasSeenMapCombatGuide('2v2'), false);
    markMapCombatGuideSeen('2v2');
    assert.equal(hasSeenMapCombatGuide('2v2'), true);
    assert.equal(hasSeenMapCombatGuide('1v1'), false);
    // The tower arena and the five-a-side map teach different keys: one read does not count for the other.
    markMapCombatGuideSeen('arena3v3');
    assert.equal(hasSeenMapCombatGuide('arena3v3'), true);
    assert.equal(hasSeenMapCombatGuide('3v3'), false);

    resetAllOnboardingProgress();
    assert.equal(hasSeenSpotlightTour(), false);
    assert.equal(hasClearedBotMode('1v1'), false);
    assert.equal(hasSeenMapCombatGuide('2v2'), false);
  });

  it('auto-triggers Lobby, Ranked, Modes, and Fighters guides ONLY for first-time IP logins', () => {
    // Before IP check resolves -> never flash prematurely
    assert.equal(shouldAutoTriggerFirstIpGuide('LOBBY'), false);

    // Case 1: Brand new IP -> auto-triggers Lobby + Ranked + Modes + Fighters once each
    applyServerIpOnboardingStatus({
      isFirstTimeIp: true,
      seenScopes: [],
      botClearedBuckets: [],
    });
    assert.equal(shouldAutoTriggerFirstIpGuide('LOBBY'), true);
    assert.equal(shouldAutoTriggerFirstIpGuide('RANKED'), true);
    assert.equal(shouldAutoTriggerFirstIpGuide('MODES'), true);
    assert.equal(shouldAutoTriggerFirstIpGuide('FIGHTERS'), true);

    markSubpageTourSeen('LOBBY');
    assert.equal(shouldAutoTriggerFirstIpGuide('LOBBY'), false);
    assert.equal(shouldAutoTriggerFirstIpGuide('RANKED'), true);

    markSubpageTourSeen('RANKED');
    assert.equal(shouldAutoTriggerFirstIpGuide('RANKED'), false);

    // Case 2: Subsequent login/reload from the same IP -> server returns isFirstTimeIp=false
    resetAllOnboardingProgress();
    applyServerIpOnboardingStatus({
      isFirstTimeIp: false,
      seenScopes: ['LOBBY'],
      botClearedBuckets: ['3v3'],
    });
    assert.equal(shouldAutoTriggerFirstIpGuide('LOBBY'), false);
    assert.equal(shouldAutoTriggerFirstIpGuide('RANKED'), false);
    assert.equal(shouldAutoTriggerFirstIpGuide('MODES'), false);
    assert.equal(shouldAutoTriggerFirstIpGuide('FIGHTERS'), false);
    assert.equal(hasClearedBotMode('3v3'), true);
  });

  it('tracks hasCompletedAnyBotWarmup across 1v1 warmup unlock and reset', () => {
    assert.equal(hasCompletedAnyBotWarmup(), false);
    markBotModeCleared('1v1', true);
    assert.equal(hasCompletedAnyBotWarmup(), true);

    resetAllOnboardingProgress();
    assert.equal(hasCompletedAnyBotWarmup(), false);

    markBotModeCleared('3v3', false);
    assert.equal(hasCompletedAnyBotWarmup(), true);
  });
});
