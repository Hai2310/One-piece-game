import { ASSETS } from './assetsManifest';
import type {
  CharacterId,
  CharacterSpec,
  CharactersData,
  CombosData,
  ConditionalSkillId,
  Gear4SubMode,
  SkillSlot,
  SkillSpec,
} from './types';
import { ALL_FIGHTER_IDS, FIGHTER_CATALOG } from '../../shared/economyCatalog';

import charactersJson from '../../public/assets/aistudio/characters_f5c27c9a.json';
import combosJson from '../../public/assets/aistudio/combos_and_inputs_98e7473a.json';

/**
 * Form-specific 6th signature skill (S + I, Normal Cooldown Breaker) across all 14 transformations.
 */
const FORM_SI_SKILLS: Record<string, SkillSpec> = {
  // Luffy (5 forms)
  luffy_base: {
    name: 'Gomu Gomu no Stamp',
    damage: 98,
    range: 9.5,
    knockback: 18,
    cd: 4.5,
    rageCost: 0,
    tier: 'normal',
    guardBreak: true,
    type: 'stretch_kick_breaker',
  },
  luffy_gear2: {
    name: 'Jet Whip Sweep 360°',
    damage: 132,
    range: 11.5,
    cd: 4.2,
    rageCost: 0,
    tier: 'normal',
    spin: true,
    type: 'instant_wide_sweep',
  },
  luffy_gear3: {
    name: 'Gomu Gomu no Gigant Rifle',
    damage: 198,
    range: 10.5,
    knockback: 26,
    guardBreak: true,
    hakiLightning: true,
    cd: 6.0,
    rageCost: 0,
    tier: 'normal',
    type: 'giant_corkscrew_punch',
  },
  luffy_gear4: {
    name: 'Gomu Gomu no Culverin',
    damage: 195,
    range: 16.0,
    homing: true,
    cd: 5.0,
    rageCost: 0,
    tier: 'normal',
    type: 'compressed_blast',
  },
  luffy_gear5: {
    name: 'Gomu Gomu no Gigant Stomp',
    damage: 275,
    aoeRadius: 9.5,
    guardBreak: true,
    hakiLightning: true,
    cd: 5.8,
    rageCost: 0,
    tier: 'normal',
    type: 'giant_ground_slam',
  },

  // Zoro (3 forms)
  zoro_base: {
    name: 'Rashomon (Cross Wind Slash)',
    damage: 128,
    range: 13.0,
    cd: 4.5,
    rageCost: 0,
    tier: 'normal',
    type: 'double_crescent_wave',
  },
  zoro_asura: {
    name: 'Asura: Kirigetsu (Blink Counter)',
    damage: 195,
    aoeRadius: 7.5,
    cd: 5.0,
    rageCost: 0,
    tier: 'normal',
    type: 'nine_blade_counter_slash',
  },
  zoro_koh: {
    name: 'En-Oo Santoryu: Purgatory',
    damage: 265,
    aoeRadius: 8.5,
    hakiLightning: true,
    guardBreak: true,
    cd: 5.8,
    rageCost: 0,
    tier: 'normal',
    type: 'conqueror_ground_eruption',
  },

  // Sanji (3 forms)
  sanji_base: {
    name: 'Collier Hook Sweep',
    damage: 112,
    range: 8.5,
    guardBreak: true,
    cd: 4.2,
    rageCost: 0,
    tier: 'normal',
    type: 'high_neck_kick_launcher',
  },
  sanji_diable: {
    name: 'Diable: Sky-Walk Dive Kick',
    damage: 178,
    range: 14.0,
    burn: true,
    cd: 4.8,
    rageCost: 0,
    tier: 'normal',
    type: 'fire_wave_kick',
  },
  sanji_ifrit: {
    name: 'Ifrit: Basse Côte Blitz',
    damage: 242,
    hits: 8,
    burn: true,
    hakiLightning: true,
    cd: 5.2,
    rageCost: 0,
    tier: 'normal',
    type: 'blue_plasma_dash_flurry',
  },

  // Kaido (3 forms)
  kaido_base: {
    name: 'Warai Jogo (Anchor Slam)',
    damage: 150,
    range: 12.0,
    guardBreak: true,
    hakiLightning: true,
    cd: 5.0,
    rageCost: 0,
    tier: 'normal',
    type: 'wild_kanabo_counter_slam',
  },
  kaido_hybrid: {
    name: 'Gundari: Meteor Shower',
    damage: 225,
    hits: 6,
    aoeRadius: 8.2,
    hakiLightning: true,
    cd: 5.6,
    rageCost: 0,
    tier: 'normal',
    type: 'conqueror_ground_slam_flurry',
  },
  kaido_dragon: {
    name: 'Tatsumaki Kaifu Slash',
    damage: 252,
    range: 17.5,
    guardBreak: true,
    hakiLightning: true,
    cd: 5.2,
    rageCost: 0,
    tier: 'normal',
    type: 'dragon_wind_scythes',
  },
  kaido_flamedragon: {
    name: 'Kaen Daiko: Magma Tail Sweep',
    damage: 268,
    aoeRadius: 9.8,
    burn: true,
    guardBreak: true,
    cd: 5.8,
    rageCost: 0,
    tier: 'normal',
    type: 'lava_tail_whirlwind',
  },
};

/**
 * Character Conditional Skills:
 * - Y_awakened: Unlocked when HP <= 35% ("THỨC TỈNH"), costs 1 Rage Bar (100)
 * - P_desperation: Unlocked when HP <= 15% ("ĐƯỜNG CÙNG"), costs 0 Rage, usable 1x per match!
 * - F_finisher: Unlocked when Combo >= 20 Hits, costs 0 Rage, explosive combo ender!
 */
const CHARACTER_CONDITIONAL_SKILLS: Partial<
  Record<CharacterId, Record<ConditionalSkillId, SkillSpec>>
> = {
  luffy: {
    Y_awakened: {
      name: 'Gomu Gomu no Red Roc Overdrive',
      damage: 285,
      range: 11.5,
      knockback: 28,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_giant_fire_punch',
    },
    P_desperation: {
      name: 'Gomu Gomu no Storm Vortex',
      damage: 440,
      hits: 14,
      aoeRadius: 12.5,
      knockback: 34,
      guardBreak: true,
      hakiLightning: true,
      spin: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_elastic_cyclone',
    },
    F_finisher: {
      name: 'Gomu Gomu no Twin Elephant Smash',
      damage: 245,
      range: 10.5,
      knockback: 30,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_twin_hammer',
    },
  },
  zoro: {
    Y_awakened: {
      name: 'King of Hell: Dragon Damnation',
      damage: 305,
      range: 12.5,
      knockback: 29,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_triple_dragon_slash',
    },
    P_desperation: {
      name: 'Asura: Hundred-Slash Maelstrom',
      damage: 455,
      hits: 12,
      aoeRadius: 11.5,
      knockback: 35,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_hundred_slash',
    },
    F_finisher: {
      name: 'Santoryu Ogi: Cross Execution',
      damage: 255,
      range: 10.0,
      knockback: 30,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_cross_slash',
    },
  },
  sanji: {
    Y_awakened: {
      name: 'Ifrit Jambe: Hell Memories Blaze',
      damage: 290,
      range: 11.0,
      knockback: 27,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_blue_flame_burst',
    },
    P_desperation: {
      name: 'Boeuf Burst: Lightning Flame Cage',
      damage: 435,
      hits: 10,
      aoeRadius: 11.0,
      knockback: 33,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_lightning_cage',
    },
    F_finisher: {
      name: 'Concassé Meteor Drop',
      damage: 240,
      range: 9.5,
      knockback: 29,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_meteor_kick',
    },
  },
  kaido: {
    Y_awakened: {
      name: 'Destroyer of Death: Thunder Bagua',
      damage: 325,
      range: 12.5,
      knockback: 32,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_thunder_bagua',
    },
    P_desperation: {
      name: 'Ocean Sovereign: Cataclysm Surge',
      damage: 470,
      hits: 10,
      aoeRadius: 13.5,
      knockback: 36,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_tsunami_dragon',
    },
    F_finisher: {
      name: 'Ragnaraku Skull Crusher',
      damage: 265,
      range: 10.5,
      knockback: 32,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_kanabo_slam',
    },
  },
};

function getConditionalSkillsForFighter(
  charId: CharacterId
): Record<ConditionalSkillId, SkillSpec> {
  const preset = CHARACTER_CONDITIONAL_SKILLS[charId];
  if (preset) {
    return JSON.parse(JSON.stringify(preset));
  }
  const entry = FIGHTER_CATALOG[charId] ?? FIGHTER_CATALOG.luffy;
  return {
    Y_awakened: {
      name: `${entry.commercialName}: ${entry.signatureMoves.awakenName} Surge`,
      damage: 295,
      range: 12.0,
      knockback: 28,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_conqueror_burst',
    },
    P_desperation: {
      name: `${entry.commercialName}: Final ${entry.signatureMoves.ultimate}`,
      damage: 450,
      hits: 10,
      aoeRadius: 12.0,
      knockback: 34,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_cataclysm',
    },
    F_finisher: {
      name: `${entry.commercialName}: Execution Finisher`,
      damage: 250,
      range: 10.5,
      knockback: 30,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_slam',
    },
  };
}

/**
 * Distinct Gear 4 Boundman vs. Snakeman full 7-skill movesets when toggling [R]!
 */
const GEAR4_SUBMODE_SKILLS: Record<Gear4SubMode, Record<SkillSlot, SkillSpec>> = {
  boundman: {
    U_neutral: {
      name: 'Kong Organ Gatling EX',
      damage: 245,
      range: 12.5,
      hits: 40,
      guardBreak: true,
      cd: 3.5,
      rageCost: 100,
      tier: 'ex',
      type: 'gatling_storm_ex',
    },
    W_U: {
      name: 'Rhino Schneider',
      damage: 180,
      knockback: 28.0,
      cd: 4.4,
      rageCost: 0,
      tier: 'normal',
      type: 'elastic_dropkick_dash',
    },
    S_U: {
      name: 'Leo Bazooka',
      damage: 215,
      knockback: 32.0,
      guardBreak: true,
      cd: 5.4,
      rageCost: 0,
      tier: 'normal',
      type: 'double_palm_combo_ender',
    },
    I_neutral: {
      name: 'Twin Kong Hammer',
      damage: 295,
      hits: 6,
      cd: 5.5,
      rageCost: 200,
      tier: 'super',
      guardBreak: true,
      hakiLightning: true,
      type: 'twin_twist_hammer_super',
    },
    W_I: {
      name: 'Over Kong Gun',
      damage: 285,
      hakiLightning: true,
      guardBreak: true,
      cd: 6.0,
      rageCost: 200,
      tier: 'super',
      type: 'conqueror_ground_slam',
    },
    S_I: {
      name: 'Culverin Cannon',
      damage: 190,
      range: 15.5,
      cd: 4.8,
      rageCost: 0,
      tier: 'normal',
      type: 'cannon_punch_wave',
    },
    O_ult: {
      name: 'Gomu Gomu no King Kong Gun',
      damage: 445,
      cost: 100,
      rageCost: 300,
      tier: 'ultimate',
      aoeRadius: 11.5,
      type: 'island_scale_ult',
    },
  },
  snakeman: {
    U_neutral: {
      name: 'Gomu Gomu no Black Mamba',
      damage: 245,
      range: 14.0,
      hits: 36,
      homing: true,
      aoeRadius: 4.8,
      cd: 3.2,
      rageCost: 100,
      tier: 'ex',
      type: 'black_mamba_sky_rain',
    },
    W_U: {
      name: 'Jetonomi Speed Blitz',
      damage: 182,
      range: 16.0,
      cd: 3.4,
      rageCost: 0,
      tier: 'normal',
      type: 'teleport_strike_dash',
    },
    S_U: {
      name: 'Jet Culverin Fang',
      damage: 205,
      range: 16.5,
      homing: true,
      cd: 4.5,
      rageCost: 0,
      tier: 'normal',
      type: 'python_homing_wave',
    },
    I_neutral: {
      name: 'Gomu Gomu no Hydra',
      damage: 298,
      hits: 18,
      hakiLightning: true,
      cd: 5.5,
      rageCost: 200,
      tier: 'super',
      type: 'python_triple_homing',
    },
    W_I: {
      name: 'Python Twin Fang',
      damage: 272,
      homing: true,
      hakiLightning: true,
      cd: 5.8,
      rageCost: 200,
      tier: 'super',
      type: 'conqueror_dash_punch',
    },
    S_I: {
      name: 'Snakeman Counter Coil',
      damage: 188,
      range: 14.0,
      cd: 4.2,
      rageCost: 0,
      tier: 'normal',
      type: 'anti_air_launcher',
    },
    O_ult: {
      name: 'Gomu Gomu no King Cobra',
      damage: 435,
      cost: 100,
      rageCost: 300,
      tier: 'ultimate',
      hakiLightning: true,
      type: 'cinematic_ult',
    },
  },
};

function assignTierAndRageCost(charId: CharacterId, formId: string, slot: SkillSlot, sk: SkillSpec): void {
  if (slot === 'W_U' || slot === 'S_U' || slot === 'S_I') {
    sk.tier = 'normal';
    sk.rageCost = 0;
    sk.cd = sk.cd ? Math.max(3.0, Math.min(6.0, sk.cd)) : 4.2;
    if (charId === 'luffy') {
      if (formId === 'luffy_base' && slot === 'W_U') {
        sk.name = 'Gomu Gomu no Rocket';
        sk.type = 'elastic_rocket_dash';
      } else if (formId === 'luffy_base' && slot === 'S_U') {
        sk.name = 'Gomu Gomu no Whip 360°';
        sk.spin = true;
        sk.type = 'elastic_whip_360';
      } else if (formId === 'luffy_gear2' && slot === 'W_U') {
        sk.name = 'Soru Jet Bullet';
        sk.type = 'soru_teleport_strike';
      } else if (formId === 'luffy_gear2' && slot === 'S_U') {
        sk.name = 'Gomu Gomu no Jet Stamp';
        sk.type = 'jet_aerial_stamp';
      } else if (formId === 'luffy_gear3' && slot === 'W_U') {
        // Gear 3 signature Bone-Balloon thumb-blow Elephant Gun on W+U (0 Rage)!
        sk.name = 'Gomu Gomu no Elephant Gun';
        sk.damage = 192;
        sk.range = 12.0;
        sk.knockback = 28.0;
        sk.guardBreak = true;
        sk.hakiLightning = true;
        sk.type = 'gear3_elephant_gun';
      } else if (formId === 'luffy_gear3' && slot === 'S_U') {
        // Gear 3 signature Colossal Sky-High Foot Stomp!
        sk.name = 'Gomu Gomu no Gigant Axe';
        sk.damage = 188;
        sk.aoeRadius = 8.5;
        sk.guardBreak = true;
        sk.hakiLightning = true;
        sk.type = 'gear3_gigant_axe';
      } else if (formId === 'luffy_gear3' && slot === 'S_I') {
        sk.name = 'Gomu Gomu no Gigant Rifle';
        sk.type = 'gear3_gigant_rifle';
      } else if (formId === 'luffy_gear5' && slot === 'S_I') {
        sk.name = 'Gomu Gomu no Gigant Stomp';
        sk.type = 'nika_gigant_stomp';
      }
    }
  } else if (slot === 'U_neutral') {
    sk.tier = 'ex';
    sk.rageCost = 100;
    sk.cd = 3.2;
    if (charId === 'luffy') {
      sk.hits = 40;
      sk.range = Math.max(sk.range ?? 11.5, 11.5);
      sk.damage = Math.max(sk.damage, 215 + (formId === 'luffy_gear5' ? 75 : 0));
      if (formId === 'luffy_base') {
        sk.name = 'Gomu Gomu no Gatling EX';
        sk.type = 'gatling_storm_ex';
      } else if (formId === 'luffy_gear2') {
        sk.name = 'Gomu Gomu no Jet Gatling EX';
        sk.type = 'gatling_storm_ex';
      } else if (formId === 'luffy_gear3') {
        sk.name = 'Gomu Gomu no Elephant Gatling EX';
        sk.damage = 265;
        sk.guardBreak = true;
        sk.hakiLightning = true;
        sk.type = 'gear3_elephant_gatling_ex';
      } else if (formId === 'luffy_gear5') {
        sk.name = 'Gomu Gomu no Dawn Gatling EX';
        sk.type = 'gatling_storm_ex';
      }
    }
  } else if (slot === 'I_neutral' || slot === 'W_I') {
    sk.tier = 'super';
    sk.rageCost = 200;
    sk.cd = 5.0;
    sk.damage = Math.max(sk.damage, 250);
    sk.guardBreak = true;
    if (charId === 'luffy') {
      if (formId === 'luffy_base' && slot === 'I_neutral') {
        sk.name = 'Gomu Gomu no Bazooka';
        sk.knockback = 30.0;
        sk.type = 'twin_bazooka_palms';
      } else if (formId === 'luffy_base' && slot === 'W_I') {
        sk.name = 'Gomu Gomu no Rifle';
        sk.knockback = 26.0;
        sk.type = 'corkscrew_rifle_punch';
      } else if (formId === 'luffy_gear2' && slot === 'I_neutral') {
        sk.name = 'Gomu Gomu no Twin Jet Pistol';
        sk.type = 'twin_jet_sonic_pistols';
      } else if (formId === 'luffy_gear2' && slot === 'W_I') {
        sk.name = 'Gomu Gomu no Red Hawk';
        sk.burn = true;
        sk.hakiLightning = true;
        sk.type = 'red_hawk_fire_tunnel';
      } else if (formId === 'luffy_gear3' && slot === 'I_neutral') {
        sk.name = 'Gomu Gomu no Grizzly Magnum';
        sk.damage = 295;
        sk.knockback = 34.0;
        sk.hakiLightning = true;
        sk.type = 'gear3_grizzly_magnum';
      } else if (formId === 'luffy_gear3' && slot === 'W_I') {
        sk.name = 'Gomu Gomu no Thor Elephant Gun';
        sk.damage = 288;
        sk.lightning = true;
        sk.hakiLightning = true;
        sk.type = 'gear3_thor_aerial_slam';
      } else if (formId === 'luffy_gear5' && slot === 'I_neutral') {
        sk.name = 'Gomu Gomu no White Star Gun';
        sk.damage = 315;
        sk.guardBreak = true;
        sk.hakiLightning = true;
        sk.spin = true;
        sk.type = 'white_star_gun_indent';
      } else if (formId === 'luffy_gear5' && slot === 'W_I') {
        sk.name = 'Gomu Gomu no Kaminari';
        sk.lightning = true;
        sk.hakiLightning = true;
        sk.type = 'throw_lightning_bolt';
      }
    }
  } else if (slot === 'O_ult') {
    sk.tier = 'ultimate';
    sk.rageCost = 300;
    sk.cost = 100;
    sk.damage = Math.max(sk.damage, 420);
    if (charId === 'luffy') {
      if (formId === 'luffy_base') {
        sk.name = 'Gomu Gomu no Red Roc';
        sk.burn = true;
        sk.hakiLightning = true;
        sk.type = 'luffy_red_roc_ult';
      } else if (formId === 'luffy_gear2') {
        sk.name = 'Jet Shell & Red Hawk Overdrive';
        sk.hits = 6;
        sk.burn = true;
        sk.hakiLightning = true;
        sk.type = 'luffy_gear2_overdrive_ult';
      } else if (formId === 'luffy_gear3') {
        sk.name = 'Gomu Gomu no Elephant Roc Gatling';
        sk.damage = 520;
        sk.hits = 30;
        sk.range = 13.5;
        sk.aoeRadius = 6.5;
        sk.guardBreak = true;
        sk.hakiLightning = true;
        sk.type = 'gear3_elephant_gatling_ult';
      } else if (formId === 'luffy_gear5') {
        sk.name = 'Gomu Gomu no Bajrang Gun';
        sk.damage = 510;
        sk.range = 17.0;
        sk.aoeRadius = 10.0;
        sk.guardBreak = true;
        sk.hakiLightning = true;
        sk.type = 'luffy_bajrang_ult';
      }
    }
  }
}

function buildWhitebeardMarcoDoffySpec(fid: 'whitebeard_quake' | 'marco_phoenix' | 'doflamingo_string'): CharacterSpec {
  const entry = FIGHTER_CATALOG[fid];
  const portrait = (ASSETS.portraits as Record<string, string>)[fid] ?? ASSETS.portraits.luffy;
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));

  if (fid === 'whitebeard_quake') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 110, speed: baseSpeed, jump: 15.2, weight: 1.45 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'whitebeard_quake_base',
          name: 'Bố Già Râu Trắng · Đại Đao Bisento',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.04, speed: 1.0, armor: 0.16, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Kaishin: Hải Chấn Nứt Không Gian EX', damage: 240, range: 14.5, hits: 6, cd: 3.3, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'quake_shockwave_ex' },
            W_U: { name: 'Murakumogiri Quake Charge', damage: 165, range: 13.5, knockback: 22, cd: 3.9, rageCost: 0, tier: 'normal', type: 'thunder_bagua_blitz' },
            S_U: { name: 'Gura Crescent Sweep 360°', damage: 172, aoeRadius: 8.5, knockback: 24, cd: 4.4, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Bisento Murakumogiri Quake Cleave', damage: 292, range: 15.0, knockback: 30, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Kabutowari: Cú Đấm Nghiền Sọ', damage: 302, aoeRadius: 9.8, knockback: 32, guardBreak: true, hakiLightning: true, cd: 5.2, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Gura Air-Crack Breaker', damage: 185, range: 12.0, guardBreak: true, cd: 4.5, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Kaishin: Nứt Vỡ Không Gian', damage: 465, aoeRadius: 13.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'whitebeard_kaishin_ult' },
          },
        },
        {
          tier: 1,
          id: 'whitebeard_quake_gura',
          name: 'Hải Chấn Đôi · Song Cầu Gura Gura',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.24, speed: 1.12, armor: 0.28, scale: 1.05 },
          skills: {
            U_neutral: { name: 'Song Cầu Chấn Động Liên Hoàn EX', damage: 270, range: 15.5, hits: 10, cd: 3.1, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Gura Flash Leap Slam', damage: 192, range: 15.0, knockback: 25, cd: 3.6, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Tsunami Ring Counter', damage: 202, aoeRadius: 9.5, knockback: 26, cd: 4.2, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Kinh Thiên Động Địa Trảm', damage: 325, range: 16.0, knockback: 34, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Sóng Thần Địa Chấn Đôi', damage: 335, aoeRadius: 11.0, knockback: 35, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Hải Chấn Phá Khiên Tối Thượng', damage: 222, aoeRadius: 9.0, guardBreak: true, hakiLightning: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Seaquake Tsunami: Sóng Thần Marineford', damage: 500, aoeRadius: 14.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'whitebeard_tsunami_ult' },
          },
        },
        {
          tier: 2,
          id: 'whitebeard_quake_prime',
          name: 'Thời Hoàng Kim · Bá Vương Nứt Biển',
          hotkey: '3',
          hakiCost: 80,
          drainPerSec: 1.9,
          multipliers: { damage: 1.44, speed: 1.2, armor: 0.36, scale: 1.08 },
          skills: {
            U_neutral: { name: 'Bá Vương Gura Barrage EX', damage: 295, range: 16.0, hits: 14, cd: 2.9, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Prime Bisento Sonic Cleave', damage: 215, range: 16.0, knockback: 28, cd: 3.4, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'thunder_bagua_blitz' },
            S_U: { name: 'Quake Dome Shatter', damage: 220, aoeRadius: 10.5, knockback: 28, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Divine Bisento: Heaven Split', damage: 350, range: 17.0, knockback: 36, guardBreak: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Tectonic Cataclysm Crush', damage: 365, aoeRadius: 12.0, knockback: 38, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Conqueror Quake Stomp', damage: 245, aoeRadius: 9.8, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Shima Yurashi: Đại Địa Chấn Nghiêng Đảo', damage: 535, aoeRadius: 15.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'whitebeard_shima_yurashi_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'marco_phoenix') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 120, speed: baseSpeed, jump: 18.0, weight: 0.96 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'marco_phoenix_base',
          name: 'Đội Trưởng Đội 1 · Lửa Xanh Phượng Hoàng',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.0, speed: 1.06, armor: 0.1, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Bluebird Phoenix Charge EX', damage: 228, range: 14.0, hits: 10, cd: 3.0, rageCost: 100, tier: 'ex', burn: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Phoenix Flash Talon', damage: 154, range: 14.5, knockback: 18, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Blue Flame Wing Sweep', damage: 162, aoeRadius: 8.0, knockback: 20, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Phoenix Brand Shockwave', damage: 282, range: 15.0, knockback: 28, guardBreak: true, burn: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Crane Talon Aerial Dive', damage: 288, aoeRadius: 9.2, knockback: 30, guardBreak: true, burn: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Onglaze Feather Breaker', damage: 178, range: 12.0, guardBreak: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Bluebird: Hỏa Cước Xuyên Phá', damage: 450, aoeRadius: 12.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'marco_bluebird_ult' },
          },
        },
        {
          tier: 1,
          id: 'marco_phoenix_hybrid',
          name: 'Bán Hóa Phượng Hoàng · Đôi Cánh Lửa Xanh',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.3,
          multipliers: { damage: 1.22, speed: 1.22, armor: 0.2, scale: 1.03 },
          skills: {
            U_neutral: { name: 'Twin Wing Bluebird Barrage EX', damage: 260, range: 15.0, hits: 14, cd: 2.8, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Sky-Soar Talon Blitz', damage: 185, range: 16.0, knockback: 22, cd: 3.2, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Healing Flame Whirlwind', damage: 192, aoeRadius: 9.0, knockback: 24, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Hoou-in: Dấu Ấn Phượng Hoàng', damage: 315, range: 16.0, knockback: 32, guardBreak: true, burn: true, hakiLightning: true, cd: 4.5, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Blue Pyre Meteor Kick', damage: 322, aoeRadius: 10.5, knockback: 34, guardBreak: true, burn: true, hakiLightning: true, cd: 4.7, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Azure Wing Guard Crush', damage: 215, aoeRadius: 8.5, guardBreak: true, burn: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Phoenix Brand: Xung Chấn Lửa Xanh', damage: 485, aoeRadius: 13.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'marco_brand_ult' },
          },
        },
        {
          tier: 2,
          id: 'marco_phoenix_immortal',
          name: 'Thần Điểu Bất Tử · Tái Sinh Lửa Xanh',
          hotkey: '3',
          hakiCost: 80,
          drainPerSec: 1.7,
          multipliers: { damage: 1.4, speed: 1.32, armor: 0.3, scale: 1.06 },
          skills: {
            U_neutral: { name: 'Immortal Talon Storm EX', damage: 286, range: 16.0, hits: 18, cd: 2.7, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Supersonic Blue Phoenix Warp', damage: 208, range: 16.5, knockback: 24, cd: 3.1, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Nashimukaze Wing Tempest', damage: 216, aoeRadius: 9.8, knockback: 26, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Solar Azure Flare Kick', damage: 342, range: 17.0, knockback: 34, guardBreak: true, burn: true, hakiLightning: true, cd: 4.3, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Heavenly Rebirth Descent', damage: 350, aoeRadius: 11.5, knockback: 36, guardBreak: true, burn: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Eternal Cyan Feather Impact', damage: 238, aoeRadius: 9.5, guardBreak: true, burn: true, cd: 4.0, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Immortal Blue Phoenix: Rebirth Nova', damage: 515, aoeRadius: 14.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'marco_rebirth_ult' },
          },
        },
      ],
    };
  }

  // Doflamingo (3 forms)
  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: { hp: entry.combatStats.baseHp, stamina: 115, speed: baseSpeed, jump: 17.5, weight: 1.0 },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'doflamingo_string_base',
        name: 'Thiên Dạ Xoa · Trái Ito Ito no Mi',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.02, speed: 1.05, armor: 0.08, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Goshikito (Ngũ Sắc Tơ) EX', damage: 235, range: 14.0, hits: 10, cd: 3.1, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Sky-String Spider Leap', damage: 158, range: 14.5, knockback: 19, cd: 3.6, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
          S_U: { name: 'Tamaito (Đạn Tơ Xoáy)', damage: 164, aoeRadius: 8.2, knockback: 22, cd: 4.2, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Overheat Flame Whip String', damage: 288, range: 16.0, knockback: 28, guardBreak: true, burn: true, hakiLightning: true, cd: 4.9, rageCost: 200, tier: 'super', type: 'fire_beam' },
          W_I: { name: 'Athlete & Parasite Marionette', damage: 294, aoeRadius: 9.5, knockback: 30, guardBreak: true, hakiLightning: true, cd: 5.1, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Fulbright Thread Piercer', damage: 182, range: 13.0, guardBreak: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Overheat: Roi Tơ Siêu Nhiệt', damage: 455, aoeRadius: 12.8, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'doffy_overheat_ult' },
        },
      },
      {
        tier: 1,
        id: 'doflamingo_string_birdcage',
        name: 'Lồng Chim Tử Thần · Torikago',
        hotkey: '2',
        hakiCost: 45,
        drainPerSec: 1.4,
        multipliers: { damage: 1.24, speed: 1.18, armor: 0.18, scale: 1.03 },
        skills: {
          U_neutral: { name: 'Black Knight String Flurry EX', damage: 266, range: 15.0, hits: 16, cd: 2.9, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Kumo no Sugaki Flash Cut', damage: 188, range: 16.0, knockback: 22, cd: 3.3, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Flap Thread Razor Cage', damage: 196, aoeRadius: 9.2, knockback: 25, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Ever White: Đồng Hóa Đấu Trường', damage: 320, range: 16.5, knockback: 32, guardBreak: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Break White: Sóng Tơ Khổng Lồ', damage: 328, aoeRadius: 10.8, knockback: 34, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Off White String Trap', damage: 218, aoeRadius: 8.8, guardBreak: true, hakiLightning: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Torikago: Lồng Chim Tử Thần', damage: 492, aoeRadius: 14.0, cost: 100, rageCost: 300, tier: 'ultimate', hakiLightning: true, type: 'doffy_birdcage_ult' },
        },
      },
      {
        tier: 2,
        id: 'doflamingo_string_awakened',
        name: 'Thức Tỉnh Ito Ito · 16 Mũi Thần Thánh',
        hotkey: '3',
        hakiCost: 85,
        drainPerSec: 1.8,
        multipliers: { damage: 1.42, speed: 1.28, armor: 0.28, scale: 1.06 },
        skills: {
          U_neutral: { name: 'Billow White Storm Barrage EX', damage: 292, range: 16.0, hits: 20, cd: 2.7, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Awakened Goshikito Blitz', damage: 212, range: 16.5, knockback: 26, cd: 3.1, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'thunder_bagua_blitz' },
          S_U: { name: 'Parasite Tornado Cut', damage: 220, aoeRadius: 10.0, knockback: 27, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Thousand Arrows: Flap Thread', damage: 346, range: 17.0, knockback: 35, guardBreak: true, hakiLightning: true, cd: 4.4, rageCost: 200, tier: 'super', type: 'dragon_slash' },
          W_I: { name: 'Ever White Abyss Crush', damage: 358, aoeRadius: 11.8, knockback: 36, guardBreak: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Heavenly Demon String Shatter', damage: 240, aoeRadius: 9.5, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'God Thread: 16 Mũi Tơ Thần Thánh', damage: 525, hits: 16, aoeRadius: 15.0, cost: 100, rageCost: 300, tier: 'ultimate', hakiLightning: true, type: 'doffy_god_thread_ult' },
        },
      },
    ],
  };
}

function buildLokiSpec(): CharacterSpec {
  const entry = FIGHTER_CATALOG.loki_elbaf;
  const portrait = ASSETS.portraits.loki_elbaf ?? ASSETS.portraits.luffy;
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));
  return {
    id: 'loki_elbaf',
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: {
      hp: entry.combatStats.baseHp,
      stamina: 120,
      speed: baseSpeed,
      jump: 16.8,
      weight: 1.38,
    },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'loki_elbaf_base',
        name: 'Loki · Búa Ragnir',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.04, speed: 1.02, armor: 0.16, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Ragnir: Liên Hoàn Búa Sấm EX', damage: 238, range: 13.5, hits: 12, cd: 3.1, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Ragnir Boomerang Throw', damage: 162, range: 15.0, knockback: 22, cd: 3.7, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'throw_lightning_bolt' },
          S_U: { name: 'Elbaf Iron Chain Whip', damage: 170, aoeRadius: 8.2, knockback: 22, cd: 4.3, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Ragnir Thunder Maul Rush', damage: 295, range: 15.0, knockback: 30, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'lightning_dash_club' },
          W_I: { name: 'Elbaf Thunder Quake Slam', damage: 306, aoeRadius: 9.8, knockback: 32, guardBreak: true, lightning: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Ragnir Crushing Cleave', damage: 192, range: 12.2, guardBreak: true, lightning: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Yggdrasil Thunder Judgment', damage: 468, aoeRadius: 13.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 1,
        id: 'loki_ragnir_unchained',
        name: 'Giải Ấn Xiềng Xích · Ragnir Thức Tỉnh',
        hotkey: '2',
        hakiCost: 45,
        drainPerSec: 1.3,
        multipliers: { damage: 1.24, speed: 1.14, armor: 0.24, scale: 1.05 },
        skills: {
          U_neutral: { name: 'Ratatoskr Storm Maul EX', damage: 274, range: 15.0, hits: 16, cd: 2.9, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Ratatoskr: Sóc Thần Phóng Lôi', damage: 195, range: 15.8, knockback: 25, cd: 3.4, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'lightning_dash_club' },
          S_U: { name: 'Ragnir Voltaic Cyclone', damage: 204, aoeRadius: 9.5, knockback: 26, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'tornado_launcher' },
          I_neutral: { name: 'Squirrel Fang Thunder Spear', damage: 328, range: 16.5, knockback: 33, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'throw_lightning_bolt' },
          W_I: { name: 'Unchained Elbaf Tempest Quake', damage: 342, aoeRadius: 11.2, knockback: 35, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Hải Lâu Thạch Phá Giáp', damage: 224, aoeRadius: 9.0, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Ratatoskr: Bão Sấm Phán Quyết', damage: 505, aoeRadius: 14.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 2,
        id: 'loki_nidhoggr_hybrid',
        name: 'Dạng Lai Rồng Nidhoggr',
        hotkey: '3',
        hakiCost: 70,
        drainPerSec: 1.6,
        multipliers: { damage: 1.42, speed: 1.24, armor: 0.34, scale: 1.12 },
        skills: {
          U_neutral: { name: 'Nidhoggr Dragon Claw Flurry EX', damage: 302, range: 16.0, hits: 18, cd: 2.7, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Cánh Rồng Bão Sét Đen', damage: 215, range: 16.5, knockback: 28, cd: 3.2, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'tornado_launcher' },
          S_U: { name: 'Nidhoggr Tail Sweep', damage: 224, aoeRadius: 10.6, knockback: 28, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Hắc Lôi Thần Long Kích', damage: 356, range: 17.0, knockback: 36, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.4, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Hybrid Sky Drop Shatter', damage: 368, aoeRadius: 12.0, knockback: 38, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Long Trảo Xé Bầu Trời', damage: 242, aoeRadius: 9.8, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.0, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Nidhoggr Hybrid: Lôi Long Hủy Diệt', damage: 538, aoeRadius: 15.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 3,
        id: 'loki_nidhoggr_dragon',
        name: 'Rồng Thần Thoại Nidhoggr',
        hotkey: '4',
        hakiCost: 95,
        drainPerSec: 2.0,
        multipliers: { damage: 1.62, speed: 1.3, armor: 0.42, scale: 1.5 },
        skills: {
          U_neutral: { name: 'Nidhoggr Celestial Fang Barrage EX', damage: 332, range: 17.5, hits: 22, cd: 2.6, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Nidhoggr Sky Dive Crash', damage: 240, range: 18.0, knockback: 32, cd: 3.1, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'sky_magma_crash' },
          S_U: { name: 'Nidhoggr Wing Hurricane', damage: 248, aoeRadius: 11.8, knockback: 32, cd: 3.6, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'tornado_launcher' },
          I_neutral: { name: 'Nidhoggr: Hơi Thở Rồng Diệt Thế', damage: 392, range: 19.0, knockback: 40, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.2, rageCost: 200, tier: 'super', type: 'giant_magma_beam' },
          W_I: { name: 'Yggdrasil Root Gnaw Cataclysm', damage: 405, aoeRadius: 13.5, knockback: 42, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.5, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Hắc Lôi Long Vương Bùng Nổ', damage: 270, aoeRadius: 10.8, guardBreak: true, lightning: true, hakiLightning: true, cd: 3.9, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Ragnarok: Nidhoggr Nuốt Chửng Hoàng Hôn', damage: 585, aoeRadius: 17.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
    ],
  };
}

function buildCatalogCharacterSpec(fid: CharacterId): CharacterSpec {
  if (fid === 'loki_elbaf') {
    return buildLokiSpec();
  }
  if (fid === 'whitebeard_quake' || fid === 'marco_phoenix' || fid === 'doflamingo_string') {
    return buildWhitebeardMarcoDoffySpec(fid);
  }
  const entry = FIGHTER_CATALOG[fid];
  const isHeavy = entry.visual.rigArchetype === 'kaido';
  const isSwift = entry.visual.rigArchetype === 'sanji';
  const portrait = (ASSETS.portraits as Record<string, string>)[fid] ?? ASSETS.portraits.luffy;
  const isDevilFruit =
    fid === 'robin_bloom' ||
    fid === 'brook_soul' ||
    fid === 'boa_empress' ||
    fid === 'law_surgeon' ||
    fid === 'kizaru_light' ||
    fid === 'akainu_magma' ||
    fid === 'aokiji_frost' ||
    fid === 'bigmom_soul';
  const isFire = fid === 'akainu_magma' || fid === 'bigmom_soul';
  const isLightning =
    fid === 'nami_storm' ||
    fid === 'shanks_crimson' ||
    fid === 'garp_fist' ||
    fid === 'roger_king';

  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: {
      hp: entry.combatStats.baseHp,
      stamina: 105,
      speed: Number((12.2 * entry.combatStats.moveSpeed).toFixed(2)),
      jump: isSwift ? 17.5 : 16.2,
      weight: isHeavy ? 1.35 : 1.0,
    },
    devilFruitWeakness: isDevilFruit,
    forms: [
      {
        tier: 0,
        id: `${fid}_base`,
        name: `${entry.commercialName} (Chuẩn)`,
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: {
          damage: 1.0,
          speed: 1.0,
          armor: isHeavy ? 0.14 : 0.06,
          scale: 1.0,
        },
        skills: {
          U_neutral: {
            name: entry.signatureMoves.ex,
            damage: 225,
            range: 13.0,
            hits: 12,
            cd: 3.2,
            rageCost: 100,
            tier: 'ex',
            burn: isFire,
            lightning: isLightning,
            hakiLightning: isLightning,
            type: 'gatling_storm_ex',
          },
          W_U: {
            name: `${entry.commercialName}: Flash Rush`,
            damage: 148,
            range: 13.5,
            knockback: 18,
            cd: 3.8,
            rageCost: 0,
            tier: 'normal',
            type: 'soru_teleport_strike',
          },
          S_U: {
            name: `${entry.commercialName}: Rising Guard Counter`,
            damage: 156,
            aoeRadius: 7.5,
            knockback: 20,
            cd: 4.4,
            rageCost: 0,
            tier: 'normal',
            spin: true,
            type: 'instant_wide_sweep',
          },
          I_neutral: {
            name: entry.signatureMoves.super1,
            damage: 278,
            range: 14.5,
            knockback: 28,
            guardBreak: true,
            burn: isFire,
            hakiLightning: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_dash_punch',
          },
          W_I: {
            name: entry.signatureMoves.super2,
            damage: 286,
            aoeRadius: 9.2,
            knockback: 30,
            guardBreak: true,
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            cd: 5.2,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_ground_slam',
          },
          S_I: {
            name: `${entry.commercialName}: Heavy Armor Breaker`,
            damage: 175,
            range: 11.5,
            guardBreak: true,
            cd: 4.6,
            rageCost: 0,
            tier: 'normal',
            type: 'heavy_breaker',
          },
          O_ult: {
            name: entry.signatureMoves.ultimate,
            damage: 445,
            aoeRadius: 12.5,
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            type: 'cinematic_ult',
          },
        },
      },
      {
        tier: 1,
        id: `${fid}_awakened`,
        name: entry.signatureMoves.awakenName,
        hotkey: '2',
        hakiCost: 50,
        drainPerSec: 1.4,
        multipliers: {
          damage: 1.24,
          speed: 1.15,
          armor: isHeavy ? 0.28 : 0.18,
          scale: 1.04,
        },
        skills: {
          U_neutral: {
            name: `Awakened ${entry.signatureMoves.ex}`,
            damage: 255,
            range: 14.5,
            hits: 18,
            cd: 3.0,
            rageCost: 100,
            tier: 'ex',
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            type: 'gatling_storm_ex',
          },
          W_U: {
            name: `${entry.commercialName}: Awakened Soru Blitz`,
            damage: 178,
            range: 15.0,
            knockback: 22,
            cd: 3.5,
            rageCost: 0,
            tier: 'normal',
            hakiLightning: true,
            type: 'soru_teleport_strike',
          },
          S_U: {
            name: `${entry.commercialName}: Awakened Tempest Sweep`,
            damage: 188,
            aoeRadius: 8.8,
            knockback: 24,
            cd: 4.2,
            rageCost: 0,
            tier: 'normal',
            spin: true,
            type: 'instant_wide_sweep',
          },
          I_neutral: {
            name: `Overdrive ${entry.signatureMoves.super1}`,
            damage: 308,
            range: 15.5,
            knockback: 32,
            guardBreak: true,
            burn: isFire,
            hakiLightning: true,
            cd: 4.8,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_dash_punch',
          },
          W_I: {
            name: `Overdrive ${entry.signatureMoves.super2}`,
            damage: 316,
            aoeRadius: 10.5,
            knockback: 34,
            guardBreak: true,
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_ground_slam',
          },
          S_I: {
            name: `${entry.signatureMoves.awakenName}: Shatter Impact`,
            damage: 215,
            aoeRadius: 8.5,
            guardBreak: true,
            hakiLightning: true,
            cd: 4.5,
            rageCost: 0,
            tier: 'normal',
            type: 'conqueror_ground_eruption',
          },
          O_ult: {
            name: `${entry.signatureMoves.awakenName}: ${entry.signatureMoves.ultimate}`,
            damage: 495,
            aoeRadius: 14.5,
            hits: 8,
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            type: 'awakened_island_ult',
          },
        },
      },
    ],
  };
}

function enrichCharactersData(raw: CharactersData): CharactersData {
  const cloned: CharactersData = JSON.parse(JSON.stringify(raw));

  // Upgrade Kaido with Full 3D Serpentine Azure Dragon Form (`kaido_dragon`) before `kaido_flamedragon`!
  const kaidoSpec = cloned.characters.find((c) => c.id === 'kaido');
  if (kaidoSpec && !kaidoSpec.forms.some((f) => f.id === 'kaido_dragon')) {
    const flameIdx = kaidoSpec.forms.findIndex((f) => f.id === 'kaido_flamedragon');
    const azureDragonForm = {
      tier: 2,
      id: 'kaido_dragon',
      name: 'Uo Uo no Mi: Full 3D Azure Dragon',
      hotkey: '3',
      hakiCost: 70,
      drainPerSec: 1.6,
      multipliers: {
        damage: 1.32,
        speed: 1.18,
        armor: 0.34,
        scale: 1.08,
      },
      skills: {
        U_neutral: {
          name: 'Bolo Breath Thermal Beam EX',
          damage: 268,
          range: 20.0,
          burn: true,
          guardBreak: true,
          cd: 3.4,
          rageCost: 100,
          tier: 'ex' as const,
          type: 'bolo_breath_beam',
        },
        W_U: {
          name: 'Azure Dragon Sky Swoop',
          damage: 195,
          range: 16.5,
          knockback: 26,
          cd: 4.0,
          rageCost: 0,
          tier: 'normal' as const,
          type: 'dragon_swoop_dash',
        },
        S_U: {
          name: 'Homuragumo Coiling Barrier',
          damage: 188,
          aoeRadius: 9.0,
          knockback: 24,
          burn: true,
          cd: 4.5,
          rageCost: 0,
          tier: 'normal' as const,
          spin: true,
          type: 'instant_wide_sweep',
        },
        I_neutral: {
          name: 'Kaifu Wind Scythe Storm',
          damage: 305,
          range: 18.5,
          hits: 10,
          guardBreak: true,
          hakiLightning: true,
          cd: 5.0,
          rageCost: 200,
          tier: 'super' as const,
          type: 'double_crescent_wave',
        },
        W_I: {
          name: 'Tatsumaki Demolition Twister',
          damage: 312,
          aoeRadius: 11.0,
          knockback: 34,
          guardBreak: true,
          hakiLightning: true,
          cd: 5.2,
          rageCost: 200,
          tier: 'super' as const,
          type: 'conqueror_ground_slam',
        },
        S_I: FORM_SI_SKILLS.kaido_dragon,
        O_ult: {
          name: 'Tatsumaki Kaifu & Bolo Breath Cataclysm',
          damage: 475,
          aoeRadius: 14.5,
          burn: true,
          hakiLightning: true,
          cost: 100,
          rageCost: 300,
          tier: 'ultimate' as const,
          type: 'island_scale_ult',
        },
      },
    };
    if (flameIdx >= 0) {
      kaidoSpec.forms.splice(flameIdx, 0, azureDragonForm);
    } else {
      kaidoSpec.forms.push(azureDragonForm);
    }
    kaidoSpec.forms.forEach((f, idx) => {
      f.tier = idx;
      f.hotkey = String(idx + 1);
    });
  }

  // Append all 16 additional Grand Sea Clash fighters from FIGHTER_CATALOG!
  for (const fid of ALL_FIGHTER_IDS) {
    if (!cloned.characters.some((c) => c.id === fid)) {
      cloned.characters.push(buildCatalogCharacterSpec(fid));
    }
  }

  for (const char of cloned.characters) {
    for (const form of char.forms) {
      if (!form.skills.S_I) {
        form.skills.S_I = FORM_SI_SKILLS[form.id] ?? {
          name: `${form.name} Breaker`,
          damage: 145,
          cd: 4.8,
          rageCost: 0,
          tier: 'normal',
          guardBreak: true,
          type: 'heavy_breaker',
        };
      }
      (Object.keys(form.skills) as SkillSlot[]).forEach((slot) => {
        assignTierAndRageCost(char.id, form.id, slot, form.skills[slot]);
      });
      if (form.id === 'luffy_gear4') {
        form.subModeSkills = {
          boundman: JSON.parse(JSON.stringify(GEAR4_SUBMODE_SKILLS.boundman)),
          snakeman: JSON.parse(JSON.stringify(GEAR4_SUBMODE_SKILLS.snakeman)),
        };
      }
      form.conditionalSkills = getConditionalSkillsForFighter(char.id);
    }
  }
  return cloned;
}

function enrichCombosData(raw: CombosData): CombosData {
  const cloned: CombosData = JSON.parse(JSON.stringify(raw));
  const extraCombos = [
    {
      sequence: 'J -> J -> J -> J',
      name: '4-Hit Anime Rush Finisher',
      effect: 'Extended 4-strike anime combo ending in explosive knockback (+6 Rage per hit).',
    },
    {
      sequence: 'U (1 Rage Bar = 100)',
      name: 'EX Burst Skill (Gatling Storm EX)',
      effect: 'Spends 1 Rage Bar: 40-hit elastic fist storm / EX rapid barrage.',
    },
    {
      sequence: 'I / W + I (2 Rage Bars = 200)',
      name: 'Super Art',
      effect: 'Spends 2 Rage Bars: Unblockable twin-twist hammer / heavy super strike.',
    },
    {
      sequence: 'O (3 Rage Bars = 300)',
      name: 'Cinematic Ultimate',
      effect: 'Spends 3 Rage Bars: Full cinematic cut-in, 0.2x slow-mo & arena-shattering finisher.',
    },
    {
      sequence: 'Y (HP ≤ 35% · THỨC TỈNH)',
      name: 'Awakened Crisis Super',
      effect: 'Unlocked at ≤35% HP (+15% DMG, 1.5x Rage gain) — blazing Crisis Super!',
    },
    {
      sequence: 'P (HP ≤ 15% · ĐƯỜNG CÙNG)',
      name: 'Desperation Art (0 Rage · 1x/Match)',
      effect: 'Unlocked once per match at ≤15% HP — costs 0 Rage, massive comeback vortex!',
    },
    {
      sequence: 'F (Combo ≥ 20 Hits)',
      name: '20-Hit Combo Execution Finisher',
      effect: 'Unlocked during any 20+ Hit combo (e.g. Gatling EX) for an instant execution slam!',
    },
  ];
  for (const entry of extraCombos) {
    if (!cloned.comboTree.some((c) => c.sequence === entry.sequence)) {
      cloned.comboTree.push(entry);
    }
  }
  return cloned;
}

let cachedCharacters: CharactersData = enrichCharactersData(
  charactersJson as unknown as CharactersData
);
let cachedCombos: CombosData = enrichCombosData(
  combosJson as unknown as CombosData
);

export function getCharactersData(): CharactersData {
  return cachedCharacters;
}

export function getCombosData(): CombosData {
  return cachedCombos;
}

export function getCharacterSpec(id: CharacterId): CharacterSpec {
  const found = cachedCharacters.characters.find((c) => c.id === id);
  if (!found) {
    return cachedCharacters.characters[0];
  }
  return found;
}

export async function preloadRuntimeSpecs(): Promise<{
  characters: CharactersData;
  combos: CombosData;
}> {
  try {
    const [charRes, comboRes] = await Promise.all([
      fetch(ASSETS.specs.characters),
      fetch(ASSETS.specs.combos),
    ]);
    if (charRes.ok) {
      const json = (await charRes.json()) as CharactersData;
      cachedCharacters = enrichCharactersData(json);
    }
    if (comboRes.ok) {
      const json = (await comboRes.json()) as CombosData;
      cachedCombos = enrichCombosData(json);
    }
  } catch {
    // Bundled enriched JSON fallback already initialized
  }
  return { characters: cachedCharacters, combos: cachedCombos };
}
