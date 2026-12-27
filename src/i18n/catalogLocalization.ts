import {
  FIGHTER_CATALOG,
  RUNE_CATALOG,
  SKILL_SCROLL_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
} from '../../shared/economyCatalog';
import { SHIPS_CATALOG } from '../../shared/shipsCatalog';
import { PETS_CATALOG } from '../../shared/petsCatalog';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
} from '../../shared/customSkillsCatalog';
import {
  isOriginalHeroEdition,
  ORIG_HERO_META,
  sanitizeOriginalIpText,
} from '../../shared/originalHeroEdition';
import type { FighterId } from '../../shared/economyCatalog';
import { translateFightText } from './fightTexts';
import { KIT_PIECE_EN } from './kitPieces';
import { translateServerNotice } from './serverNotices';

export type CatalogLang = 'vi' | 'en';

const VI_DIACRITIC_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export interface FighterLocalizationEn {
  name: string;
  epithet: string;
  archetype: string;
  critName: string;
  critDesc: string;
}

const FIGHTER_EN: Record<string, FighterLocalizationEn> = {
  nami_storm: {
    name: 'Nami',
    epithet: 'Cat Burglar · Storm Navigator',
    archetype: 'Weather Mage · AoE Lightning Burst',
    critName: 'Chain Lightning Zeus',
    critDesc: 'Critical hits arc Zeus lightning for +22 true damage and brief stun.',
  },
  usopp_snipe: {
    name: 'Usopp',
    epithet: 'God Usopp · Sniper King',
    archetype: 'High-Crit Marksman · Pop Green Traps',
    critName: 'Observation Eye Pierce',
    critDesc: 'Critical hits strike weak spots for +25% armor penetration and knockback.',
  },
  franky_cyborg: {
    name: 'Franky',
    epithet: 'Iron Cyborg · General Franky',
    archetype: 'Heavy Armored Brawler · Radical Laser',
    critName: 'Cola Overdrive Blast',
    critDesc: 'Critical hits detonate Coup de Vent air pressure to shatter enemy guard.',
  },
  robin_bloom: {
    name: 'Nico Robin',
    epithet: 'Devil Child · Demonio Fleur',
    archetype: 'Zone Control · Demon Clutch',
    critName: 'Demon Flower Joint Lock',
    critDesc: 'Critical hits summon extra arms to bind the target and drain vitality.',
  },
  brook_soul: {
    name: 'Brook',
    epithet: 'Soul King · Underworld Swordsman',
    archetype: 'Hyper-Speed Fencer · Underworld Frost',
    critName: 'Underworld Chill',
    critDesc: 'Critical hits lightly chill enemy movement and boost your speed.',
  },
  nami_pre_ts: {
    name: 'Nami (Pre-Time-Skip · Clima-Tact Navigator)',
    epithet: 'East Blue Cat Burglar · Mirage, Cyclone & Thunderbolt Tempo',
    archetype: 'Clima-Tact Weather Illusions · Enies Lobby Thunderclouds',
    critName: 'Perfect Clima-Tact Thunder Bubble',
    critDesc: 'Critical hits detonate thunder bubbles for +22 true damage and paralysis.',
  },
  chopper_pre_ts: {
    name: 'Tony Tony Chopper (Pre-Time-Skip · Rumble Ball)',
    epithet: 'Drum Island Doctor · 7 Rumble Transformations & Enies Lobby Monster',
    archetype: 'Scope Weak-Point Analysis · Arm Point & Enies Lobby Beast',
    critName: 'Brain Point: Scope Weak Spot',
    critDesc: 'Critical hits pinpoint guard gaps for 25% armor pierce and Kokutei burst.',
  },
  usopp_sogeking: {
    name: 'Usopp / Sogeking (Pre-Time-Skip · Sniper King)',
    epithet: 'Sniper King from Sniper Island · Impact Dial & Kabuto Firebird',
    archetype: 'Kabuto Slingshot Marksman · Impact Dial Counter & Fire Shells',
    critName: 'Firebird Star World Flag Piercer',
    critDesc: 'Critical hits ignite Kabuto fire rounds to burn targets and pierce ranged guard.',
  },
  brook_pre_ts: {
    name: 'Brook (Pre-Time-Skip · Thriller Bark Musician)',
    epithet: 'Humming Swordsman · Yahazu Giri Three-Pace Slash',
    archetype: 'Flash Fencing Art · Nemuriuta Lullaby Slash',
    critName: 'Three-Pace Humming Slash',
    critDesc: 'Blindingly fast critical hits grant +14 Rage immediately upon sheathing.',
  },
  franky_pre_ts: {
    name: 'Franky (Pre-Time-Skip · Water 7 Cyborg)',
    epithet: 'Shipwright Boss BF-36 · Franky Centaur & Max Cola Coup de Vent',
    archetype: 'Cola Mech Fortress · Strong Right, Fresh Fire & Coup de Vent',
    critName: '3-Bottle Cola Super Overcharge!',
    critDesc: 'Critical hits fire compressed Cola shockwaves that shatter shields in an area.',
  },
  robin_pre_ts: {
    name: 'Nico Robin (Pre-Time-Skip · Enies Lobby)',
    epithet: 'Ohara Archaeologist · Seis Fleur Clutch & Cien Fleur Wing',
    archetype: 'Hana Hana Mid-Range Control · Cien Fleur Chain Locks',
    critName: 'Hana Hana: Cien Fleur Lockdown',
    critDesc: 'Critical hits sprout restraining arms to drain HP and pull foes into Clutch range.',
  },
  chopper_monster: {
    name: 'Tony Tony Chopper',
    epithet: 'Reindeer Doctor · Kung-Fu, Horn/Guard & Tyrant Monster Point',
    archetype: 'Rumble Ball Shapeshifter · Giant Monster Point',
    critName: 'Tyrant Rumble Ball Impulse',
    critDesc: 'Critical hits deliver heavy Kokutei shockwaves and accelerate Rage for Monster Point.',
  },
  sanji_pre_ts: {
    name: 'Vinsmoke Sanji (Pre-Time-Skip · Baratie)',
    epithet: 'East Blue Black Leg · Diable Jambe Flambage Shot',
    archetype: 'High-Speed Kick Martial Arts · Enies Lobby Devil Leg',
    critName: 'Diable Jambe Friction Burn',
    critDesc: 'Critical hits superheat the heel to scorch enemies and break defensive stances.',
  },
  zoro_pre_ts: {
    name: 'Roronoa Zoro (Pre-Time-Skip · Enies Lobby)',
    epithet: 'East Blue Pirate Hunter · Lion Song & Nine-Sword Asura',
    archetype: 'Three-Sword Bloodlust · Shishi Sonson & Asura',
    critName: 'Breath of All Things Steel Cutter',
    critDesc: 'Critical hits slice through 25% guard armor like cutting steel in Alabasta.',
  },
  sanji: {
    name: 'Vinsmoke Sanji',
    epithet: 'Fish-Man Island Black Leg · New World Suit & Ifrit Jambe',
    archetype: 'New World Fish-Man Island Edition · Aerial Assassin & Blue Flame',
    critName: 'Ifrit Jambe Blue Scorch',
    critDesc: 'Critical hits ignite targets with superheated blue plasma flames for 3 seconds.',
  },
  boa_empress: {
    name: 'Boa Hancock',
    epithet: 'Pirate Empress · Mero Mero Petrification',
    archetype: 'Petrifying Kick Arts · Critical Crowd Control',
    critName: 'Love-Love Petrification',
    critDesc: 'Critical hits briefly petrify enemies, extending stun to open combo chains.',
  },
  jinbe_tide: {
    name: 'Jinbe',
    epithet: 'Knight of the Sea · Fish-Man Karate Master',
    archetype: 'Fish-Man Karate · Guard-Piercing Counter',
    critName: 'Tidal Internal Shockwave',
    critDesc: 'Critical hits send water shockwaves past guard and restore block stamina.',
  },
  luffy: {
    name: 'Monkey D. Luffy (Pre-Time-Skip · East Blue / Enies Lobby)',
    epithet: 'East Blue Rookie · Enies Lobby Gear 2 & Gear 3 Bone Balloon',
    archetype: 'Original Rubber Brawler · Gear 2 Jet Speed & Gear 3 Bone Balloon',
    critName: 'Straw Hat Will · Enies Lobby',
    critDesc: 'Critical hits grant +14 instant Rage to rapidly activate Gear 2 & Gear 3.',
  },
  zoro: {
    name: 'Roronoa Zoro',
    epithet: 'Fish-Man Island Pirate Hunter · New World Green Coat & Santoryu',
    archetype: 'New World Fish-Man Island Edition · Armor-Piercing Crit Swordsman',
    critName: 'Black Blade Enma Armor Cleave',
    critDesc: 'Critical hits deal +25% armor penetration and heavily shred enemy guard.',
  },
  law_surgeon: {
    name: 'Trafalgar Law',
    epithet: 'Surgeon of Death · Ope Ope K-ROOM',
    archetype: 'ROOM Teleportation · Internal Organ Pierce',
    critName: 'Gamma Knife Internal Pierce',
    critDesc: 'Critical hits bypass 35% defense and shorten ROOM skill cooldowns.',
  },
  smoker_white: {
    name: 'Vice Admiral Smoker (White Hunter)',
    epithet: 'Navy G-5 White Hunter · Moku Moku Smoke & Sea-Prism Jutte',
    archetype: 'White Smoke Logia Chaser · Sea-Prism Energy Lockdown',
    critName: 'Sea-Prism Stone Jutte Tip',
    critDesc: 'Critical hits strike with Sea-Prism stone to drain 16 enemy Rage and lock escapes.',
  },
  marco_phoenix: {
    name: 'Marco',
    epithet: 'Blue Flame Phoenix · Whitebeard 1st Division Commander',
    archetype: 'Immortal Aerial Fighter · Blue Flame Regeneration',
    critName: 'Phoenix Blue Flame Rebirth',
    critDesc: 'Each critical hit regenerates 3.5% Max HP with immortal flames and grants +8 Rage.',
  },
  doflamingo_string: {
    name: 'Donquixote Doflamingo',
    epithet: 'Heavenly Demon · Dressrosa King (Ito Ito)',
    archetype: 'Razor String Assassin · Birdcage Control',
    critName: 'Artery Razor Strings',
    critDesc: 'Critical hits inflict bleeding lacerations and yank foes into endless combos.',
  },
  kizaru_light: {
    name: 'Kizaru (Borsalino)',
    epithet: 'Admiral of Light · Pika Pika no Mi',
    archetype: 'Lightspeed Blitz · Critical Laser Rain',
    critName: 'Lightspeed Reflection',
    critDesc: 'Critical hits detonate a secondary laser burst dealing +26 instant damage.',
  },
  akainu_magma: {
    name: 'Akainu (Sakazuki)',
    epithet: 'Fleet Admiral · Absolute Magma Justice',
    archetype: 'Massive Burn Damage · Volcanic Eruption',
    critName: 'Hell Hound Magma Fang',
    critDesc: 'Critical hits fiercely scorch the target and melt away defensive guard stamina.',
  },
  aokiji_frost: {
    name: 'Aokiji (Kuzan)',
    epithet: 'Former Frost Admiral · Ice Age',
    archetype: 'Arena-Wide Freeze · Haki Ice Sabre',
    critName: 'Absolute Zero Freeze',
    critDesc: 'Critical hits coat foes in frost, slowing movement and amplifying follow-up hits.',
  },
  magellan_venom: {
    name: 'Warden Magellan (Impel Down)',
    epithet: 'Lord of Venom · Three-Headed Hydra & Venom Demon',
    archetype: 'Toxic Zone Control · Armor-Corroding Kinjite Demon',
    critName: 'Corrosive Kinjite Venom',
    critDesc: 'Critical hits siphon toxic vitality, healing 2.5% HP and boosting Rage.',
  },
  enel_god: {
    name: 'God Enel (Skypiea)',
    epithet: 'Sky Island Thunder God · El Thor, Raigo & 200M Volt Amaru',
    archetype: 'Wide-Area Lightning Logia · Full-Arena Mantra Flash',
    critName: '200M Volt Divine Judgment',
    critDesc: 'Critical hits call down an auxiliary El Thor bolt for +26 true damage and shock.',
  },
  ace_flame: {
    name: 'Portgas D. Ace (Fire Fist)',
    epithet: 'Whitebeard 2nd Division Commander · Hiken, Hidaruma & Entei',
    archetype: 'Crimson Flame Striker · Great Flame Emperor Entei',
    critName: 'Undying Flame Emperor',
    critDesc: 'Critical hits erupt Mera Mera fireballs for sustained burn and shield break.',
  },
  fujitora_gravity: {
    name: 'Admiral Fujitora (Issho)',
    epithet: 'Purple Tiger Admiral · Gravity Blade Zushi & Tengai Shinsei',
    archetype: 'Gravitational Field Control · Cosmic Meteor Summon',
    critName: 'Ten-Thousand-Ton Gravity Crush',
    critDesc: 'Critical hits intensify Zushi gravity to crush guard and trigger seismic blasts.',
  },
  katakuri_mochi: {
    name: 'Charlotte Katakuri',
    epithet: 'Supreme Sweet Commander · Future Sight, Muso Donuts & Zangiri Mochi',
    archetype: 'Future-Sight Observation · Mogura Trident & Conqueror Mochi',
    critName: 'Undefeated Future Sight',
    critDesc: 'Critical hits read enemy openings, draining opponent Rage and locking counters.',
  },
  kaido: {
    name: 'Kaido of the Beasts',
    epithet: 'World’s Strongest Creature · Azure Dragon & Flame Dragon',
    archetype: 'Full 3D Dragon Transformation · Purple-Black Conqueror Haki',
    critName: 'Conqueror Thunder Bagua',
    critDesc: 'Critical hits unleash purple-black Haki lightning to stun and force foes back.',
  },
  bigmom_soul: {
    name: 'Big Mom (Charlotte Linlin)',
    epithet: 'Emperor of Souls · Soru Soru no Mi',
    archetype: 'Prometheus & Hera Summoner · Napoleon Blade Cleave',
    critName: 'Soul Harvest',
    critDesc: 'Critical hits siphon life force for 2.5% HP recovery and surge Yonko Rage.',
  },
  luffy_post_ts: {
    name: 'Monkey D. Luffy (Post-Time-Skip · Fish-Man Island)',
    epithet: 'Fish-Man Island Straw Hat · Full Gear 2/3/4/5',
    archetype: 'Three-Haki Brawler · Complete Gear 2 / 3 / 4 & Gear 5 Nika',
    critName: 'Drums of Liberation · Sun God',
    critDesc: 'Critical hits erupt Conqueror Haki for +16 instant Rage to awaken Gear 2, Gear 3, Boundman, Snakeman & Gear 5 Nika.',
  },
  sengoku_buddha: {
    name: 'Fleet Admiral Sengoku',
    epithet: 'Navy Buddha · Golden Daibutsu Shockwave',
    archetype: 'Mythical Golden Zoan · Wide Shockwave Palms',
    critName: 'Golden Buddha Shockwave',
    critDesc: 'Critical hits unleash golden shockwaves that pierce shields and blast foes back.',
  },
  blackbeard_dark: {
    name: 'Yonko Blackbeard (Marshall D. Teach)',
    epithet: 'New World Emperor · Ruler of Hachinosu · Dual Yami × Gura',
    archetype: 'Unique Dual Devil Fruits · Black Hole Pull & Quake Punch',
    critName: 'Kurouzu Power Nullification',
    critDesc: 'Critical hits drain vitality via Yami darkness followed by destructive Gura tremors.',
  },
  lucci_cp0: {
    name: 'Rob Lucci · CP0 Rokushiki',
    epithet: 'Supreme CP0 Assassin · Neko Neko no Mi: Awakened Leopard',
    archetype: 'High-Speed Rokushiki Assassin · Egghead Black-Flame Awakening',
    critName: 'Rokushiki · Black-Flame Leopard Rend',
    critDesc: 'Critical hits pierce Armament defenses with violet-crimson lightning and shatter guard.',
  },
  loki_elbaf: {
    name: 'Loki of Elbaf',
    epithet: 'Cursed Prince of Elbaf · Mythical Dragon Nidhoggr',
    archetype: 'Ancient Giant · Mythical Nidhoggr Fruit & Ragnir Hammer',
    critName: 'Cursed Ragnir Lightning · Nidhoggr Ruin',
    critDesc: 'Critical hits call violet Ratatoskr lightning to shatter guard and add dragon burst.',
  },
  shanks_crimson: {
    name: 'Red-Haired Shanks',
    epithet: 'Red-Haired Emperor · Divine Departure Kamusari',
    archetype: 'Observation Killer Conqueror · Peak Critical Rate',
    critName: 'Conqueror Observation Killer',
    critDesc: 'Critical hits drain 18 Rage from the opponent and grant +15 Rage to Shanks.',
  },
  garp_fist: {
    name: 'Monkey D. Garp',
    epithet: 'Hero of the Marines · Galaxy Iron Fist',
    archetype: 'Destructive Haki Fists · Absolute Shield Breaker',
    critName: 'Crushing Iron Fist',
    critDesc: 'Critical hits trigger Galaxy shockwaves that shatter 45% shield and launch foes.',
  },
  whitebeard_quake: {
    name: 'Edward Newgate (Whitebeard)',
    epithet: 'World’s Strongest Man · Gura Gura Quake Fruit',
    archetype: 'Space-Shattering Quakes · Supreme Bisento',
    critName: 'Space-Shattering Tremor',
    critDesc: 'Critical hits crack the air with Gura Gura aftershocks, breaking shields +32 burst DMG.',
  },
  roger_king: {
    name: 'Gol D. Roger',
    epithet: 'Supreme Pirate King · Supreme Blade Ace',
    archetype: 'Era-Defining Conqueror Swordsmanship · All-Round Apex',
    critName: 'Pirate King Ambition',
    critDesc: 'Critical hits erupt red-black Haki for +18 Rage and massive guard-break potency.',
  },
  rayleigh_dark: {
    name: 'Dark King Silvers Rayleigh',
    epithet: 'Pirate King’s First Mate · Max Three-Haki & Internal Destruction',
    archetype: 'Lightspeed Sword Master · Internal Destruction & Conqueror Haki',
    critName: 'Advanced Ryuo · Internal Destruction',
    critDesc: 'Critical hits detonate Haki inside the target, ignoring 30% armor and shattering guard.',
  },
};

const FORM_NAMES_EN: Record<string, string> = {
  // Luffy Pre-TS & Post-TS
  luffy_base: 'East Blue / Enies Lobby · Straw Hat',
  luffy_pre_ts_gear2: 'Gear 2 · Enies Lobby Blood-Pump',
  luffy_pre_ts_gear3: 'Gear 3 · Bone Balloon',
  luffy_post_ts_base: "Fish-Man Island · Conqueror's Haki",
  luffy_gear2: 'Gear 2 · Jet & Red Hawk',
  luffy_post_ts_redhawk: 'Gear 2 · Jet & Red Hawk',
  luffy_gear3: 'Gear 3 · Elephant Gun & Grizzly Magnum',
  luffy_gear4: 'Gear 4 · Boundman & Snakeman',
  luffy_gear4_boundman: 'Gear 4 · Boundman',
  luffy_gear4_snakeman: 'Gear 4 · Snakeman',
  luffy_gear5: 'Gear 5 · Sun God Nika',

  // Zoro
  zoro_base: 'Santoryu (Three-Sword Style)',
  zoro_asura: 'Kyutoryu: Asura (Nine-Sword Style)',
  zoro_koh: 'King of Hell (Enma Conqueror)',
  zoro_pre_ts_base: 'East Blue Santoryu (Three-Sword Style)',
  zoro_pre_ts_bandana: 'Black Bandana Duel · Iai Shishi Sonson',
  zoro_pre_ts_asura: 'Kyutoryu · Demon Asura Enies Lobby',

  // Sanji
  sanji_base: 'Black Leg Style',
  sanji_diable: 'Diable Jambe',
  sanji_ifrit: 'Ifrit Jambe (Exoskeleton Awakening)',
  sanji_pre_ts_base: 'Baratie Black Leg Style',
  sanji_pre_ts_diable: 'Diable Jambe · Enies Lobby Flambage Shot',

  // Kaido
  kaido_base: 'Kaido — World’s Strongest Creature',
  kaido_dragon: 'Uo Uo no Mi — Colossal Azure Dragon',
  kaido_hybrid: 'Uo Uo no Mi — Conqueror Hybrid Form',
  kaido_flamedragon: 'Kaen Daiko — Flame Dragon Torch',

  // Pre-TS Straw Hats
  nami_pre_ts_base: 'Clima-Tact Navigator · Alabasta & Skypiea',
  nami_pre_ts_thunderbolt: 'Perfect Clima-Tact · Enies Lobby Thunderbolt',
  usopp_pre_ts_base: 'Sniper Usopp · Tactical Ammo & Skypiea Dial',
  usopp_sogeking_mask: 'Sogeking · Sniper King & Kabuto',
  chopper_pre_ts_base: 'Brain & Heavy Point · Drum Island Doctor',
  chopper_pre_ts_arm: 'Rumble Ball · Arm Point Kokutei Roseo',
  chopper_pre_ts_monster: '3 Rumble Balls · Enies Lobby Berserk Monster Point',
  robin_pre_ts_base: 'Miss All Sunday / Ohara · Hana Hana no Mi',
  robin_pre_ts_cien_fleur: 'Enies Lobby · Cien Fleur Wing & Delphinium',
  franky_pre_ts_base: 'Battle Franky BF-36 · Water 7 Cyborg',
  franky_pre_ts_centaur: 'Franky Centaur & 3-Bottle Max Cola Overdrive',
  brook_pre_ts_base: 'Gentleman Musician · Shikomizue Cane Sword',
  brook_pre_ts_hanauta: 'Hanauta Swordplay · Three-Pace Slash Yahazu Giri',

  // Post-TS Straw Hats & Allies
  chopper_kungfu_heavy: 'Kung-Fu & Heavy Point',
  chopper_horn_guard: 'Horn & Guard Point · Rumble Ball',
  chopper_monster_point: 'Monster Point · Tyrant Colossus',
  nami_storm_base: 'Nami (Standard)',
  nami_storm_awakened: 'Thundercloud Zeus Awakening',
  usopp_snipe_base: 'Usopp (Standard)',
  usopp_snipe_awakened: 'God-Eye Observation Haki',
  franky_cyborg_base: 'Battle Franky BF-37 · New World Cyborg',
  franky_cyborg_awakened: 'Super Cola Overdrive · Kurosai & Brachio Tank',
  franky_general_shogun: 'General Franky · Iron Pirate BF-38 Shogun',
  robin_bloom_base: 'Nico Robin (Standard)',
  robin_bloom_awakened: 'Demonio Fleur Awakening',
  brook_soul_base: 'Brook (Standard)',
  brook_soul_awakened: 'Underworld Soul Frost',
  jinbe_tide_base: 'Jinbe (Standard)',
  jinbe_tide_awakened: 'Grandmaster of the Seas',
  boa_empress_base: 'Boa Hancock (Standard)',
  boa_empress_awakened: 'Kuja Conqueror Empress',
  smoker_white_base: 'White Hunter · Sea-Prism Jutte',
  smoker_white_logia: 'G-5 White Smoke Logia · Armament Jutte',
  law_surgeon_base: 'Trafalgar Law (Standard)',
  law_surgeon_awakened: 'K-ROOM Surgical Awakening',

  // Warlords, Admirals, Commanders, Emperors & Legends
  ace_flame_base: 'Fire Fist Ace · Blazing Hiken',
  ace_flame_hidaruma: 'Hotarubi · Fireflies Hidaruma',
  ace_flame_entei: 'Great Flame Emperor · Entei Solar Flame',
  enel_god_base: 'God of Skypiea · El Thor Lightning',
  enel_god_raigo: 'Kiten Thunder Beast & Raigo Storm Cloud',
  enel_god_amaru: '200M Volt Amaru · Thunder God Incarnate',
  magellan_venom_base: 'Impel Down Warden · Three-Headed Hydra',
  magellan_venom_demon: 'Venom Demon · Kinjite Hell Poison',
  marco_phoenix_base: '1st Division Commander · Blue Phoenix Flame',
  marco_phoenix_hybrid: 'Phoenix Hybrid · Blue Flame Wings',
  marco_phoenix_immortal: 'Immortal Bird · Blue Flame Rebirth',
  doflamingo_string_base: 'Heavenly Demon · Ito Ito no Mi',
  doflamingo_string_birdcage: 'Death Birdcage · Torikago',
  doflamingo_string_awakened: 'Ito Ito Awakening · 16 Holy Bullets',
  kizaru_light_base: 'Kizaru (Borsalino) (Standard)',
  kizaru_light_awakened: 'Apex Lightspeed Awakening',
  akainu_magma_base: 'Akainu (Sakazuki) (Standard)',
  akainu_magma_awakened: 'Absolute Magma Inferno',
  aokiji_frost_base: 'Aokiji (Kuzan) (Standard)',
  aokiji_frost_awakened: 'Absolute Zero Ice Age',
  katakuri_mochi_base: 'Mogura Trident & Future Sight',
  katakuri_mochi_donuts: 'Mochi Awakening · Unrivaled Muso Donuts',
  katakuri_mochi_zangiri: "Zangiri Mochi · Undefeated Conqueror's Haki",
  fujitora_gravity_base: 'Admiral Fujitora · Gravity Blade Zushi',
  fujitora_gravity_meteor: 'Meteor Shower · Infernal Gravity Field',
  fujitora_gravity_cosmic: 'Cosmic Meteor · Tengai Shinsei',
  bigmom_soul_base: 'Charlotte Linlin · Yonko Big Mom (Napoleon, Prometheus & Zeus)',
  bigmom_soul_awakened: 'Soul Queen · Prometheus & Zeus Fusion',
  lucci_base: 'CP0 Agent · White Suit & Hattori',
  lucci_hybrid: 'Neko Neko no Mi · Leopard Hybrid Beast-Man',
  lucci_awakened: 'Awakened Leopard · Black-Flame Hagoromo (Egghead)',
  loki_elbaf_base: 'Blindfolded Cursed Prince · Ragnir Hammer (5.65m)',
  loki_ragnir_unchained: 'Unchained Seal · Conqueror Black Lightning Ragnir (5.88m)',
  loki_nidhoggr_hybrid: 'Half-Dragon Nidhoggr · Bat Wings & Black Spiked Mane (6.28m)',
  loki_nidhoggr_dragon: 'Winged Black Dragon Nidhoggr · Flame Brows & Ice-Bound Horns (10.60m)',
  sengoku_buddha_base: 'Navy Fleet Admiral · Supreme Strategist',
  sengoku_buddha_daibutsu: 'Golden Great Buddha · Daibutsu Shockwave',
  shanks_crimson_base: 'Red-Haired Shanks (Standard)',
  shanks_crimson_awakened: 'Supreme Observation-Killer Conqueror',
  garp_fist_base: 'Monkey D. Garp (Standard)',
  garp_fist_awakened: 'Hero of the Marines Aura',
  whitebeard_quake_base: 'Pops Whitebeard · Supreme Bisento',
  whitebeard_quake_gura: 'Twin Seaquakes · Dual Gura Gura Spheres',
  whitebeard_quake_prime: 'Prime Era · Sea-Splitting Conqueror',
  blackbeard_dark_base: 'Yami Yami no Mi · Black Hole Kurouzu',
  blackbeard_dual_emperor: 'Dual-Fruit Emperor · Yami Darkness & Gura Quake',
  rayleigh_dark_base: 'Sabaody Dark King · Swordsmanship & Ryuo',
  rayleigh_dark_conqueror: 'Prime Dark King · Apex Three-Color Conqueror',
  roger_king_base: 'Gol D. Roger (Standard)',
  roger_king_awakened: 'Supreme Pirate King Conqueror',
};

const FORM_NAMES_VI: Record<string, string> = {
  zoro_base: 'Tam Kiếm Phái (Santoryu)',
  zoro_asura: 'Cửu Kiếm Phái: Quỷ Thần Asura',
  zoro_koh: 'Vua Địa Ngục (Diêm Vương Enma)',
  sanji_base: 'Hắc Cước (Black Leg Style)',
  sanji_diable: 'Ác Quỷ Cước (Diable Jambe)',
  sanji_ifrit: 'Lam Hỏa Cước (Ifrit Jambe · Thức Tỉnh)',
  luffy_gear4_boundman: 'Gear 4 · Boundman (Đàn Hồi)',
  luffy_gear4_snakeman: 'Gear 4 · Snakeman (Mãng Xà)',
};

const SKIN_EN: Record<string, { name: string; desc: string; arcLabel?: string }> = {
  skin_luffy_white_fur_jacket: {
    name: 'Luffy · White Fur Coat',
    desc: 'An open white coat with a fur collar, red shorts with fur trim, a golden belt and the Straw Hat on his back. The new adventure outfit of the Straw Hat Captain.',
    arcLabel: 'New Voyage',
  },
  skin_default: {
    name: 'Grand Line Classic Origin',
    desc: 'Authentic canon anime appearance and signature color palette.',
    arcLabel: 'Canon Origin',
  },
  skin_wano_crimson: {
    name: 'Onigashima Crimson Battle Robe (Wano)',
    desc: 'Crimson raid armor worn during the final assault on Onigashima Skull Dome.',
    arcLabel: 'Wano Arc',
  },
  skin_azure_cyber: {
    name: 'SSG Future Combat Suit (Egghead)',
    desc: 'Dr. Vegapunk futuristic tactical gear featuring neon holo accents and DOM boots.',
    arcLabel: 'Egghead Arc',
  },
  skin_summer_beach: {
    name: 'Sabaody & East Blue Tropical Breeze',
    desc: 'Breezy coastal resort attire from the calm waters of Sabaody and East Blue.',
    arcLabel: 'Summer',
  },
  skin_film_red: {
    name: 'Film Red Concert · Straw Hat Crew',
    desc: 'Elegia live-concert rockstar outfit with crimson and black stage styling.',
    arcLabel: 'Film Red',
  },
  skin_dressrosa_lucy: {
    name: 'Corrida Colosseum Gladiator Lucy (Dressrosa)',
    desc: 'Iconic Corrida Colosseum gladiator disguise with sunflower shirt and horned helmet.',
    arcLabel: 'Dressrosa',
  },
  skin_whole_cake_tux: {
    name: 'Whole Cake Tea Party Formal Suit',
    desc: 'Tailored royal banquet suit worn at Big Mom’s Whole Cake Tea Party.',
    arcLabel: 'Whole Cake',
  },
  skin_winter_drum: {
    name: 'Drum Kingdom Snow Parka',
    desc: 'Fur-trimmed winter expedition coat suited for the snowy peaks of Drum Island.',
    arcLabel: 'Winter',
  },
  skin_marineford_war: {
    name: 'Marineford Raid Vanguard',
    desc: 'Summit War battle-ready uniform forged for the clash at Navy HQ.',
    arcLabel: 'Marineford',
  },
  skin_void_conqueror: {
    name: 'Dark King Abyssal Mantle (Sabaody)',
    desc: 'Pitch-black Conqueror coat crackling with dark-violet Haki lightning.',
    arcLabel: 'Sabaody Archipelago',
  },
  skin_golden_sovereign: {
    name: 'Pirate King Roger · Golden Sovereign Mantle (Pass Tier 30)',
    desc: 'Radiant gold-and-crimson sovereign coat worthy of the Pirate King at Laugh Tale.',
    arcLabel: 'Laugh Tale · Pirate King',
  },
  skin_luffy_sabaody_return: {
    name: 'Luffy · Sabaody Reunion & Fish-Man Island',
    desc: 'New World debut outfit after two years of Haki training with Rayleigh: open-chest red cardigan revealing the X-scar and yellow sash.',
    arcLabel: 'Sabaody Reunion & Fish-Man Island',
  },
  skin_luffy_punk_hazard: {
    name: 'Luffy · Punk Hazard Winter Coat',
    desc: 'Vibrant red-and-yellow striped winter fur coat worn on icy Punk Hazard, marking the birth of the Luffy–Law Pirate Alliance.',
    arcLabel: 'Punk Hazard Ice & Fire',
  },
  skin_luffy_lucy_dressrosa: {
    name: 'Luffy · Gladiator Lucy Sunflower (Dressrosa)',
    desc: 'Disguised as mysterious gladiator #0556 "Lucy" with sunflower shirt, golden Viking helmet, red cape, and white beard.',
    arcLabel: 'Corrida Colosseum · Dressrosa',
  },
  skin_luffy_whole_cake_suit: {
    name: 'Luffy · Totto Land Mafia Boss (Whole Cake)',
    desc: 'Blood-red suit with black fedora and shoulder-draped coat when Luffy teamed up with Bege to crash Big Mom’s Tea Party.',
    arcLabel: 'Whole Cake Island',
  },
  skin_luffy_luffytaro_yukata: {
    name: 'Luffy · Wano Samurai Luffytaro',
    desc: 'Traditional red Wano yukata with the cursed blade Nidai Kitetsu at the waist while defending young Otama.',
    arcLabel: 'Wano Country · Kuri & Udon',
  },
  skin_luffy_onigashima_coat: {
    name: 'Luffy · Onigashima Emperor Black Coat',
    desc: 'Pitch-black captain coat draped over his shoulders with purple-gold sash as Luffy marches to the Onigashima rooftop.',
    arcLabel: 'Wano · Onigashima Rooftop',
  },
  skin_luffy_egghead_astro: {
    name: 'Luffy · Egghead SSG Future Armor',
    desc: '500-years-ahead Vegapunk tech featuring glowing red-orange hoodie, holo headset, and jet-propelled DOM Shoes.',
    arcLabel: 'Egghead Future Island',
  },
  skin_luffy_elbaf_viking: {
    name: 'Luffy · Elbaf Viking Pirate Warrior',
    desc: 'Norse Viking battle gear from the Giant Kingdom of Elbaf with horned helm, fur mantle, leather armor, and giant axe.',
    arcLabel: 'Elbaf Warrior Kingdom',
  },
  skin_luffy_enies_captain: {
    name: 'Strong World Dapper Captain',
    desc: 'Sharp tailored captain trench coat from the Strong World raid.',
    arcLabel: 'Strong World',
  },
  skin_zoro_onigashima_coat: {
    name: 'Zoro · Onigashima Raid Black Robe',
    desc: 'Black bushido coat with crimson sash worn during the Onigashima raid as Enma unleashes Conqueror Haki.',
    arcLabel: 'Onigashima Raid',
  },
  skin_zoro_egghead_ssg: {
    name: 'Zoro · Egghead SSG Black Feather Armor',
    desc: 'High-collar black-and-gold SSG combat suit with magnetic DOM Shoes used against Awakened Lucci and the Elders.',
    arcLabel: 'Egghead Future Island',
  },
  skin_zoro_elbaf_viking: {
    name: 'Zoro · Elbaf Norse Sword Saint',
    desc: 'Cross-strapped leather armor lined with Norse wolf fur, vintage goggles, and three blades beneath Yggdrasil.',
    arcLabel: 'Elbaf Warrior Kingdom',
  },
  skin_zoro_pre_ts_skypiea: {
    name: 'Skypiea Sky-Goggle Swordsman',
    desc: 'Skypiea survival gear with sky-blue visor goggles for aerial jungle clashes.',
    arcLabel: 'Skypiea Arc',
  },
  skin_sanji_stealth_black: {
    name: 'Sanji · Germa 66 Stealth Black Raid Suit',
    desc: 'State-of-the-art Raid Suit #3 "Stealth Black" with bulletproof cape, optical visor, and aerial thruster boots.',
    arcLabel: 'Raid Suit #3 · Wano',
  },
  skin_sanji_whole_cake_suit: {
    name: 'Sanji · Whole Cake Royal Groom Suit',
    desc: 'Pure-white royal tuxedo with flowing crimson cape honoring Germa nobility and Straw Hat loyalty.',
    arcLabel: 'Whole Cake Island',
  },
  skin_sanji_onigashima_suit: {
    name: 'Sanji · Onigashima Royal Burgundy Suit',
    desc: 'Burgundy suit with black shirt, peach tie, and leather gloves worn as Sanji awakens Ifrit Jambe against Queen.',
    arcLabel: 'Onigashima Raid',
  },
  skin_sanji_elbaf_viking: {
    name: 'Sanji · Elbaf Norse Knight',
    desc: 'Royal fur cape draped over one shoulder and silver-inlaid Viking belt honoring the blue flames of the Pirate King’s Wing.',
    arcLabel: 'Elbaf Warrior Kingdom',
  },
  skin_sanji_wano_sangoro: {
    name: 'Sanji - Wano Flower Capital Soba Chef Sangoro',
    desc: 'Traditional Ohako Soba chef yukata worn by Sangoro in Wano Flower Capital with red obi sash, headband, and blazing Diable Jambe kicks.',
    arcLabel: 'Wano Flower Capital',
  },
  skin_sanji_pre_ts_mr_prince: {
    name: 'Alabasta Agent Mr. Prince',
    desc: 'Undercover Alabasta agent suit with tinted shades and royal desert flair.',
    arcLabel: 'Alabasta Arc',
  },
  skin_nami_bikini_summer: {
    name: 'Nami · Fish-Man Island & Summer Bikini',
    desc: 'Classic Sabaody reunion look with turquoise-white bikini, low-rise jeans, Sorcery Clima-Tact, and New World Log Pose.',
    arcLabel: 'Fish-Man Island & Summer',
  },
  skin_nami_kunoichi_wano: {
    name: 'Nami · Wano Onigashima Kunoichi',
    desc: 'Turquoise cherry-blossom O-Nami kunoichi attire with crimson Obi sash and Zeus-infused Clima-Tact.',
    arcLabel: 'Onigashima Raid',
  },
  skin_nami_elbaf_valkyrie: {
    name: 'Nami · Elbaf Valkyrie Shieldmaiden',
    desc: 'Elbaf Valkyrie battle armor with winged silver crown, plaid cuirass, chain belt, fur cloak, and Viking blade.',
    arcLabel: 'Elbaf Warrior Kingdom',
  },
  skin_nami_whole_cake_pink: {
    name: 'Nami - Whole Cake Island Pink Silk Dress',
    desc: 'Delicate pink silk dress worn by Nami during the Sanji rescue mission on Whole Cake Island, paired with Sorcery Clima-Tact and Zeus.',
    arcLabel: 'Whole Cake Island',
  },
  skin_robin_summer_resort: {
    name: 'Robin · Dressrosa Summer Bikini & Shades',
    desc: 'Tropical purple resort bikini with ancient-patterned sarong and stylish shades atop dark hair.',
    arcLabel: 'Dressrosa Summer',
  },
  skin_robin_wano_geisha: {
    name: 'Robin · Wano O-Robi Geisha',
    desc: 'Elegant white kimono embroidered with red camellias worn undercover before unleashing Demonio Fleur.',
    arcLabel: 'Wano Arc',
  },
  skin_robin_elbaf_scholar: {
    name: 'Robin · Elbaf Ancient Rune Scholar',
    desc: 'Norse rune scholar robes at the Owl Library paired with nostalgic pre-TS bangs upon reuniting with Jaguar D. Saul.',
    arcLabel: 'Elbaf Owl Library',
  },
  skin_robin_demonio_armor: {
    name: 'Robin - Onigashima Demonio Fleur Awakening',
    desc: 'Nico Robin ultimate Demonio Fleur awakening at Onigashima with colossal bat wings, demonic horns, and dark battle armor.',
    arcLabel: 'Onigashima Raid',
  },
  skin_law_onigashima_cloak: {
    name: 'Law · Onigashima Alliance Feather Cloak',
    desc: 'Black-and-gold feathered cloak honoring Corazon over a yellow Heart Pirates hoodie as K-ROOM awakens.',
    arcLabel: 'Onigashima Alliance',
  },
  skin_law_punk_hazard_coat: {
    name: 'Law · Punk Hazard Warlord Trench Coat',
    desc: 'Floor-length black trench coat bearing the Heart emblem, North Blue spotted cap, and Kikoku nodachi.',
    arcLabel: 'Punk Hazard',
  },
  skin_boa_summer_empress: {
    name: 'Boa Hancock · Amazon Lily Golden Bikini',
    desc: 'Gold-embroidered red silk bikini with snake earrings and flowing veil on the Calm Belt shore.',
    arcLabel: 'Amazon Lily Summer',
  },
  skin_boa_amazon_purple: {
    name: 'Boa Hancock · Amazon Lily Purple Qipao & Salome',
    desc: 'Royal purple slit qipao bearing the Kuja crest with serpent companion Salome coiled beside her at Marineford.',
    arcLabel: 'Amazon Lily & Marineford',
  },
  skin_boa_stampede_gown: {
    name: 'Empress Boa Stampede Violet Gown',
    desc: 'Festive violet ceremonial gown worn during the Pirates Expo in Stampede.',
    arcLabel: 'Stampede',
  },
  skin_shanks_elbaf_cape: {
    name: 'Shanks · Red-Haired Emperor at Elbaf Harbor',
    desc: 'Billowing black Conqueror cloak and open white shirt as Gryphon unleashes Kamusari at Elbaf’s coast.',
    arcLabel: 'Elbaf Royal Harbor',
  },
  skin_loki_golden_jotun: {
    name: 'Loki of Elbaf · Golden Jotun Warlord',
    desc: 'Golden ancient Jotun armor beneath Yggdrasil with giant gilded horns, runic blindfold, and Ragnir thunder hammer.',
    arcLabel: 'Elbaf Underworld',
  },
  skin_enel_moon_emperor: {
    name: 'Thunder Emperor of Fairy Vearth',
    desc: 'Celestial moon-emperor vestments crackling with golden arc-lightning.',
    arcLabel: 'Fairy Vearth',
  },
  skin_enel_skypiea_gold: {
    name: 'Skypiea Upper Yard Golden God',
    desc: 'Golden divine drums and Skypiean silk garments from the Upper Yard altar.',
    arcLabel: 'Skypiea Sky Island',
  },
  skin_katakuri_crimson_biker: {
    name: 'Conqueror Violet-Spiked Leather',
    desc: 'Spiked leather combat vest infused with deep crimson-violet Conqueror Haki.',
    arcLabel: 'Mirror World',
  },
  skin_katakuri_tea_party: {
    name: 'Sweet Commander White Fur Scarf',
    desc: 'Signature white fur collar and Mirror World commander regalia.',
    arcLabel: 'Whole Cake Island',
  },
  skin_chopper_samurai_armor: {
    name: 'Chopperemon Wano Samurai Armor',
    desc: 'Miniature crimson samurai armor crafted for the Wano raid.',
    arcLabel: 'Wano Arc',
  },
  skin_chopper_egghead_astro: {
    name: 'Egghead Future Space Doctor',
    desc: 'Futuristic Egghead space-medic jumpsuit with glowing visor.',
    arcLabel: 'Egghead Island',
  },
  skin_chopper_wano_monster: {
    name: 'Chopper - Onigashima Giant Monster Point',
    desc: 'Enhanced 30-minute Rumble Ball Monster Point form unleashed by Chopperemon at Onigashima with towering antlers and Wano cloak.',
    arcLabel: 'Onigashima Raid',
  },
  skin_fujitora_nebula_admiral: {
    name: 'Admiral Cosmic Nebula Cloak',
    desc: 'Gravity-warped deep violet nebula Justice coat worn at Mary Geoise.',
    arcLabel: 'Mary Geoise',
  },
  skin_fujitora_dressrosa_yukata: {
    name: 'Dressrosa Wandering Blind Swordsman',
    desc: 'Purple-crimson wandering gambler yukata from the streets of Dressrosa.',
    arcLabel: 'Dressrosa Arc',
  },
  skin_magellan_crimson_warden: {
    name: 'Crimson Kinjite Venom Lord',
    desc: 'Blood-crimson Venom Demon armor radiating lethal acidic fumes.',
    arcLabel: 'Level 6 Eternal Hell',
  },
  skin_magellan_iron_warden: {
    name: 'Impel Down Iron Warden Armor',
    desc: 'Heavy horned black-iron warden uniform of Impel Down.',
    arcLabel: 'Impel Down',
  },
  skin_sengoku_golden_nirvana: {
    name: 'Buddha Golden Nirvana Armor',
    desc: 'Radiant gold ceremonial Fleet Admiral armor from Marineford.',
    arcLabel: 'Marineford HQ',
  },
  skin_sengoku_prime_admiral: {
    name: 'Admiral Sengoku Prime Era (Edd War)',
    desc: 'Classic Admiral uniform from the legendary Roger and Garp era.',
    arcLabel: 'Roger & Garp Era',
  },
  skin_ace_wano_ronin: {
    name: 'Fire Fist Wano Woven-Hat Ronin',
    desc: 'Bamboo-hat wandering ronin look from Ace’s memories in Amigasa Village.',
    arcLabel: 'Amigasa Village Memories',
  },
  skin_ace_alabasta_cloak: {
    name: 'Alabasta Desert Wanderer Cloak',
    desc: 'Weathered desert cloak worn across the sands of Alabasta.',
    arcLabel: 'Alabasta Arc',
  },
  skin_blackbeard_hachinosu_king: {
    name: 'Emperor of Pirate Island Hachinosu',
    desc: 'Grand fur-lined Emperor coat of Hachinosu brimming with dual Devil Fruit power.',
    arcLabel: 'Pirate Island Hachinosu',
  },
  skin_blackbeard_marineford_coat: {
    name: 'Marineford Black-Coat Captain',
    desc: 'Dark captain’s trench coat worn when seizing the Gura Gura power at Marineford.',
    arcLabel: 'Marineford Summit War',
  },
  skin_blackbeard_pre_ts_marineford: {
    name: 'Blackbeard · Jaya & Marineford Red Sash (Pre-TS)',
    desc: 'Classic pre-TS Marshall D. Teach outfit with open white shirt, red sash holding flintlocks, and black headscarf.',
    arcLabel: 'Marineford',
  },
  skin_sengoku_post_ts_inspector: {
    name: 'Sengoku · Inspector General (Silver Hair · Aloha)',
    desc: 'Carefree post-TS Inspector General look in Dressrosa with silver hair, sky-blue floral shirt, and Justice coat.',
    arcLabel: 'Post-Time-Skip · Dressrosa',
  },
  skin_usopp_egghead_ssg: {
    name: 'Usopp · Egghead SSG Sniper Armor',
    desc: 'Futuristic Egghead marksman gear with armored SSG jacket, Vegapunk holo scope, and DOM Shoes.',
    arcLabel: 'Egghead Future Island',
  },
  skin_robin_holiday_violet: {
    name: 'Nico Robin · Sabaody Royal Violet Holiday',
    desc: 'Classic Sabaody & Fish-Man Island reunion look: blue-violet leather vest, flowing pink skirt, and hair-perched shades.',
    arcLabel: 'Sabaody Reunion & Fish-Man Island',
  },
  skin_akainu_fleet_admiral_white: {
    name: 'Fleet Admiral Sakazuki · New Marineford White Suit',
    desc: 'Crisp white Fleet Admiral suit with gold epaulets after relocating Navy HQ into the New World.',
    arcLabel: 'New Marineford · Post-TS',
  },
  skin_aokiji_post_ts_wanderer: {
    name: 'Kuzan · Ice Cloak Wanderer (Blackbeard Pirates)',
    desc: 'Post-TS wanderer outfit after leaving the Navy: dark blue cloak, green sunglasses, and eternal ice prosthetic leg.',
    arcLabel: 'Punk Hazard & Hachinosu',
  },
  skin_kizaru_egghead_admiral: {
    name: 'Borsalino · Egghead Navy Admiral Coat',
    desc: 'Trademark gold-striped suit with Justice coat as Kizaru leads the Buster Call fleet to Egghead against Gear 5 Nika.',
    arcLabel: 'Egghead Future Island',
  },
  skin_whitebeard_prime_rocks: {
    name: 'Edward Newgate · Golden-Haired Prime (Wano & Rocks)',
    desc: 'Prime Whitebeard with flowing golden hair beneath a pirate bandana, white captain coat, and Murakumogiri blade.',
    arcLabel: 'Prime Era · New World',
  },
  skin_whitebeard_marineford_cape: {
    name: 'Whitebeard · Marineford Summit War Pops',
    desc: 'Immortal Marineford stand: white coat billowing amidst sea of flames while fighting to rescue Ace.',
    arcLabel: 'Marineford',
  },
  skin_garp_hachinosu_hero: {
    name: 'Hero of the Marines Garp · Hachinosu Black Suit',
    desc: 'Vice Admiral Garp’s combat suit when storming Hachinosu solo with Galaxy Impact to rescue Koby.',
    arcLabel: 'Pirate Island Hachinosu',
  },
  skin_garp_prime_god_valley: {
    name: 'Young Garp · God Valley White Shirt',
    desc: 'Prime Monkey D. Garp who crushed the Rocks Pirates alongside Roger at God Valley.',
    arcLabel: 'God Valley',
  },
  skin_bigmom_onigashima_kimono: {
    name: 'Yonko Big Mom · Onigashima Crimson Kimono',
    desc: 'Royal-patterned crimson kimono worn atop the Onigashima Skull Dome alongside Prometheus and Hera.',
    arcLabel: 'Wano · Onigashima Rooftop',
  },
  skin_bigmom_whole_cake_gown: {
    name: 'Queen Charlotte Linlin · Whole Cake Pink Gown',
    desc: 'Signature Totto Land pink floral dress worn during the Whole Cake Tea Party with Zeus and Prometheus.',
    arcLabel: 'Whole Cake Island',
  },
  skin_kaido_onigashima_king: {
    name: 'Kaido · Onigashima Purple Fur Emperor Cloak',
    desc: 'Majestic Emperor garb with deep purple fur cloak, Shimenawa rope belt, and Conqueror-infused Hassaikai kanabo.',
    arcLabel: 'Wano · Onigashima Rooftop',
  },
  skin_kaido_rocks_pirates: {
    name: 'Young Kaido · Rocks Pirates Recruit',
    desc: 'Fierce youthful appearance at God Valley before receiving the Azure Dragon Devil Fruit from Big Mom.',
    arcLabel: 'God Valley',
  },
  skin_shanks_marineford_ceasefire: {
    name: 'Yonko Shanks · Marineford Ceasefire Black Cloak',
    desc: 'The unforgettable Marineford arrival where Shanks blocked Akainu’s magma fist with Gryphon to end the war.',
    arcLabel: 'Marineford',
  },
  skin_roger_oro_jackson_coat: {
    name: 'Gol D. Roger · Oro Jackson Red Captain Coat',
    desc: 'Legendary crimson captain coat, curled mustache, and supreme blade Ace aboard the Oro Jackson.',
    arcLabel: 'Voyage to Laugh Tale',
  },
  skin_robin_pre_ts_miss_all_sunday: {
    name: 'Miss All Sunday · Alabasta White Fur Coat',
    desc: 'Classic Baroque Works Vice President attire in Alabasta: white fur trench coat, white cowboy hat, and purple corset.',
    arcLabel: 'Alabasta Arc',
  },
  skin_robin_pre_ts_enies_lobby: {
    name: 'Enies Lobby Tower of Law Black Leather',
    desc: 'Glossy black leather dress from Nico Robin’s iconic "I want to live!" moment atop the Tower of Law.',
    arcLabel: 'Enies Lobby',
  },
  skin_robin_pre_ts_skypiea_scholar: {
    name: 'Skypiea Shandora Golden Bell Scholar',
    desc: 'Upper Yard exploration attire deciphering the Shandora Poneglyph: sunny yellow top, indigo pants, and explorer hat.',
    arcLabel: 'Skypiea Sky Island',
  },
  skin_brook_pre_ts_rumbar_captain: {
    name: 'Rumbar Pirates Music Captain',
    desc: 'Gold-trimmed crimson coat from Brook’s days leading the Rumbar Pirates and playing Binks’ Sake for Laboon.',
    arcLabel: 'Rumbar Pirates',
  },
  skin_brook_pre_ts_thriller_bark_nocturne: {
    name: 'Thriller Bark Nocturne Gentleman',
    desc: 'Victorian indigo-midnight formal suit cutting through the fog of the Florian Triangle.',
    arcLabel: 'Thriller Bark',
  },
  skin_brook_pre_ts_sabaody_ivory: {
    name: 'Sabaody Archipelago Ivory Gentleman',
    desc: 'Refined ivory tuxedo with wine-red cravat worn upon landing on Sabaody Archipelago.',
    arcLabel: 'Sabaody Archipelago',
  },
  skin_smoker_g5_vice_admiral: {
    name: 'G-5 New World Vice Admiral (Punk Hazard)',
    desc: 'Post-TS G-5 commander look at Punk Hazard: black biker leather, dark shades, and fur-lined Justice coat.',
    arcLabel: 'Punk Hazard G-5',
  },
  skin_smoker_loguetown_captain: {
    name: 'Loguetown East Blue Emerald-Coat Captain',
    desc: 'Undefeated White Hunter uniform from Loguetown with emerald fur-lined jacket, twin cigars, and Sea-Prism jutte.',
    arcLabel: 'Loguetown',
  },
  skin_smoker_marineford_commodore: {
    name: 'Marineford Summit War Commodore',
    desc: 'Crisp white dress uniform with golden epaulets worn during the Marineford Summit War.',
    arcLabel: 'Marineford Summit War',
  },
  skin_doflamingo_dressrosa_underworld: {
    name: 'Heavenly Demon Joker · Underworld King (Dressrosa)',
    desc: 'Pinstripe suit beneath a blood-red flamingo feather coat atop the Dressrosa throne.',
    arcLabel: 'Underworld Broker Joker',
  },
  skin_doflamingo_north_blue_corazon: {
    name: 'North Blue Young Master · Corazon Era',
    desc: 'Burgundy double-breasted tuxedo and gold-framed glasses from the Donquixote Family’s North Blue reign.',
    arcLabel: 'North Blue Memories',
  },
  skin_doflamingo_celestial_gold: {
    name: 'Golden Celestial Heir (Mary Geoise)',
    desc: 'White-and-gold noble attire with royal violet feather mantle reflecting Donquixote Celestial heritage.',
    arcLabel: 'Mary Geoise',
  },
  skin_franky_pre_ts_water7_boss: {
    name: 'Franky House Boss (Water 7)',
    desc: 'Vibrant red palm-print Hawaiian shirt and gold chain from his days leading the Franky Family in Water 7.',
    arcLabel: 'Water 7',
  },
  skin_franky_pre_ts_thriller_bark_bf36: {
    name: 'Thousand Sunny Shipwright BF-36',
    desc: 'Indigo gold-star shirt worn after completing the Thousand Sunny and unleashing Coup de Vent in Thriller Bark.',
    arcLabel: 'Thriller Bark',
  },
  skin_marco_onigashima_doctor: {
    name: 'Sphinx Island Doctor · Onigashima Raid',
    desc: 'Marco’s island-doctor outfit arriving at Onigashima: wine-red tropical shirt, slim glasses, and Blue Phoenix wings.',
    arcLabel: 'Wano Onigashima Arc',
  },
  skin_marco_prime_moby_dick: {
    name: '1st Division Commander Moby Dick (Prime Era)',
    desc: 'Navy-blue uniform with gold trim from Marco’s youth fighting alongside Whitebeard against Gol D. Roger.',
    arcLabel: 'Moby Dick Legend',
  },
  skin_kizaru_sabaody_gold_stripe: {
    name: 'Admiral Kizaru · Sabaody Gold Stripe',
    desc: 'Iconic gold-pinstripe suit and white Justice coat as Admiral Borsalino descends upon Sabaody.',
    arcLabel: 'Sabaody Archipelago',
  },
  skin_kizaru_vice_admiral_borsalino: {
    name: 'Vice Admiral Borsalino · Classic Charcoal Suit',
    desc: 'Tailored charcoal vest and black fedora from Vice Admiral Borsalino’s patrols against the Sun Pirates.',
    arcLabel: 'Marine Flashback',
  },
  skin_akainu_marineford_crimson: {
    name: 'Admiral Akainu · Marineford Crimson',
    desc: 'Deep crimson suit with breast-pocket rose and Navy cap as Sakazuki scorches Marineford with Dai Funka.',
    arcLabel: 'Marineford Summit War',
  },
  skin_akainu_ohara_buster_call: {
    name: 'Vice Admiral Sakazuki · Buster Call Fleet',
    desc: 'Dark hooded military coat worn while enforcing Absolute Justice aboard the Ohara Buster Call warship.',
    arcLabel: 'Buster Call Campaign',
  },
  skin_aokiji_marineford_admiral: {
    name: 'Admiral Aokiji · Marineford White Suit',
    desc: 'Pristine white suit with navy vest and signature sleep mask as Aokiji freezes twin tsunamis with Ice Age.',
    arcLabel: 'Marineford Summit War',
  },
  skin_aokiji_hachinosu_tenth_captain: {
    name: 'Tenth Titanic Captain · Hachinosu',
    desc: 'Long emerald-black trench coat worn in his earth-shaking clash against mentor Garp on Pirate Island.',
    arcLabel: 'Pirate Island Hachinosu',
  },
  skin_loki_underworld_chained_prince: {
    name: 'Elbaf Underworld Chained Prince (Ch.1130)',
    desc: 'Ancient Giant blood-crimson battle robes with silver snow-wolf fur while chained in Seastone beneath Treasure Tree Adam.',
    arcLabel: 'Elbaf Underworld',
  },
  skin_loki_sun_god_ragnarok: {
    name: 'Sun God of Ragnarok Destruction (Elbaf)',
    desc: 'Radiant white-and-gold divine vestments crackling with golden lightning as Loki claims the Sun God myth.',
    arcLabel: 'Elbaf Mythology',
  },
  skin_rayleigh_oro_jackson_prime: {
    name: 'Oro Jackson First Mate (Prime Era)',
    desc: 'Gold-trimmed crimson cloak worn by Prime Dark King Rayleigh fighting alongside Pirate King Roger at God Valley.',
    arcLabel: 'God Valley',
  },
  skin_rayleigh_sabaody_coating_master: {
    name: 'Sabaody Hidden Coating Mechanic',
    desc: 'Weathered silver cloak over simple blue-grey clothes when Rayleigh intercepted Admiral Kizaru at Sabaody.',
    arcLabel: 'Sabaody Archipelago',
  },
  skin_usopp_sogeking_enies_hero: {
    name: 'Sogeking · Golden Mantle of the Tower of Law',
    desc: 'Sun-gold-trimmed red cape and Sniper Island mask worn when shooting down the World Government flag at Enies Lobby.',
    arcLabel: 'Enies Lobby',
  },
  skin_chopper_pre_ts_enies_jacket: {
    name: 'Reindeer Doctor · Enies Lobby Red Jacket',
    desc: 'Classic white-zippered red leather jacket worn by Chopper during the mission to rescue Robin at Enies Lobby.',
    arcLabel: 'Enies Lobby',
  },
};

const RUNE_EN: Record<string, { name: string; desc: string }> = {
  rune_red_starter: {
    name: 'Red Rune I · Armament Haki',
    desc: 'Free starter rune boosting Attack Power and base Critical Rate.',
  },
  rune_red_swordsman: {
    name: 'Red Rune II · Keen Black Blade',
    desc: 'Increases sharp critical strike probability across all combos.',
  },
  rune_red_enma: {
    name: 'Red Rune III · Enma Fury',
    desc: 'Channels intense Haki to sharply boost Attack Power and Crit Rate.',
  },
  rune_red_kamusari: {
    name: 'Red Rune IV · Kamusari Slash',
    desc: 'Apex Yonko offense: surges Attack, Crit Rate, and Crit Damage.',
  },
  rune_red_nika_quest: {
    name: 'Mythic Rune · Sun God Nika',
    desc: 'Quest-exclusive rune: massively boosts Crit Rate and Rage generation.',
  },
  rune_red_quake_quest: {
    name: 'Mythic Rune · Whitebeard Quake',
    desc: 'Quest-exclusive rune: maximizes Attack Power and Critical Damage.',
  },
  rune_purple_starter: {
    name: 'Purple Rune I · Soru Flash Step',
    desc: 'Free starter rune boosting Move Speed and Critical Damage.',
  },
  rune_purple_string: {
    name: 'Purple Rune II · Doflamingo Crimson String',
    desc: 'Enhances Critical Damage and grants Lifesteal on every hit.',
  },
  rune_purple_conqueror: {
    name: 'Purple Rune III · Purple-Black Conqueror',
    desc: 'Strongly accelerates Rage gain and amplifies Critical Damage.',
  },
  rune_purple_lightspeed: {
    name: 'Purple Rune IV · Pika Pika Lightspeed',
    desc: 'Dash like light with relentless Crits and Cooldown Haste.',
  },
  rune_purple_phoenix_quest: {
    name: 'Mythic Rune · Phoenix Blue Flame',
    desc: 'Quest-exclusive rune: sustained Lifesteal, Move Speed, and rapid Rage gain.',
  },
  rune_purple_crit_quest: {
    name: 'Mythic Rune · Hawkeye Critical Sight',
    desc: 'Quest-exclusive rune: skyrockets both Critical Rate and Critical Damage.',
  },
  rune_green_starter: {
    name: 'Green Rune I · Iron Body Tekkai',
    desc: 'Free starter rune boosting Max HP and Cooldown Reduction.',
  },
  rune_green_room: {
    name: 'Green Rune II · Spatial ROOM',
    desc: 'Deeply reduces skill cooldowns for relentless ability chaining.',
  },
  rune_green_dragonscale: {
    name: 'Green Rune III · Kaido Dragon Scales',
    desc: 'Azure Dragon scales grant massive Max HP and Damage Reduction.',
  },
  rune_green_marineford: {
    name: 'Green Rune IV · Marineford Will',
    desc: 'Unbreakable durability: high HP, thick Armor, and rapid Cooldown Haste.',
  },
  rune_green_yonko_quest: {
    name: 'Mythic Rune · Emperor Bulwark',
    desc: 'Quest-exclusive rune: colossal Max HP paired with top-tier Armor and Haste.',
  },
  rune_green_victory_quest: {
    name: 'Mythic Rune · Aura of Victory',
    desc: 'Quest-exclusive rune: balances Max HP, Cooldown Haste, and combat Lifesteal.',
  },
};

const SCROLL_AND_VARIANT_EN: Record<string, { name: string; desc: string }> = {
  scroll_lucci_hand_pistol: {
    name: 'Shugan: Hand Pistol (CP0 Finger Gun)',
    desc: 'Closes in with Soru in the blink of an eye and pierces the guard with a leopard Haki finger gun.',
  },
  scroll_lucci_rokuogan_awakened: {
    name: 'Sai Dai Rin: Rokuogan (Six King Gun)',
    desc: 'Brings both hands together and fires a black-flame Rokushiki shockwave that crushes every guard.',
  },
  // Skill Variants (6)
  skill1_default: {
    name: 'Balanced Core Style',
    desc: 'Standard attack speed, reach, and damage balanced for every matchup.',
  },
  skill1_blitz: {
    name: 'Close-Quarters Rush Variant',
    desc: 'Reduces cooldown by 15% for relentless combo pressure in exchange for 12% less reach.',
  },
  skill1_sniper: {
    name: 'Long-Range Poke Variant',
    desc: 'Increases wave/projectile reach by 22% with a 14% longer cooldown.',
  },
  skill2_default: {
    name: 'Standard Super Style',
    desc: 'Classic guard-breaking damage and knockback when spending Rage Bars.',
  },
  skill2_breaker: {
    name: 'Guard Crusher Variant',
    desc: 'Boosts close-range strike power by 8% with a 10% tighter blast radius.',
  },
  skill2_vortex: {
    name: 'Wide Arena Control Variant',
    desc: 'Expands AoE crowd-control radius by 20% with 8% lower single-target damage.',
  },

  // 52 Skill Scrolls
  scroll_luffy_hawk_whip: {
    name: 'Gomu Gomu no Hawk Whip',
    desc: 'Sweeps a blazing Haki-coated leg in a rapid 360° arc, knocking back rushing foes.',
  },
  scroll_luffy_kong_organ: {
    name: 'Gomu Gomu no Kong Organ',
    desc: 'Unleashes a wide Haki-coated multi-fist cannon barrage (unlocked in Gear 3) that shatters enemy guard.',
  },
  scroll_zoro_shishi_sonson: {
    name: 'Ittoryu Iai: Shishi Sonson',
    desc: 'Flash-steps straight through the target with a razor-sharp Haki iaijutsu slash.',
  },
  scroll_zoro_rengoku_onigiri: {
    name: 'Santoryu: Rengoku Onigiri',
    desc: 'Purgatory three-sword cross slash infused with blazing Conqueror Haki.',
  },
  scroll_sanji_concasse: {
    name: 'Diable Jambe: Concasse',
    desc: 'Somersaults skyward and slams a flaming heel down to stun enemies in an area.',
  },
  scroll_sanji_party_table: {
    name: 'Party Table Kick Course',
    desc: 'Handstand spinning kick vortex sweeping 360° to launch surrounding foes.',
  },
  scroll_nami_thunderbolt_tempo: {
    name: 'Thunderbolt Tempo',
    desc: 'Summons an overhead storm cloud to strike distant enemies with armor-piercing lightning.',
  },
  scroll_nami_zeus_breeze: {
    name: 'Zeus Breeze Tempo',
    desc: 'Commands Zeus to unleash wide-area homing lightning gales across the arena.',
  },
  scroll_usopp_midori_devil: {
    name: 'Hissatsu Midori Boshi: Devil',
    desc: 'Fires a giant carnivorous Pop Green seed that ensnares and blasts back attackers.',
  },
  scroll_usopp_firebird_star: {
    name: 'Kabuto Firebird Star',
    desc: 'Launches a blazing Firebird arrow across the stage inflicting heavy burn.',
  },
  scroll_franky_radical_beam: {
    name: 'Franky Radical Beam',
    desc: 'Fires a Kizaru-grade armor-piercing laser beam straight across the battlefield.',
  },
  scroll_franky_fireball: {
    name: 'Fresh Fire: Cyborg Nova',
    desc: 'Breathes high-pressure fireballs across an area followed by a General Franky smash.',
  },
  scroll_robin_clutch: {
    name: 'Cien Fleur: Clutch',
    desc: 'Sprouts a hundred arms to lock down and snap enemy defense from any distance.',
  },
  scroll_robin_gigantesco_mano: {
    name: 'Mil Fleur: Gigantesco Mano',
    desc: 'Manifests colossal palms to crush the target zone into the arena floor.',
  },
  scroll_brook_soul_solid: {
    name: 'Soul Solid: Cold Blizzard',
    desc: 'Sweeps the Underworld chill sword to freeze the surrounding air.',
  },
  scroll_brook_yahazu_giri: {
    name: 'Hanauta Sancho: Yahazu Giri',
    desc: 'Dashes past the opponent faster than sight before humming three fatal sword notes.',
  },
  scroll_jinbe_buraikan: {
    name: 'Fish-Man Karate: Buraikan',
    desc: 'Fires a compressed water-cannon shockwave straight through any guard.',
  },
  scroll_jinbe_yarinami: {
    name: 'Kairyu Ipponzeoi & Yarinami',
    desc: 'Hurls a deep-sea spiraling current that slams and repels mid-range foes.',
  },
  scroll_boa_mero_mellow: {
    name: 'Mero Mero Mellow Beam',
    desc: 'Fires a long-range petrifying heart wave that interrupts and pierces defense.',
  },
  scroll_boa_slave_arrow: {
    name: 'Slave Arrow Volleys',
    desc: 'Unleashes a sweeping hail of Mero Mero arrows dominating mid-air space.',
  },
  scroll_law_gamma_knife: {
    name: 'ROOM: Gamma Knife',
    desc: 'Creates a green radiation blade that lunges forward and bypasses armor.',
  },
  scroll_law_shambles: {
    name: 'Takt & Shambles Cut',
    desc: 'Teleports instantaneously inside ROOM before delivering a wide launch slash.',
  },
  scroll_marco_phoenix_brand: {
    name: 'Fujin Ho-o: Phoenix Brand',
    desc: 'Soars on blue phoenix wings to deliver a blazing shockwave dropkick.',
  },
  scroll_marco_aoi_tori: {
    name: 'Aoi Tori · Blue Bird Blast',
    desc: 'Swirls regenerative blue flames into a mid-range Phoenix shockwave.',
  },
  scroll_doflamingo_overheat: {
    name: 'Ito Ito: Overheat Whip',
    desc: 'Snaps a superheated white string whip slicing straight down the arena lane.',
  },
  scroll_doflamingo_goshikito: {
    name: 'Goshikito · Five-Color Haki Strings',
    desc: 'Slashes with five Armament-hardened strings in a guard-tearing vortex.',
  },
  scroll_kizaru_yata_kagami: {
    name: 'Yata no Kagami Light Kick',
    desc: 'Reflects along a light beam to appear instantaneously for a lightspeed kick.',
  },
  scroll_kizaru_ama_murakumo: {
    name: 'Ama no Murakumo Cleave',
    desc: 'Condenses a blinding Pika Pika light sword for a sweeping radiant arc.',
  },
  scroll_akainu_inugami: {
    name: 'Inugami Guren · Magma Hound',
    desc: 'Launches a snarling hound-shaped wave of molten magma that scorches foes.',
  },
  scroll_akainu_meigo: {
    name: 'Meigo · Hell Hound Pierce',
    desc: 'Concentrates supreme magma into a devastating armor-piercing thrust.',
  },
  scroll_aokiji_ice_time: {
    name: 'Ice Time Capsule · Frost Prison',
    desc: 'Freezes the surrounding ground in jagged ice spikes to halt incoming rushes.',
  },
  scroll_aokiji_partisan: {
    name: 'Ice Block: Partisan',
    desc: 'Summons rows of Hie Hie ice lances firing relentlessly across long range.',
  },
  scroll_kaido_bolo_breath: {
    name: 'Azure Dragon: Bolo Breath',
    desc: 'Unleashes a colossal Dragon Breath heat beam blasting across a wide zone.',
  },
  scroll_kaido_kaifu_ragnaraku: {
    name: 'Kaifu · Haki Wind Scythes',
    desc: 'Sweeps slicing Azure Dragon wind blades before slamming the Conqueror kanabo.',
  },
  scroll_bigmom_heavenly_fire: {
    name: 'Prometheus: Heavenly Fire',
    desc: 'Drops Sun Homie Prometheus in a massive fiery explosion covering the arena.',
  },
  scroll_bigmom_ikoku: {
    name: 'Ikoku Sovereignty',
    desc: 'Swings Napoleon to launch a Giant Elbaf shockwave spanning the entire screen.',
  },
  scroll_loki_mjolnir_tempest: {
    name: 'Ratatoskr · Thunder Squirrel Hammer',
    desc: 'Channels Ragnir and Ratatoskr to rain piercing lightning across the arena.',
  },
  scroll_loki_yggr_frost_volt: {
    name: 'Nidhoggr · Yggdrasil Black Lightning Storm',
    desc: 'Summons Nidhoggr’s black lightning tempest gnawing Yggdrasil’s roots to shatter all guard.',
  },
  scroll_shanks_divine_slash: {
    name: 'Kamusari · Divine Departure',
    desc: 'Swings Gryphon to unleash a crimson Conqueror shockwave shattering all defense.',
  },
  scroll_shanks_haoshoku_burst: {
    name: 'Haoshoku Observation Crush',
    desc: 'Detonates a Conqueror Haki dome that crushes focus and repels nearby foes.',
  },
  scroll_garp_fist_of_love: {
    name: 'Fist of Love · Iron Surge',
    desc: 'Dashes in at blinding speed with a black-Haki Fist of Love piercing straight through guard.',
  },
  scroll_garp_fist_meteor: {
    name: 'Galaxy Divide · Island Splitter',
    desc: 'Leaps skyward to slam a seismic Conqueror punch splitting the arena floor.',
  },
  scroll_whitebeard_kabutowari: {
    name: 'Gura Gura: Kabutowari',
    desc: 'Shatters the air directly in front of the enemy with a crushing quake shockwave.',
  },
  scroll_whitebeard_shima_yurashi: {
    name: 'Shima Yurashi · Island Shaker',
    desc: 'Swings Murakumogiri to tilt the sea itself in a massive arena-wide tremor.',
  },
  scroll_roger_kamusari_wave: {
    name: 'Ace: Kamusari Wave',
    desc: 'Swings supreme blade Ace to fire a golden Conqueror wave blowing away all obstacles.',
  },
  scroll_roger_haoshoku_crack: {
    name: 'Pirate King: Heaven Split',
    desc: 'Focuses Pirate King Haki to cleave the sky with a wide seismic slash.',
  },
  scroll_luffy_post_ts_red_roc: {
    name: 'Gomu Gomu no Red Roc Blitz',
    desc: 'Charges forward with a giant Ryuo-infused flaming fist that blasts enemy lines.',
  },
  scroll_luffy_post_ts_dawn_whip: {
    name: 'Gomu Gomu no Dawn Whip 360°',
    desc: 'Spins an elastic Sun God whip kick sweeping away all surrounding enemies.',
  },
  scroll_zoro_pre_ts_tatsumaki: {
    name: 'Santoryu: Tatsumaki Dragon Twister',
    desc: 'Spins three blades into a cutting tornado launching targets high into the air.',
  },
  scroll_zoro_pre_ts_hiryuu_kaen: {
    name: 'Ittoryu: Hiryuu Kaen',
    desc: 'Leaps down with a Flying Dragon Blaze slash igniting foes in blue flame.',
  },
  scroll_sanji_pre_ts_veau_shot: {
    name: 'Veau Shot · Armor-Piercing Kick',
    desc: 'Rockets through the air with a chest-crushing kick that shatters enemy guard.',
  },
  scroll_sanji_pre_ts_frit_assorti: {
    name: 'Diable Jambe: Frit Assorti',
    desc: 'Fires three rising spirals of blazing kick shockwaves halting aerial approaches.',
  },
  scroll_chopper_kokutei_roseo: {
    name: 'Kokutei Roseo · Cherry Blossom Stamp',
    desc: 'Lunges in Arm Point to carve cherry-blossom hoof strikes through guard.',
  },
  scroll_chopper_kokutei_palme: {
    name: 'Monster Kokutei Palme',
    desc: 'Slams a giant Monster palm sending tremors across the surrounding arena.',
  },
  scroll_enel_el_thor: {
    name: 'Goro Goro: El Thor',
    desc: 'Calls down a towering divine lightning pillar from afar.',
  },
  scroll_enel_kari_burst: {
    name: 'Kari · Superheated Thunder Burst',
    desc: 'Superheats surrounding air into an electromagnetic blast repelling attackers.',
  },
  scroll_magellan_hydra_wave: {
    name: 'Doku Doku: Hydra Surge',
    desc: 'Unleashes giant purple venom dragons sweeping forward and draining HP.',
  },
  scroll_magellan_venom_road: {
    name: 'Venom Road · Toxic Dragon Dash',
    desc: 'Glides rapidly inside a venom dragon to crush enemy defense up close.',
  },
  scroll_ace_hiken_cannon: {
    name: 'Mera Mera: Hiken (Fire Fist)',
    desc: 'Transforms his fist into a colossal fire cannon capable of scorching five warships.',
  },
  scroll_ace_enkai_hibashira: {
    name: 'Enkai: Hibashira (Flame Pillar)',
    desc: 'Coils flames around himself before erupting into a towering anti-rush fire pillar.',
  },
  scroll_katakuri_muso_donuts: {
    name: 'Muso Donuts: Chikara Mochi',
    desc: 'Opens floating Mochi rings to fire iron-hard Haki-coated square fists.',
  },
  scroll_katakuri_zangiri_spin: {
    name: 'Zangiri Mochi · Spiked Haki Wheel',
    desc: 'Rolls into a high-speed spiked Mochi wheel crushing enemies into the floor.',
  },
  scroll_fujitora_moko_wave: {
    name: 'Juryokuto: Moko (Raging Gravity Tiger)',
    desc: 'Draws his cane sword to unleash a horizontal gravity wave clearing everything ahead.',
  },
  scroll_fujitora_meteor_drop: {
    name: 'Zushi Zushi: Meteor Summon',
    desc: 'Pulls a blazing meteor straight from orbit to detonate the target zone.',
  },
  scroll_sengoku_buddha_palm: {
    name: 'Daibutsu: Golden Shockwave Palm',
    desc: 'Thrusts a Great Buddha palm unleashing golden shockwaves that shatter any defense.',
  },
  scroll_sengoku_nirvana_quake: {
    name: 'Buddha Light · Marineford Suppression',
    desc: 'Stomps with Golden Buddha radiance to trigger an arena-shaking shockwave.',
  },
  scroll_blackbeard_kurouzu_pull: {
    name: 'Yami Yami: Kurouzu Crush',
    desc: 'Creates a black-hole vortex pulling foes straight into a close-range Gura quake punch.',
  },
  scroll_blackbeard_dual_cataclysm: {
    name: 'Dual Fruits: Darkness & Seaquake',
    desc: 'Spreads Black Hole darkness underfoot while shattering the air to launch the stage.',
  },
  scroll_smoker_white_snake: {
    name: 'Moku Moku: White Snake',
    desc: 'Fires a homing white smoke serpent that coils around foes into Jutte range.',
  },
  scroll_smoker_jutte_seastone: {
    name: 'Nanashaku Jutte: Seastone Lock',
    desc: 'Propels forward with White Launcher and drives the Seastone Jutte through guard.',
  },
  scroll_rayleigh_internal_palm: {
    name: 'Advanced Ryuo: Internal Destruction',
    desc: 'Closes in at flash speed to detonate Armament Haki inside the target’s guard.',
  },
  scroll_rayleigh_light_intercept: {
    name: 'Dark King: Lightspeed Intercept',
    desc: 'Cuts across enemy attacks fast enough to halt Admiral Kizaru at Sabaody.',
  },
  scroll_nami_pre_ts_thunderbolt: {
    name: 'Thunderbolt Tempo · Sky Strike',
    desc: 'Fires Thunder Charge bubbles to trigger a dark cloud lightning strike overhead.',
  },
  scroll_usopp_sogeking_firebird: {
    name: 'Kabuto: Hi no Tori Boshi',
    desc: 'Launches a giant blazing firebird from the five-pronged Kabuto at long range.',
  },
  scroll_chopper_pre_ts_roseo: {
    name: 'Arm Point: Kokutei Roseo Metel',
    desc: 'Channels Arm Point muscle for a sakura-stamped hoof barrage.',
  },
  scroll_robin_pre_ts_cien_fleur: {
    name: 'Cien Fleur: Delphinium Clutch',
    desc: 'Blooms a hundred arms to roll and lock the opponent’s spine.',
  },
  scroll_franky_pre_ts_coup_de_vent: {
    name: 'BF-36: Max Cola Coup de Vent',
    desc: 'Connects twin forearms into a compressed air cannon blowing away whole shipyards.',
  },
  scroll_brook_pre_ts_yahazu_giri: {
    name: 'Hanauta Sancho: Yahazu Giri',
    desc: 'Slashes past unseen — three paces later, the delayed cut erupts.',
  },
  scroll_nami_pre_ts_mirage_cyclone: {
    name: 'Mirage & Cyclone Tempo',
    desc: 'Creates heat-mirage decoys paired with boomerang cyclones to repel rushers.',
  },
  scroll_usopp_sogeking_atlas_impact: {
    name: 'Impact Dial & Atlas Suisei',
    desc: 'Absorbs shock via Skypiea Impact Dial before firing a giant beetle-horn comet.',
  },
  scroll_chopper_pre_ts_horn_colon: {
    name: 'Horn Point: Roseo Colonnade',
    desc: 'Grows colossal antlers to gore and launch multiple enemies skyward.',
  },
  scroll_robin_pre_ts_wing_slap: {
    name: 'Cien Fleur: Wing & Ocho Clutch',
    desc: 'Spreads hundred-arm wings to evade and lock foes from mid-air.',
  },
  scroll_franky_pre_ts_strong_right: {
    name: 'Strong Right & Fresh Fire',
    desc: 'Launches a chained iron fist to reel foes in before scorching them with flames.',
  },
  scroll_brook_pre_ts_lullaby_flanc: {
    name: 'Nemuriuta Flanc · Lullaby Parry',
    desc: 'Plays a violin lullaby on his blade to daze foes before a precise frost thrust.',
  },
};

const SKILL_RAW_EN: Record<string, string> = {
  'Gomu Gomu no Storm (Bão Quyền Alabasta)': 'Gomu Gomu no Storm (Alabasta Fist Tempest)',
  'Ý Chí Mũ Rơm: Jet Gatling Tuyệt Mệnh': 'Straw Hat Will: Desperation Jet Gatling',
  'Gomu Gomu no Golden Rifle (Chuông Vàng Skypiea)': 'Gomu Gomu no Golden Rifle (Skypiea Golden Bell)',
  'Haki Bá Vương: Gomu Gomu no Supreme Red Roc': "Conqueror's Haki: Gomu Gomu no Supreme Red Roc",
  'Nhịp Trống Giải Phóng: Dawn Star Storm': 'Drums of Liberation: Dawn Star Storm',
  'Gomu Gomu no Mole Pistol (Đất Cao Su Đột Kích)!': 'Gomu Gomu no Mole Pistol (Rubber Ground Ambush)!',
  'Gomu Gomu no Kaminari (Nắm Sấm Sét Ném Tầm Xa)!': 'Gomu Gomu no Kaminari (Thrown Lightning Bolt)!',
  'Gomu Gomu no Gigant Stomp (Thần Nika Hóa Khổng Lồ)!': 'Gomu Gomu no Gigant Stomp (Sun God Nika Titan)!',
  'Santoryu: Oni Giri (Quỷ Trảm)': 'Santoryu: Oni Giri (Demon Slash)',
  'Tatsumaki (Long Quyển Phong)': 'Tatsumaki (Dragon Twister)',
  'Yaki Oni Giri (Hỏa Quỷ Trảm)': 'Yaki Oni Giri (Flaming Demon Slash)',
  'Ittoryu Iai: Shishi Sonson (Chém Thép)': 'Ittoryu Iai: Shishi Sonson (Steel Cutter)',
  'Kyutoryu Asura: Makyusen Bão Kiếm': 'Kyutoryu Asura: Makyusen Sword Tempest',
  'Sai Kuru (Tê Giác Xoáy)': 'Sai Kuru (Rhino Cycle)',
  'Ittoryu Iai: Shishi Sonson (Sư Tử Ca)': 'Ittoryu Iai: Shishi Sonson (Lion Song)',
  'Taka Nami (Ưng Ba)': 'Taka Nami (Hawk Wave)',
  'Hiryuu Kaen: Phi Long Hỏa Diễm!': 'Hiryuu Kaen: Flying Dragon Blaze!',
  'Asura: Ugui (Chín Đao Xuyên Sương) EX': 'Asura: Ugui (Nine-Blade Mist Drill) EX',
  'Asura: Senjin (Cửu Nhận Trảm)': 'Asura: Senjin (Nine-Flash Slash)',
  'Kyutoryu Asura: Ichibugin (Nhất Vụ Ngân)!': 'Kyutoryu Asura: Ichibugin (One Mist Silver)!',
  'Veau Shot (Bê Cước Xuyên Tâm)': 'Veau Shot (Heart-Piercing Kick)',
  'Tinh Thần Hiệp Sĩ: Flambage Shot Tuyệt Đỉnh': 'Chivalric Spirit: Apex Flambage Shot',
  'Mirage Tempo (Ảo Ảnh Khúc Xạ)': 'Mirage Tempo (Refraction Illusion)',
  'Cyclone Tempo (Lốc Xoáy Boomerang)': 'Cyclone Tempo (Boomerang Gale)',
  'Thunderbolt Tempo (Sấm Sét Trời Giáng)': 'Thunderbolt Tempo (Heavenly Lightning)',
  'Tornado Tempo: Mũi Khoan Gió Xoáy Alabasta!': 'Tornado Tempo: Alabasta Cyclone Drill!',
  'Mirage Fata Morgana: Năm Ảo Ảnh Giật Sét': 'Mirage Fata Morgana: Five-Clone Thunder',
  'Dark Cloud Tempo: Thunder Lance Xuyên Thủng Enies Lobby!': 'Dark Cloud Tempo: Enies Lobby Thunder Lance!',
  'Mirage Tempo: Fata Morgana (5 Phân Thân)': 'Mirage Tempo: Fata Morgana (5 Illusions)',
  'Dark Cloud Tempo (Mây Đen Lôi Tích)': 'Dark Cloud Tempo (Charged Storm Cloud)',
  'Kayaku Boshi Sanrenpatsu (Đạn Nổ Liên Hoàn) EX': 'Kayaku Boshi Sanrenpatsu (Triple Gunpowder Star) EX',
  'Makibishi Jigoku (Bẫy Đinh Sắt & Khói Mù)': 'Makibishi Jigoku (Caltrop & Smoke Trap)',
  'Impact Dial: Phản Chấn Mười Lần Water 7!': 'Impact Dial: Tenfold Water 7 Shockwave!',
  'Skypiea Impact Dial: Mười Lần Phản Chấn!': 'Skypiea Impact Dial: Tenfold Recoil!',
  'Sogeking Tháp Tư Pháp: Kabuto Hỏa Điểu Tinh Thiêu Cờ!': 'Sogeking Tower of Law: Kabuto Firebird Flag Burner!',
  'Kabuto: Ryuseigun (Mưa Sao Băng Thuốc Nổ) EX': 'Kabuto: Ryuseigun (Explosive Meteor Shower) EX',
  'Kabuto: Atlas Suisei (Bốn Sao Chổi Xung Kích)': 'Kabuto: Atlas Suisei (Four-Horned Comet)',
  'Himawari Boshi (Ngũ Tinh Bộc Phá)': 'Himawari Boshi (Five-Pointed Burst)',
  'Franky Centaur: Lao Húc Bốn Chân!': 'Franky Centaur: Four-Legged Charge!',
  'Kabuto: Hi no Tori Boshi (Hỏa Điểu Tinh)!': 'Kabuto: Hi no Tori Boshi (Firebird Star)!',
  'Brain Point: Scope (Dò Điểm Yếu)': 'Brain Point: Scope (Weak-Spot Scan)',
  'Scope -> Kokutei Cross (Móng Guốc Chữ Thập)!': 'Scope -> Kokutei Cross (Cloven Rose)!',
  'Viên Rumble Ball Thứ 3: Berserk Monster Point Nổi Điên!': '3rd Rumble Ball: Berserk Monster Point Rampage!',
  'Kokutei Roseo Metel (Mưa Hoa Anh Đào) EX': 'Kokutei Roseo Metel (Cherry Blossom Flurry) EX',
  'Kokutei Roseo (Khắc Ấn Anh Đào)': 'Kokutei Roseo (Blossom Hoof Stamp)',
  'Kokutei Roseo Metel: Toàn Lực Đảo Drum!': 'Kokutei Roseo Metel: Full-Force Drum Island!',
  'Berserk Cloven Throw (Ném Bay Kumadori)': 'Berserk Cloven Throw',
  'Seis Fleur: Clutch (Khóa Bẻ Cột Sống)': 'Seis Fleur: Clutch (Spine Lock)',
  'Treinta Fleur: Strangle (Siết Hàng Loạt)': 'Treinta Fleur: Strangle (Chain Bind)',
  'Ý Chí Ohara Enies Lobby: Cien Fleur Delphinium!': 'Will of Ohara Enies Lobby: Cien Fleur Delphinium!',
  'Seis Fleur: Clutch Bẻ Cột Sống': 'Seis Fleur: Spine-Snap Clutch',
  'Strong Right (Nắm Đấm Xích Thép)': 'Strong Right (Chained Iron Fist)',
  'Fresh Fire (Súng Phun Lửa Miệng)': 'Fresh Fire (Flamethrower Breath)',
  'Strong Hammer (Thiết Quyền Bóc Găng)': 'Strong Hammer (Iron Fist Smash)',
  '70mm Cola: Coup de Vent (Phong Lai Pháo)!': '70mm Cola: Coup de Vent (Wind Blast Cannon)!',
  '3 Bình Lạnh BF-36: Max 1.5 Liter Coup de Vent!': '3 Chilled Bottles BF-36: Max 1.5L Coup de Vent!',
  'Polka Remise (Liên Hoàn Đâm Kiếm) EX': 'Polka Remise (Rapid Thrust Volley) EX',
  'Gavotte Bond en Avant (Lướt Đâm Tốc Độ)': 'Gavotte Bond en Avant (Flash Lunge)',
  'Nemuriuta Flanc (Violin Khúc Ru Ngủ)': 'Nemuriuta Flanc (Violin Lullaby)',
  'Aubade Coup Droit (Kiếm Khí Xuyên Không)': 'Aubade Coup Droit (Piercing Thrust Wave)',
  'Swallow Bond en Avant (Én Liệng Bổ Nhào)': 'Swallow Bond en Avant (Diving Strike)',
  'Prelude Au Fer (Phá Kiếm Phòng Ngự)': 'Prelude Au Fer (Guard Disarm)',
  'Aubade Coup Droit (Kiếm Khí Xuyên Thấu)': 'Aubade Coup Droit (Piercing Thrust)',
  'Kokutei Roseo Metel (Mưa Hoa Anh Đào)!': 'Kokutei Roseo Metel (Cherry Blossom Rain)!',
  'Monster Point: Cuồng Nộ Đảo Tư Pháp': 'Monster Point: Judicial Island Rampage',
  'Bạo Chúa Gầm Vang (Monster Roar)': 'Tyrant Monster Roar',
  'Kokutei: Palme (Bạo Chưởng Khổng Lồ)': 'Kokutei: Palme (Colossal Hoof Palm)',
  'Monster Point: Bạo Chúa Nghiền Nát!': 'Monster Point: Tyrant Crush!',
  'Coup de Vent (Phong Lai Pháo)': 'Coup de Vent (Air Blast Cannon)',
  'Franky Radical Beam: Pháo Laser Hyperion!': 'Franky Radical Beam: Hyperion Laser!',
  'Super Coup de Vent (Đại Phong Pháo)': 'Super Coup de Vent (Mega Wind Cannon)',
  'General Left (Hỏa Tiễn Nắm Đấm)': 'General Left (Rocket Fist)',
  'General Cannon: Đại Pháo Thiết Giáp BF-38!': 'General Cannon: Iron Pirate BF-38!',
  'White Blow (Bạch Quyền Khói Trắng) EX': 'White Blow (White Smoke Punch) EX',
  'White Launcher (Phản Lực Khói Trắng)': 'White Launcher (Smoke Jet Rush)',
  'White Vine (Vòng Xoáy Khói Bắt Giữ)': 'White Vine (Smoke Capture Coil)',
  'White Snake (Bạch Xà Truy Đuổi)': 'White Snake (Homing Smoke Serpent)',
  'Sea-Prism Jutte Takedown (Đập Đá Biển)': 'Sea-Prism Jutte Takedown',
  'White Out: Khói Trắng Khóa Chặt & Hải Lâu Thạch!': 'White Out: Smoke Lockdown & Seastone Slam!',
  'Bạch Yên Trói Buộc: White Out & Sea-Prism Slam': 'White Smoke Bind: White Out & Sea-Prism Slam',
  'Công Lý G-5: White Launcher Đại Bão Khói Đá Biển': 'G-5 Justice: White Launcher Seastone Storm',
  'Nanashaku Jutte: Khóa Cứng Hải Lâu Thạch': 'Nanashaku Jutte: Seastone Lockdown',
  'Higan (Súng Lửa Liên Thanh) EX': 'Higan (Rapid Fire Pistols) EX',
  'Enkai: Hibashira (Hỏa Trụ Xoáy)': 'Enkai: Hibashira (Swirling Flame Pillar)',
  'Hiken (Hỏa Quyền Xuyên Phá)': 'Hiken (Piercing Fire Fist)',
  'Jujika (Thập Tự Hỏa Phán Quyết)': 'Jujika (Fire Cross Judgment)',
  'Shinka: Shiranui (Song Thương Lửa)': 'Shinka: Shiranui (Twin Flame Spears)',
  'Kyokaen & Hiken: Đại Hỏa Hải!': 'Kyokaen & Hiken: Great Sea of Flames!',
  'Ý Chí Hỏa Quyền: Kyokaen & Hiken Burst': 'Will of Fire Fist: Kyokaen & Hiken Burst',
  'Dai Enkai: Entei Mặt Trời Lửa Cuối Cùng': 'Dai Enkai: Entei Final Solar Flame',
  'Jujika & Shiranui Thập Tự Lửa': 'Jujika & Shiranui Flame Cross',
  'Kagero (Dương Viêm Phá Kích)': 'Kagero (Solar Flare Blast)',
  'Enjomo (Tường Lửa Vây Thành)': 'Enjomo (Ring of Fire)',
  'Hotarubi: Hidaruma (Hỏa Đạt Ma Nổ)': 'Hotarubi: Hidaruma (Explosive Fireflies)',
  'Hidaruma: Vạn Đom Đóm Lửa Tận Diệt!': 'Hidaruma: Ten Thousand Fireflies!',
  'Sovereign Hiken: Niềm Kiêu Hãnh Râu Trắng': 'Sovereign Hiken: Whitebeard’s Pride',
  'Dai Enkai: Entei (Đại Viêm Đế Mặt Trời Lửa)!': 'Dai Enkai: Entei (Great Flame Emperor)!',
  'Kari (Sấm Nổ Nhiệt Quang 360°)': 'Kari (360° Thermal Thunder Burst)',
  '30 Million Volt Hino (Lôi Điểu)': '30 Million Volt Hino (Thunder Bird)',
  'El Thor (Phán Quyết Của Chúa)': 'El Thor (God’s Judgment)',
  'Gloam Paddling: Trượng Vàng Nóng Chảy': 'Gloam Paddling: Molten Gold Staff',
  'Mamaragan: Vạn Lôi Thiên Phạt!': 'Mamaragan: Ten Thousand Thunderbolts!',
  '200 Triệu Volt: Divine El Thor Pillar': '200M Volt: Divine El Thor Pillar',
  'Mamaragan & Đại Lôi Nghinh Raigo Xóa Đảo': 'Mamaragan & Great Raigo Island Eraser',
  'Gloam Paddling: Đinh Ba Lôi Nhiệt Xuyên Tâm': 'Gloam Paddling: Superheated Thunder Trident',
  'Kiten (Lôi Thú Bách Vũ)': 'Kiten (Thunder Beast)',
  '60 Million Volt Julungul (Lôi Long)': '60 Million Volt Julungul (Thunder Dragon)',
  'Raigo: Đại Cầu Lôi Vân Xóa Đảo!': 'Raigo: Island-Erasing Thunder Sphere!',
  '200 Triệu Volt Amaru: Đại Lôi Nghinh Raigo!': '200M Volt Amaru: Great Thunder Raigo!',
  'Chloro Ball (Đạn Khí Độc Nổ) EX': 'Chloro Ball (Toxic Gas Orb) EX',
  'Venom Road (Thủy Đạo Độc Long)': 'Venom Road (Venom Dragon Surge)',
  'Doku Gumo (Mây Mù Độc Nhện)': 'Doku Gumo (Venom Spider Cloud)',
  'Hydra: Tam Đầu Độc Long Xung Kích': 'Hydra: Three-Headed Venom Charge',
  'Doku Fugu (Đại Độc Cầu Cá Nóc)': 'Doku Fugu (Giant Blowfish Venom Orb)',
  'Hydra Flood: Đại Hồng Thủy Địa Ngục Impel Down!': 'Hydra Flood: Impel Down Venom Deluge!',
  'Venom Demon: Đại Hồng Thủy Tầng 6 Impel Down': 'Venom Demon: Level 6 Impel Down Deluge',
  'Jigoku no Shinpan: Độc Chưởng Ăn Mòn': 'Jigoku no Shinpan: Corrosive Venom Palm',
  'Jigoku no Shinpan (Phán Quyết Địa Ngục)': 'Jigoku no Shinpan (Judgment of Hell)',
  'Bluebird: Hỏa Cước Xuyên Phá': 'Bluebird: Piercing Flame Kick',
  'Hoou-in: Dấu Ấn Phượng Hoàng': 'Hoou-in: Phoenix Seal',
  'Phoenix Brand: Xung Chấn Lửa Xanh': 'Phoenix Brand: Blue Flame Shockwave',
  'Goshikito (Ngũ Sắc Tơ) EX': 'Goshikito (Five-Color Strings) EX',
  'Tamaito (Đạn Tơ Xoáy)': 'Tamaito (Spiral String Shot)',
  'Overheat: Roi Tơ Siêu Nhiệt': 'Overheat: Superheated String Whip',
  'Ever White: Đồng Hóa Đấu Trường': 'Ever White: Arena String Assimilation',
  'Break White: Sóng Tơ Khổng Lồ': 'Break White: Colossal String Wave',
  'Torikago: Lồng Chim Tử Thần': 'Torikago: Death Birdcage',
  'God Thread: 16 Mũi Tơ Thần Thánh': 'God Thread: 16 Holy Bullets',
  'Yanagi Mochi (Mưa Chân Mochi) EX': 'Yanagi Mochi (Mochi Leg Barrage) EX',
  'Mogura: Mochi Thrust (Xuyên Tâm Đinh Ba)': 'Mogura: Mochi Trident Thrust',
  'Yaki Mochi (Nắm Đấm Mochi Nổ Cháy)': 'Yaki Mochi (Blazing Mochi Fist)',
  'Kaku Mochi (Phương Khối Haki Cứng)': 'Kaku Mochi (Edged Haki Block)',
  'Thấu Thị Tương Lai: Muso Chikara Mochi': 'Future Sight: Muso Chikara Mochi',
  'Zangiri Mochi Bá Vương: Thế Giới Gương Sụp Đổ': 'Conqueror Zangiri Mochi: Mirror World Collapse',
  'Mogura & Yaki Mochi Nổ Cháy': 'Mogura & Blazing Yaki Mochi',
  'Kagami Mochi (Sập Tường Gương)': 'Kagami Mochi (Mirror Wall Collapse)',
  'Muso Donuts: Song Quyền Chikara Mochi': 'Muso Donuts: Twin Chikara Mochi Fists',
  'Awakened Muso Donuts: Thế Giới Mochi!': 'Awakened Muso Donuts: World of Mochi!',
  'Zangiri Mochi: Bá Vương Nghiền Nát!': 'Zangiri Mochi: Conqueror Crush!',
  'Gravito: Vòng Trọng Trường EX': 'Gravito: Gravity Field Ring EX',
  'Juryokuto: Moko (Mãnh Hổ Trọng Lực)': 'Juryokuto: Moko (Raging Gravity Tiger)',
  'Gravity Well: Hố Sâu Vạn Cân': 'Gravity Well: Abyssal Crush',
  'Juryokuto: Moko Phá Vỡ Không Gian': 'Juryokuto: Space-Shattering Moko',
  'Tengai Shinsei: Song Tinh Vẫn Thạch Diệt Thế': 'Tengai Shinsei: Twin Cataclysmic Meteors',
  'Abare Himatsuri: Nén Trọng Trường 100G': 'Abare Himatsuri: 100G Gravity Compression',
  'Abare Himatsuri: Cưỡi Đá Lướt Tới': 'Abare Himatsuri: Stone-Surf Charge',
  'Jigoku Tabi: Trọng Trường Địa Ngục 100G': 'Jigoku Tabi: 100G Hell Gravity',
  'Mưa Vẫn Thạch Dressrosa: Thiên Phạt!': 'Dressrosa Meteor Shower: Divine Wrath!',
  'Supreme Moko: Hổ Trảm Xé Không Gian': 'Supreme Moko: Space-Rending Tiger Slash',
  'Thiên Thạch Vũ Trụ: Tengai Shinsei!': 'Cosmic Meteor: Tengai Shinsei!',
  'Maser Cannon: Misery Tam Hợp': 'Maser Cannon: Three-Homie Misery',
  'Song Hợp Prometheus & Zeus: Heavenly Sun & Thunder Raid': 'Prometheus & Zeus Fusion: Heavenly Sun & Thunder Raid',
  'Mama-mamama! Đại Hoàng Hậu Prometheus, Zeus & Cognac Diệt Thế': 'Mama-mamama! Great Queen Prometheus, Zeus & Cognac',
  'Cognac Napoleon: Haki Bá Vương Hoàng Đế Trảm': 'Cognac Napoleon: Conqueror Emperor Slash',
  'Cưỡi Lôi Vân Zeus: Emperor Thunder Raid': 'Zeus Cloud Ride: Emperor Thunder Raid',
  'Raitei: Zeus & Big Mom Lôi Hoàng Giáng Thế': 'Raitei: Zeus & Big Mom Thunder Descent',
  'Cognac Napoleon: Haki Bá Vương Chấn Địa': 'Cognac Napoleon: Earth-Shaking Conqueror Slash',
  'Uy Quốc Bá Hải: Misery Hồng Liên Đại Trảm!': 'Ikoku Sovereignty: Misery Crimson Great Slash!',
  'Ragnir: Liên Hoàn Búa Sấm Elbaf EX': 'Ragnir: Elbaf Thunder Hammer Barrage EX',
  'Ragnir: Phóng Búa Lôi Đình Elbaf': 'Ragnir: Elbaf Thunder Hammer Throw',
  'Xiềng Xích Hải Lâu Thạch Quét Ngang': 'Seastone Chain Wide Sweep',
  'Minh Giới Elbaf: Đập Vỡ Cây Thế Giới': 'Elbaf Underworld: World Tree Slam',
  'Ragnir Hắc Lôi Phá Giáp': 'Ragnir Black Lightning Armor Break',
  'Ragnir: Thiên Phạt Sấm Sét Yggdrasil!': 'Ragnir: Yggdrasil Thunder Judgment!',
  'Final Ragnarok: Nidhoggr Nuốt Chửng Hoàng Hôn': 'Final Ragnarok: Nidhoggr Dusk Devourer',
  'Final Shima Yurashi: Đại Địa Chấn Marineford': 'Final Shima Yurashi: Great Marineford Quake',
  'Đòn Kết Liễu': 'Execution Finisher',
  'Chế Độ Đại Tướng Giáp Sắt: Bùng Nổ': 'Iron General Mode: Surge',
  'Bất Tử Lửa Xanh: Bùng Nổ': 'Immortal Blue Flame: Surge',
  'Thức Tỉnh 16 Mũi Thần Thánh: Bùng Nổ': '16 Holy Bullets Awakening: Surge',
  'Thức Tỉnh Hắc Hỏa: Bùng Nổ': 'Black Flame Awakening: Surge',
  'Giải Ấn Xiềng Xích · Rồng Thần Thoại: Bùng Nổ': 'Unchained Mythic Dragon: Surge',
  'Đỉnh Cao Marineford: Bùng Nổ': 'Marineford Prime: Surge',
  // French names keep their accents in English.
  'Concassé Meteor Drop': 'Concassé Meteor Drop',
  'Concassé Heel Drop': 'Concassé Heel Drop',
  'Diable Jambe: Concassé Meteor': 'Diable Jambe: Concassé Meteor',
  'Poêle à Frire: Spectre': 'Poêle à Frire: Spectre',
  'Ifrit: Basse Côte Blitz': 'Ifrit: Basse Côte Blitz',
  'Collier & Épaule Rush': 'Collier & Épaule Rush',
  'Trois Points Découpage Full Course!': 'Trois Points Découpage Full Course!',
  'Ragnir Unchained: Vạn Lôi Chùy Kích EX': 'Ragnir Unchained: Ten-Thousand Thunder Strikes EX',
  'Lôi Chùy Xung Kích Xé Rách Minh Giới': 'Thunder Hammer Charge Rending the Underworld',
  'Bão Xoáy Hắc Lôi Ragnir 360°': '360° Ragnir Black Lightning Cyclone',
  'Thương Sấm Hoàng Kim Phóng Xuất': 'Golden Thunder Spear Launch',
  'Chấn Động Rễ Cây Thần Yggdrasil': 'Yggdrasil World-Root Tremor',
  'Cột Sét Đen Phán Quyết Elbaf': 'Elbaf Black Lightning Judgment Pillar',
  'Ragnir Thức Tỉnh: Lôi Đình Ragnarok!': 'Ragnir Awakened: Ragnarok Thunderclap!',
  'Hắc Long Trảo & Kim Nhãn Lôi Kích EX': 'Black Dragon Claw & Golden-Eye Lightning EX',
  'Đôi Cánh Dơi Hắc Long Cuồng Phong': 'Black Dragon Bat-Wing Tempest',
  'Đuôi Gai Hắc Long Quét Phăng Chiến Tuyến': 'Spiked Black Dragon Tail Sweep',
  'Sừng Trái Quấn Băng · Hắc Hỏa Lôi Xung': 'Ice-Bound Left Horn · Black Flame Lightning Surge',
  'Bán Long Giáng Thế Nghiền Nát Đại Địa': 'Half-Dragon Descent Crushing the Earth',
  'Mắt Lửa Hoàng Kim · Hắc Lôi Bộc Phá': 'Golden Flame Eyes · Black Lightning Burst',
  'Nidhoggr Hybrid: Hắc Dực Hoàng Nhãn Hủy Diệt!': 'Nidhoggr Hybrid: Black-Winged Golden-Eye Ruin!',
  'Nidhoggr Hắc Long Nha & Kim Nhãn Lôi Bão EX': 'Nidhoggr Black Fang & Golden-Eye Storm EX',
  'Hắc Long Nidhoggr Sải Cánh Bổ Nhào': 'Black Dragon Nidhoggr Winged Dive',
  'Cánh Dơi Khổng Lồ · Bão Lửa Đen Ragnarok': 'Colossal Bat Wings · Ragnarok Black Firestorm',
  'Nidhoggr: Hơi Thở Hắc Diễm & Sét Hoàng Kim': 'Nidhoggr: Black Flame & Golden Lightning Breath',
  'Sừng Băng Trắng Hắc Long · Gặm Nát Rễ Yggdrasil': 'Ice-Horned Nidhoggr · Gnawing Yggdrasil’s Roots',
  'Bờm Gai Đen & Bụng Xương Trắng Chấn Nộ': 'Black Spiked Mane & White-Bone Wrath',
  'Ragnarok: Hắc Long Nidhoggr Có Cánh Nuốt Chửng Bầu Trời!': 'Ragnarok: Winged Black Dragon Nidhoggr Devouring the Sky!',
  'Công Lý Quân Vương: Golden Conqueror Impact!': 'Sovereign Justice: Golden Conqueror Impact!',
  'Daibutsu: Hoàng Kim Bá Vương Chưởng': 'Daibutsu: Golden Conqueror Palm',
  'Phật Tổ Nộ Khí: Đại Xung Kích Marineford': 'Buddha’s Wrath: Marineford Grand Shockwave',
  'Kim Thân Như Lai Trấn Áp': 'Golden Buddha Suppression',
  'Daibutsu: Như Lai Thần Chưởng Xung Kích': 'Daibutsu: Golden Buddha Shockwave Palm',
  'Twin Buddha Palms: Nứt Đôi Quảng Trường': 'Twin Buddha Palms: Plaza Splitter',
  'Đại Phật Hoàng Kim: Daibutsu Sóng Xung Kích!': 'Golden Great Buddha: Daibutsu Shockwave!',
  'Kamusari (Thần Tị): Red Sovereign Slash': 'Kamusari (Divine Departure): Red Sovereign Slash',
  'Galaxy Impact (Ngân Hà Xung Kích)': 'Galaxy Impact',
  'Kaishin: Hải Chấn Nứt Không Gian EX': 'Kaishin: Space-Shattering Seaquake EX',
  'Kabutowari: Cú Đấm Nghiền Sọ': 'Kabutowari: Skull-Crushing Strike',
  'Kaishin: Nứt Vỡ Không Gian': 'Kaishin: Space Fracture',
  'Song Cầu Chấn Động Liên Hoàn EX': 'Twin Quake Sphere Barrage EX',
  'Kinh Thiên Động Địa Trảm': 'Heaven-and-Earth-Shaking Cleave',
  'Sóng Thần Địa Chấn Đôi': 'Twin Earthquake Tsunamis',
  'Hải Chấn Phá Khiên Tối Thượng': 'Supreme Shield-Shattering Seaquake',
  'Seaquake Tsunami: Sóng Thần Marineford': 'Seaquake Tsunami: Marineford Deluge',
  'Bá Vương Gura Barrage EX': 'Conqueror Gura Barrage EX',
  'Shima Yurashi: Đại Địa Chấn Nghiêng Đảo': 'Shima Yurashi: Island-Tilting Cataclysm',
  'Kurouzu: Hút Ác Quỷ Cận Chiến': 'Kurouzu: Black-Hole Pull',
  'Yami Mire: Đầm Lầy Bóng Tối 360°': 'Yami Mire: 360° Darkness Swamp',
  'Liberation (Giải Phóng Phế Tích Hố Đen)': 'Liberation (Black Hole Debris Blast)',
  'Kurouzu: Bóp Cổ Phế Năng Lực & Đập Đất': 'Kurouzu: Power-Nullifying Slam',
  'Black Hole: Bóng Tối Nuốt Chửng Vạn Vật!': 'Black Hole: Darkness Devours All!',
  'Kurouzu & Gura: Nắm Đấm Phế Năng Lực': 'Kurouzu & Gura: Power-Crushing Quake Fist',
  'Zehahaha! Song Quả Hủy Diệt Tân Thế Giới': 'Zehahaha! Dual-Fruit New World Cataclysm',
  'Black Hole Liberation & Hải Chấn': 'Black Hole Liberation & Seaquake',
  'Tay Trái Bóng Tối · Tay Phải Chấn Động': 'Left Hand Darkness · Right Hand Quake',
  'Song Quả Bóng Tối & Chấn Động Hủy Diệt!': 'Dual-Fruit Darkness & Quake Annihilation!',
  'Light-Speed Intercept (Chặn Đứng Kizaru)': 'Light-Speed Intercept (Halting Kizaru)',
  'Internal Destruction Palm (Lưu Anh Nổ Nội Tại)': 'Internal Destruction Palm (Ryuo Burst)',
  'Sabaody Sea-King Slash (Trảm Vua Biển)': 'Sabaody Sea-King Slash',
  'Mei-O: Kiếm Bá Vương Cánh Tay Phải Vua Hải Tặc!': 'Dark King: Blade of the Pirate King’s Right Hand!',
  'Lưu Anh Đỉnh Phong: Internal Destruction Ryuo Burst': 'Apex Ryuo: Internal Destruction Burst',
  'Vua Bóng Tối Toàn Thịnh: Dark King Conqueror Nova!': 'Prime Dark King: Conqueror Nova!',
};

const SHIP_EN: Record<string, { name: string; subtitle: string; roleBadge: string; cannonName: string; shortSummary: string }> = {
  ship_going_merry: {
    name: 'Going Merry',
    subtitle: 'Legendary Sheep-Head Caravel',
    roleBadge: 'HP HEAL & SPEED BUFF',
    cannonName: 'Merry Ocean Gale & Klabautermann Restore',
    shortSummary: 'Fires 3 knockback salvos, heals 12% Max HP, and grants +20% Move Speed for 6s.',
  },
  ship_polar_tang: {
    name: 'Polar Tang',
    subtitle: 'Tactical Surgical Submarine',
    roleBadge: 'VENOM & ARMOR SHRED',
    cannonName: 'K-ROOM Toxin Torpedoes & Tactical Surgery',
    shortSummary: 'Launches 4 toxin torpedoes dealing 9% HP poison over 6s, -22% Enemy DEF, and +6% HP heal.',
  },
  ship_moby_dick: {
    name: 'Moby Dick',
    subtitle: 'World-Shaking Great Whale Flagship',
    roleBadge: 'SUPER ARMOR & QUAKE',
    cannonName: 'Gura Gura Tsunami Battery & White Whale Shield',
    shortSummary: 'Fires 5 seismic shells stunning foes, granting 38% Damage Reduction for 7s, and healing 8% HP.',
  },
  ship_red_force: {
    name: 'Red Force',
    subtitle: "Crimson Dragon Conqueror's Flagship",
    roleBadge: 'ATK BUFF & HAKI RAGE',
    cannonName: 'Red Dragon Conqueror Haki Broadside',
    shortSummary: 'Fires 5 Conqueror Haki shells shredding guard, boosting +30% ATK for 7s, and granting +65 Rage.',
  },
  ship_queen_mama_chanter: {
    name: 'Queen Mama Chanter',
    subtitle: 'Singing Homie Colossus Warship',
    roleBadge: 'BURN + POISON & DRAIN',
    cannonName: 'Totto Land Candy-Flame Chorus Cannon',
    shortSummary: 'Rains 6 candy-flame salvos inflicting 11% HP Burn+Poison DoT over 6.5s and draining 9% HP.',
  },
  ship_thousand_sunny: {
    name: 'Thousand Sunny',
    subtitle: 'Adam-Wood Lion Sun Flagship',
    roleBadge: 'HEAVY AOE GAON CANNON',
    cannonName: 'Solar Gaon Cannon Super Beam',
    shortSummary: 'Blasts Gaon Cannon for 13.5% Max HP burst damage, armor shred, and +22% ATK & Speed.',
  },
  ship_oro_jackson: {
    name: 'Oro Jackson',
    subtitle: 'Pirate King’s Laugh Tale Flagship',
    roleBadge: 'ARMOR-PIERCE & CRIT',
    cannonName: 'Laugh Tale Golden Conqueror Broadside',
    shortSummary: 'Unleashes 7 black-lightning salvos ignoring 30% armor for 14.5% HP damage and +34% ATK.',
  },
  ship_naglfar_elbaf: {
    name: 'Naglfar Elbaf',
    subtitle: 'Royal Elbaf Black-Dragon Longship',
    roleBadge: 'THUNDER STUN & HP/DEF',
    cannonName: 'Ragnarok Black-Lightning Colossus Cannon',
    shortSummary: 'Strikes with 8 black-lightning pillars stunning 1.1s for 13% HP + 5% shock DoT, +8% HP & +26% DEF.',
  },
};

const PET_EN: Record<string, { name: string; buffSummary: string }> = {
  pet_karoo: {
    name: 'Super Spot-Billed Duck Karoo',
    buffSummary: '+4% Move Speed & +6% Match Gold',
  },
  pet_kungfu_dugong: {
    name: 'Master Kung-Fu Dugong',
    buffSummary: '+6% Attack Power & +8% Armor Penetration',
  },
  pet_laboon: {
    name: 'Twin Cape Whale Laboon',
    buffSummary: '+140 Max HP & +5% Defense',
  },
  pet_bepo: {
    name: 'Martial Polar Bear Bepo',
    buffSummary: '+8% Crit Rate & +12% Crit Damage',
  },
  pet_denden_gold: {
    name: 'Golden Buster Den Den Mushi',
    buffSummary: '+20% Match Gold & +12% Rage Gain',
  },
  pet_chopper_chibi: {
    name: 'Cotton Candy Lover Tony Tony Chopper',
    buffSummary: 'Regenerates +18 HP every 3s in battle & +180 Max HP!',
  },
  pet_zeus: {
    name: 'Thundercloud Homie Zeus',
    buffSummary: '+12% Skill Damage & Chain Lightning Assist!',
  },
  pet_prometheus: {
    name: 'Blazing Sun Homie Prometheus',
    buffSummary: '+15% Attack Power & Solar Burn Strikes!',
  },
  pet_ragnir_squirrel: {
    name: 'Mythic Thunder Squirrel Ratatoskr',
    buffSummary: '+18% Crit Damage, +15% Rage Gain & +250 Max HP!',
  },
  pet_sunny_spirit: {
    name: 'Thousand Sunny Lion Klabautermann',
    buffSummary: '+350 Max HP, +16% All Damage & +30% Bounty Gain!',
  },
};

const MODE_LABELS: Record<string, { vi: string; en: string }> = {
  '1p_ai': { vi: 'Đấu AI', en: 'VS AI' },
  '2p_local': { vi: '2P Cùng Máy', en: '2P Local' },
  training: { vi: 'Phòng Tập', en: 'Training Lab' },
  solo_ai: { vi: 'Đấu AI Đơn', en: 'Solo VS AI' },
  local_pvp: { vi: '2P Cùng Máy', en: '2P Local Duel' },
  arcade: { vi: 'Vượt Ải Arcade', en: 'Arcade Ladder' },
  survival: { vi: 'Sinh Tồn', en: 'Survival Gauntlet' },
  '1v1': { vi: '1vs1 Đơn Đấu', en: '1v1 Duel' },
  '2v2': { vi: '2vs2 Cướp Kho Báu', en: '2v2 Treasure Rush' },
  '3v3': { vi: '5vs5 Đồng Đội', en: '5v5 Team Battle' },
  RANKED_1V1: { vi: 'Xếp Hạng 1vs1 · Đơn Đấu', en: 'Ranked 1v1 · Solo Duel' },
  TREASURE_RUSH_2V2: { vi: '2vs2 Cướp Kho Báu', en: '2v2 Treasure Rush' },
  RANKED_3V3: { vi: 'Xếp Hạng 5v5 · Grand Line Rift', en: 'Ranked 5v5 · Grand Line Rift' },
  RANKED_TAG_3V3: { vi: 'Xếp Hạng 5v5 · Grand Line Rift', en: 'Ranked 5v5 · Grand Line Rift' },
  COOP_BOSS_RAID: { vi: 'Hợp Sức Săn Boss Tứ Hoàng', en: 'Co-op Yonko Boss Raid' },
  BOSS_RAID_SOLO: { vi: 'Săn Boss Đơn', en: 'Solo Boss Raid' },
  BOSS_RAID_COOP: { vi: 'Săn Boss Tổ Đội Co-op', en: 'Co-op Boss Raid' },
  URF_HYPER_HAKI: { vi: 'Đại Chiến Vô Cực · URF Haki', en: 'URF Hyper Haki · Infinite Clash' },
  GRAND_LINE_SAGA: { vi: 'Chiến Dịch Đại Hải Trình', en: 'Grand Line Saga' },
  MYSTERY_ALL_RANDOM_3V3: { vi: 'Hỗn Chiến 3 Tướng Ngẫu Nhiên', en: 'All-Random 3-Hero Roulette' },
  IMPEL_SURVIVAL: { vi: 'Sinh Tồn Ngục Impel Down', en: 'Impel Down Survival' },
};

const VI_WORD_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  // whole names of awakenings and moves come first, single words after them
  [/Thức Tỉnh Thần Mây Zeus/gi, 'Zeus Thundercloud Awakening'],
  [/Haki Quan Sát Thần Nhãn/gi, 'Divine-Eye Observation Haki'],
  [/Hóa Thân Ác Quỷ Demonio/gi, 'Demonio Devil Form'],
  [/Linh Hồn Âm Giới Băng Giá/gi, 'Frozen Soul of the Underworld'],
  [/Lục Hải Đại Võ Sư/gi, 'Grand Master of Land and Sea'],
  [/Bá Vương Nữ Đế Kuja/gi, 'Kuja Empress Conqueror'],
  [/Thức Tỉnh Phẫu Thuật K-ROOM/gi, 'K-ROOM Surgical Awakening'],
  [/Thức Tỉnh Quang Tốc Cực Đại/gi, 'Maximum Light-Speed Awakening'],
  [/Địa Ngục Dung Nham Tuyệt Đối/gi, 'Absolute Magma Hell'],
  [/Kỷ Băng Hà Độ Không Tuyệt Đối/gi, 'Absolute Zero Ice Age'],
  [/Bá Vương Tuyệt Đỉnh Sát Quan Sát/gi, 'Supreme Conqueror, Observation Killer'],
  [/Hào Quang Anh Hùng Hải Quân/gi, 'Aura of the Marine Hero'],
  [/Bá Vương Vua Hải Tặc Tối Thượng/gi, 'Supreme Conqueror of the Pirate King'],
  [/Đại Uy Long/gi, 'Mighty Dragon'],
  [/Liên Hoàn Chỉ Thương/gi, 'Finger Pistol Barrage'],
  [/Chỉ Thương Tốc Biến/gi, 'Flash Finger Pistol'],
  [/Lam Cước Đuôi Báo/gi, 'Leopard-Tail Storm Leg'],
  [/Phi Chỉ Thương Haki/gi, 'Flying Haki Finger Pistol'],
  [/Lục Vương Thương/gi, 'Six King Gun'],
  [/Thiết Khối Phản Đòn/gi, 'Iron Body Counter'],
  [/Lam Cước Bạch Phong/gi, 'White-Wind Storm Leg'],
  [/Liên Hoàn Vuốt Báo/gi, 'Leopard Claw Barrage'],
  [/Lam Cước Khải Điểu/gi, 'Great-Bird Storm Leg'],
  [/Xuyên Tâm Báo Đốm/gi, 'Leopard Heart-Piercer'],
  [/Cực Đại Luân/gi, 'Maximum Ring'],
  [/Săn Mồi Xé Giáp/gi, 'Armor-Tearing Hunt'],
  [/Báo Trảo Xuyên Kích/gi, 'Piercing Leopard Claw'],
  [/Chỉ Súng Thức Tỉnh/gi, 'Awakened Finger Gun'],
  [/Hắc Lam Cước: Cuồng Bão Báo Đêm/gi, 'Black Storm Leg: Night Leopard Tempest'],
  [/Vuốt Haki Hắc Lôi/gi, 'Black-Lightning Haki Claw'],
  [/Đoạt Mệnh Hắc Mây/gi, 'Black-Cloud Execution'],
  [/Thức Tỉnh Hắc Hỏa: Rokuogan Tối Thượng/gi, 'Black Flame Awakening: Supreme Rokuogan'],
  [/Hắc Hỏa/gi, 'Black Flame'],
  [/Thần Tị/gi, 'Divine Departure'],
  [/Ngân Hà Xung Kích/gi, 'Galaxy Shockwave'],
  [/Haki Bá Vương Đỏ/gi, "Red Conqueror's Haki"],
  [/Xích Diễm Trảm/gi, 'Crimson Flame Slash'],
  [/Thiêu Cháy Chân Trời/gi, 'Burning the Horizon'],
  [/Haki Bá Vương/gi, "Conqueror's Haki"],
  [/Haki Vũ Trang/gi, 'Armament Haki'],
  [/Haki Quan Sát/gi, 'Observation Haki'],
  [/Haki Lưu Anh/gi, 'Ryuo Haki'],
  [/Tam Sắc Haki/gi, 'Three-Color Haki'],
  [/Trái Ác Quỷ/gi, 'Devil Fruit'],
  [/Thức Tỉnh/gi, 'Awakening'],
  [/Biến Hình/gi, 'Transformation'],
  [/Đảo Người Cá/gi, 'Fish-Man Island'],
  [/Đông Hải/gi, 'East Blue'],
  [/Tân Thế Giới/gi, 'New World'],
  [/Đại Hải Trình/gi, 'Grand Line'],
  [/Tháp Tư Pháp/gi, 'Tower of Law'],
  [/Đảo Tương Lai/gi, 'Future Island'],
  [/Đảo Trời/gi, 'Sky Island'],
  [/Đảo Bánh/gi, 'Whole Cake Island'],
  [/Đảo Quỷ/gi, 'Onigashima'],
  [/Vương Quốc Chiến Binh/gi, 'Warrior Kingdom'],
  [/Vua Hải Tặc/gi, 'Pirate King'],
  [/Tứ Hoàng/gi, 'Emperor'],
  [/Thủy Sư Đô Đốc/gi, 'Fleet Admiral'],
  [/Phó Đô Đốc/gi, 'Vice Admiral'],
  [/Đô Đốc/gi, 'Admiral'],
  [/Thất Vũ Hải/gi, 'Warlord'],
  [/Mũ Rơm/gi, 'Straw Hat'],
  [/Băng Mũ Rơm/gi, 'Straw Hat Crew'],
  [/Thần Mặt Trời/gi, 'Sun God'],
  [/Vua Bóng Tối/gi, 'Dark King'],
  [/Vua Địa Ngục/gi, 'King of Hell'],
  [/Vua Bắn Tỉa/gi, 'Sniper King'],
  [/Thanh Long/gi, 'Azure Dragon'],
  [/Hỏa Long/gi, 'Flame Dragon'],
  [/Hắc Long/gi, 'Black Dragon'],
  [/Dạng Lai Nhân Thú/gi, 'Beast Hybrid Form'],
  [/Phượng Hoàng Lửa Xanh/gi, 'Blue Flame Phoenix'],
  [/Hoàng Tử Bị Nguyền/gi, 'Cursed Prince'],
  [/Hắc Lôi/gi, 'Black Lightning'],
  [/Hải Lâu Thạch/gi, 'Seastone'],
  [/Đá Biển/gi, 'Seastone'],
  [/Chí Mạng/gi, 'Critical'],
  [/Xuyên Giáp/gi, 'Armor Pierce'],
  [/Phá Giáp/gi, 'Guard Break'],
  [/Phá Khiên/gi, 'Shield Break'],
  [/Sát Thương/gi, 'Damage'],
  [/Xung Kích/gi, 'Shockwave'],
  [/Chấn Động/gi, 'Quake'],
  [/Hủy Diệt/gi, 'Destruction'],
  [/Tối Thượng/gi, 'Supreme'],
  [/Toàn Thịnh/gi, 'Prime'],
  [/Hoàng Kim/gi, 'Golden'],
  [/Chuẩn/gi, 'Standard'],
  [/Dạng/gi, 'Form'],
  [/Cấp/gi, 'Tier'],
  [/Nộ/gi, 'Rage'],
  [/Vàng/gi, 'Gold'],
  [/Kim Cương/gi, 'Gems'],
  [/Chiến Thắng/gi, 'Victory'],
  [/Thất Bại/gi, 'Defeat'],
  [/Đang Chờ/gi, 'Waiting'],
  [/Đã Tìm Thấy/gi, 'Found'],
];

/**
 * Strips any residual Vietnamese diacritics cleanly after known phrase replacement
 * so that `lang === 'en'` NEVER displays Vietnamese accented characters.
 */
export function ensurePureEnglish(raw: string): string {
  if (!raw) return '';
  // nearly every text that comes here is English already ("Thanh Long" is the one name without accents)
  if (!VI_DIACRITIC_RE.test(raw) && !/thanh long/i.test(raw)) return raw;
  let out = raw;
  for (const [pattern, replacement] of VI_WORD_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  if (!VI_DIACRITIC_RE.test(out)) return out;
  return out
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');
}

/** The catalog says in brackets what the epithet says again below: of "(Trước Time-Skip · Đông Hải / Enies Lobby)" only the era stays. */
const eraOnly = (name: string): string =>
  name
    .replace(/\s*\(Trước Time-Skip[^)]*\)/, ' (Trước 2 Năm)')
    .replace(/\s+Sau Time-Skip\b.*$/, ' (Sau 2 Năm)')
    .replace(/\((Pre|Post)-Time-Skip[^)]*\)/, '($1-Time-Skip)');

export function getLocalizedFighterName(fighterId: string, lang: CatalogLang): string {
  if (isOriginalHeroEdition()) {
    const orig = ORIG_HERO_META[fighterId as FighterId];
    if (orig) {
      return lang === 'vi' ? orig.nameVi : ensurePureEnglish(orig.nameEn);
    }
  }
  const entry = (FIGHTER_CATALOG as Record<string, (typeof FIGHTER_CATALOG)[keyof typeof FIGHTER_CATALOG]>)[fighterId];
  if (lang === 'vi') {
    return eraOnly(entry?.commercialName ?? fighterId);
  }
  return eraOnly(FIGHTER_EN[fighterId]?.name ?? ensurePureEnglish(entry?.commercialName ?? fighterId));
}

/** "Monkey D. Luffy (Pre-Time-Skip · East Blue)" → "Monkey D. Luffy": for rows and cards with little room. */
export function getShortFighterName(fighterId: string, lang: CatalogLang): string {
  const name = getLocalizedFighterName(fighterId, lang);
  return name.replace(/\s*(\(|·|—|Sau Time-Skip).*$/, '') || name;
}

/** The one name everybody uses. The younger editions carry a mark of their own (`isYoungerEdition`). */
const CALL_NAMES: Partial<Record<FighterId, string | readonly [vi: string, en: string]>> = {
  luffy: 'Luffy', luffy_post_ts: 'Luffy 2Y', zoro: 'Zoro', zoro_pre_ts: 'Zoro', sanji: 'Sanji', sanji_pre_ts: 'Sanji', nami_pre_ts: 'Nami', nami_storm: 'Nami',
  usopp_sogeking: 'Usopp', usopp_snipe: 'Usopp', chopper_pre_ts: 'Chopper', chopper_monster: 'Chopper', robin_pre_ts: 'Robin', robin_bloom: 'Robin', franky_pre_ts: 'Franky',
  franky_cyborg: 'Franky', brook_pre_ts: 'Brook', brook_soul: 'Brook', jinbe_tide: 'Jinbe', boa_empress: 'Hancock', smoker_white: 'Smoker', law_surgeon: 'Law', ace_flame: 'Ace',
  enel_god: 'Enel', magellan_venom: 'Magellan', marco_phoenix: 'Marco', doflamingo_string: 'Doflamingo', kizaru_light: 'Kizaru', akainu_magma: 'Akainu', aokiji_frost: 'Aokiji',
  katakuri_mochi: 'Katakuri', fujitora_gravity: 'Fujitora', kaido: 'Kaido', bigmom_soul: 'Big Mom', lucci_cp0: 'Lucci', loki_elbaf: 'Loki', sengoku_buddha: 'Sengoku',
  shanks_crimson: 'Shanks', garp_fist: 'Garp', whitebeard_quake: ['Râu Trắng', 'Whitebeard'], blackbeard_dark: ['Râu Đen', 'Blackbeard'], rayleigh_dark: 'Rayleigh', roger_king: 'Roger',
};
export function getCallName(fighterId: FighterId, lang: CatalogLang): string {
  const name = isOriginalHeroEdition() ? undefined : CALL_NAMES[fighterId];
  if (!name) return getShortFighterName(fighterId, lang);
  return typeof name === 'string' ? name : name[lang === 'vi' ? 0 : 1];
}
/** Heroes that exist twice: this one is the earlier self. */
export const isYoungerEdition = (fighterId: FighterId): boolean => fighterId === 'luffy' || fighterId === 'usopp_sogeking' || fighterId.endsWith('_pre_ts');

export function getLocalizedFighterEpithet(fighterId: string, lang: CatalogLang): string {
  if (isOriginalHeroEdition()) {
    const orig = ORIG_HERO_META[fighterId as FighterId];
    if (orig) {
      return lang === 'vi' ? orig.epithetVi : ensurePureEnglish(orig.epithetEn);
    }
  }
  const entry = (FIGHTER_CATALOG as Record<string, (typeof FIGHTER_CATALOG)[keyof typeof FIGHTER_CATALOG]>)[fighterId];
  if (lang === 'vi') {
    return entry?.epithet ?? '';
  }
  return FIGHTER_EN[fighterId]?.epithet ?? ensurePureEnglish(entry?.epithet ?? '');
}

export function getLocalizedFighterArchetype(fighterId: string, lang: CatalogLang): string {
  if (isOriginalHeroEdition()) {
    const orig = ORIG_HERO_META[fighterId as FighterId];
    if (orig) {
      return lang === 'vi' ? orig.archetypeVi : ensurePureEnglish(orig.archetypeEn);
    }
  }
  const entry = (FIGHTER_CATALOG as Record<string, (typeof FIGHTER_CATALOG)[keyof typeof FIGHTER_CATALOG]>)[fighterId];
  if (lang === 'vi') {
    return entry?.archetypeLabel ?? '';
  }
  return FIGHTER_EN[fighterId]?.archetype ?? ensurePureEnglish(entry?.archetypeLabel ?? '');
}

export function getLocalizedCritPassive(
  fighterId: string,
  lang: CatalogLang
): { name: string; description: string } {
  if (isOriginalHeroEdition()) {
    const orig = ORIG_HERO_META[fighterId as FighterId];
    if (orig) {
      return lang === 'vi'
        ? { name: orig.critNameVi, description: orig.critDescVi }
        : {
            name: ensurePureEnglish(orig.critNameEn),
            description: ensurePureEnglish(orig.critDescEn),
          };
    }
  }
  const entry = (FIGHTER_CATALOG as Record<string, (typeof FIGHTER_CATALOG)[keyof typeof FIGHTER_CATALOG]>)[fighterId];
  const raw = entry?.combatStats?.critPassive ?? { name: '', description: '' };
  if (lang === 'vi') {
    return { name: raw.name, description: raw.description };
  }
  const en = FIGHTER_EN[fighterId];
  if (en) {
    return { name: en.critName, description: en.critDesc };
  }
  return {
    name: ensurePureEnglish(raw.name),
    description: ensurePureEnglish(raw.description),
  };
}

export function getLocalizedFormName(
  formId: string,
  rawName: string,
  lang: CatalogLang
): string {
  if (lang === 'vi') {
    const viOut = FORM_NAMES_VI[formId] ?? rawName;
    return isOriginalHeroEdition() ? sanitizeOriginalIpText(viOut, 'vi') : viOut;
  }
  const normalized = formId.trim().toLowerCase();
  const baseEn =
    FORM_NAMES_EN[formId] ??
    FORM_NAMES_EN[normalized] ??
    ensurePureEnglish(rawName);
  return isOriginalHeroEdition()
    ? ensurePureEnglish(sanitizeOriginalIpText(baseEn, 'en'))
    : baseEn;
}

export function getLocalizedSkinName(
  skinId: string,
  rawName: string,
  lang: CatalogLang
): string {
  const entry = SKIN_CATALOG.find((s) => s.id === skinId);
  const viName = entry?.name ?? rawName;
  if (lang === 'vi') {
    return isOriginalHeroEdition() ? sanitizeOriginalIpText(viName, 'vi') : viName;
  }
  const enName = SKIN_EN[skinId]?.name ?? ensurePureEnglish(viName);
  return isOriginalHeroEdition()
    ? ensurePureEnglish(sanitizeOriginalIpText(enName, 'en'))
    : enName;
}

/** The outfit's name without the hero or film name in front, for small tiles. */
export function getShortSkinName(skin: { id: string; name: string }, lang: CatalogLang): string {
  if (skin.id === 'skin_default') return lang === 'en' ? 'Default' : 'Nguyên Bản';
  const name = getLocalizedSkinName(skin.id, skin.name, lang);
  const sep = name.indexOf(' · ');
  if (sep <= 0) return name;
  const prefix = name.slice(0, sep).trim();
  const suffix = name.slice(sep + 3).trim();
  if (prefix.toLowerCase() === 'film red concert') return prefix;
  return suffix.length >= 4 ? suffix : name;
}

const bareWord = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Leaves out, in every name, the longest beginning that it shares with another one of the list. */
function dropSharedStart(names: string[]): string[] {
  const words = names.map((name) => name.split(/\s+/));
  const bare = words.map((list) => list.map(bareWord));
  return names.map((name, i) => {
    let best = name;
    let most = 0;
    bare.forEach((other, j) => {
      if (j === i) return;
      let n = 0;
      while (n < other.length && n < bare[i].length && other[n] === bare[i][n]) n++;
      // A short beginning still leaves room for the rest.
      if (n <= most || words[i].slice(0, n).join(' ').length < 6) return;
      let rest = words[i].slice(n).join(' ').replace(/^[^\p{L}\p{N}]+/u, '');
      if (!/^[^)]*\(/.test(rest)) rest = rest.replace(')', '');
      if (rest.length < 3) return;
      most = n;
      best = rest;
    });
    return best;
  });
}

const shortMoveCache = new Map<string, string[]>();

/**
 * Names for narrow captions. Moves of one set often begin with the same words ("Gomu Gomu no …",
 * "Nico Robin: …"), and the caption would be cut before the part that tells them apart.
 */
export function getShortMoveNames(names: string[]): string[] {
  const key = names.join('\n');
  let short = shortMoveCache.get(key);
  if (!short) {
    short = dropSharedStart(dropSharedStart(names));
    // An addition in brackets at the end is for the tooltip, unless it tells two moves apart.
    const bare = short.map((n) => n.replace(/\s*\([^()]*\)\s*$/, '').trim());
    short = short.map((n, i) => (bare[i].length > 2 && bare.indexOf(bare[i]) === bare.lastIndexOf(bare[i]) ? bare[i] : n));
    if (shortMoveCache.size > 400) shortMoveCache.clear();
    shortMoveCache.set(key, short);
  }
  return short;
}

/**
 * Names of transformations for the small buttons of the battle screen: without the addition in brackets, and of
 * "Gear 4 · Boundman" or "Sogeking · Vua Bắn Tỉa Giàn Ná Kabuto" the shortest part that no other form has.
 */
export function getShortFormNames(names: string[]): string[] {
  const trimmed = names.map((n) => n.replace(/\s*\([^()]*\)\s*/g, ' ').trim() || n);
  const parts = trimmed.map((n) => n.split(/\s*(?::|·|–|—)\s+/).filter((x) => x.length > 3));
  return trimmed.map((n, i) => {
    if (n.length <= 18) return n;
    const own = parts[i].filter((x) => !parts.some((other, j) => j !== i && other.includes(x)));
    return own.sort((x, y) => x.length - y.length)[0] ?? n;
  });
}

export function getLocalizedSkinDescription(
  skinId: string,
  rawDesc: string,
  lang: CatalogLang
): string {
  const entry = SKIN_CATALOG.find((s) => s.id === skinId);
  const viDesc = entry?.description ?? rawDesc;
  if (lang === 'vi') {
    return isOriginalHeroEdition() ? sanitizeOriginalIpText(viDesc, 'vi') : viDesc;
  }
  const enDesc = SKIN_EN[skinId]?.desc ?? ensurePureEnglish(viDesc);
  return isOriginalHeroEdition()
    ? ensurePureEnglish(sanitizeOriginalIpText(enDesc, 'en'))
    : enDesc;
}

export function getLocalizedSkinArcLabel(
  skinId: string,
  rawArcLabel: string | undefined,
  lang: CatalogLang
): string {
  const entry = SKIN_CATALOG.find((s) => s.id === skinId);
  const viArc = entry?.arcLabel ?? rawArcLabel ?? '';
  if (lang === 'vi') {
    return isOriginalHeroEdition() ? sanitizeOriginalIpText(viArc, 'vi') : viArc;
  }
  const enArc = SKIN_EN[skinId]?.arcLabel ?? ensurePureEnglish(viArc);
  return isOriginalHeroEdition()
    ? ensurePureEnglish(sanitizeOriginalIpText(enArc, 'en'))
    : enArc;
}

const KIT_PIECE_PHRASE_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/Áo Choàng Chính Nghĩa Trắng Viền Vàng/gi, 'White & Gold-Trimmed Justice Coat'],
  [/Áo Choàng Chính Nghĩa Viền Lông Xanh Đậm/gi, 'Navy Fur-Trimmed Justice Coat'],
  [/Áo Choàng Hải Quân Viền Lông Xanh Ngọc/gi, 'Teal Fur-Trimmed Marine Coat'],
  [/Áo Choàng Công Lý Chính Nghĩa Tuyệt Đối/gi, 'Absolute Justice Coat'],
  [/Áo Choàng Chính Nghĩa Trắng Đô Đốc Trĩ Xanh/gi, 'Admiral Aokiji White Justice Coat'],
  [/Áo Choàng Đô Đốc Công Lý Bất Định/gi, 'Unclear Justice Admiral Coat'],
  [/Áo Choàng Thủy Sư Đô Đốc Dát Vàng/gi, 'Gilded Fleet Admiral Coat'],
  [/Áo Choàng Công Lý Thêu Tinh Vân/gi, 'Nebula-Embroidered Justice Coat'],
  [/Áo Choàng Công Lý Tổng Thanh Tra/gi, 'Inspector General Justice Coat'],
  [/Áo Choàng Hải Quân Cổ Cao/gi, 'High-Collar Marine Justice Coat'],
  [/Áo Choàng Hải Quân Công Lý/gi, 'Marine Justice Coat'],
  [/Áo Choàng Trùm Đầu Xám Đen Quân Sự/gi, 'Dark Gray Military Hooded Coat'],
  [/Áo Choàng Đen Khoác Vai Tứ Hoàng/gi, 'Black Emperor Shoulder Cape'],
  [/Áo Choàng Đen Tứ Hoàng Bến Cảng Elbaf/gi, 'Elbaf Harbor Black Emperor Coat'],
  [/Áo Choàng Đen Tứ Hoàng Băng Tóc Đỏ/gi, 'Red Hair Emperor Black Coat'],
  [/Áo Choàng Lông Sói Bắc Âu Đỏ Thẫm/gi, 'Crimson Nordic Wolf-Fur Cloak'],
  [/Áo Choàng Lông Sói Tuyết Bạc Minh Giới/gi, 'Underworld Silver Snow-Wolf Cloak'],
  [/Áo Choàng Lông Thú Bắc Âu Đen-Xanh/gi, 'Black-Blue Nordic Fur Cloak'],
  [/Áo Choàng Lông Thú Kỵ Sĩ Bắc Âu/gi, 'Nordic Knight Fur Cloak'],
  [/Áo Choàng Lông Học Giả Ohara – Elbaf/gi, 'Ohara–Elbaf Scholar Fur Cloak'],
  [/Áo Choàng Lông Đen Vàng Corazon/gi, 'Corazon Black-Gold Feather Coat'],
  [/Áo Choàng Lông Đen Đảo Minion/gi, 'Minion Island Black Feather Coat'],
  [/Áo Choàng Lông Vũ Đỏ Thẫm Thiên Dạ Xoa/gi, 'Heavenly Demon Crimson Feather Coat'],
  [/Đại Bào Lông Vũ Đỏ Thẫm Thiên Dạ Xoa/gi, 'Heavenly Demon Crimson Feather Coat'],
  [/Áo Choàng Lông Vũ Tím Hoàng Gia/gi, 'Royal Purple Feather Coat'],
  [/Áo Choàng Lông Tím Bách Thú/gi, 'Beast Pirates Purple Fur Cloak'],
  [/Áo Choàng Lông Trắng Kuja/gi, 'Kuja White Fur Cape'],
  [/Áo Khoác Lông Trắng Miss All Sunday/gi, 'Miss All Sunday White Fur Coat'],
  [/Áo Choàng Trắng Thất Vũ Hải Kuja/gi, 'Kuja Warlord White Coat'],
  [/Áo Choàng Trắng Chắn Bão Cát/gi, 'Sandstorm White Desert Cloak'],
  [/Áo Choàng Hải Tặc Băng Rocks/gi, 'Rocks Pirates Cloak'],
  [/Áo Choàng Băng Hải Tặc Râu Trắng/gi, 'Whitebeard Pirates Coat'],
  [/Áo Choàng Thuyền Trưởng Đen Tuyền/gi, 'Pitch-Black Captain Coat'],
  [/Áo Choàng Thuyền Trưởng Bố Già/gi, 'Old Man Captain Coat'],
  [/Áo Choàng Phó Thuyền Trưởng Đỏ Viền Vàng/gi, 'Gold-Trimmed First Mate Crimson Coat'],
  [/Áo Choàng Lãng Khách Xanh Đậm/gi, 'Deep Blue Wanderer Cloak'],
  [/Áo Choàng Bạc Phong Trần Sabaody/gi, 'Sabaody Weathered Silver Cloak'],
  [/Áo Choàng Xám Minh Vương/gi, 'Dark King Gray Cloak'],
  [/Áo Choàng Rách Khói Lửa/gi, 'Smoke-Torn Battle Cloak'],
  [/Áo Choàng Đỏ Rực Vua Bắn Tỉa Sogeking/gi, 'Sogeking Crimson Sniper Cape'],
  [/Áo Choàng Đỏ Khoác Vai Quý Tộc/gi, 'Noble Crimson Shoulder Cape'],
  [/Áo Choàng Chắn Đạn Số 3/gi, 'Stealth Black #3 Bulletproof Cape'],
  [/Áo Choàng Sa Mạc Rainbase/gi, 'Rainbase Desert Cloak'],
  [/Áo Choàng Đấu Trường/gi, 'Arena Cloak'],
  [/Áo Choàng Mafia Choàng Vai/gi, 'Mafia Shoulder Overcoat'],
  [/Áo Choàng Vai Đại Đội Trưởng/gi, 'Grand Fleet Commander Shoulder Coat'],
  [/Áo Choàng Đế Vương Mặt Trăng/gi, 'Moon Emperor Robe'],
  [/Áo Choàng Đuôi Dài Đỏ Đen/gi, 'Red-Black Tailcoat'],
  [/Áo Khoác Đuôi Dài Đỏ Đen/gi, 'Red-Black Long Tailcoat'],
  [/Áo Khoác Đô Đốc Hải Tặc Viền Vàng/gi, 'Gold-Trimmed Pirate Admiral Coat'],
  [/Áo Khoác Đội Trưởng Đội 1 Lam Hoàng Kim/gi, '1st Division Gold-Blue Commander Jacket'],
  [/Áo Khoác Phòng Thí Nghiệm Vegapunk/gi, 'Vegapunk Lab Coat'],
  [/Áo Khoác Xạ Thủ SSG Vegapunk/gi, 'Vegapunk SSG Sniper Jacket'],
  [/Áo Khoác Da Biker Đen Hậu Time-Skip/gi, 'Post-TS Black Biker Leather Jacket'],
  [/Áo Khoác Da Đỏ Khóa Trắng Enies Lobby/gi, 'Enies Lobby Red-White Leather Jacket'],
  [/Áo Khoác Da Chống Axit/gi, 'Acid-Proof Leather Coat'],
  [/Áo Khoác Đỏ Thuyền Trưởng Roger/gi, 'Captain Roger Red Coat'],
  [/Áo Khoác Hắc Vũ SSG Cổ Dựng/gi, 'SSG High-Collar Dark Coat'],
  [/Áo Khoác Lông Sọc Đỏ-Vàng Chắn Tuyết/gi, 'Red-Gold Striped Snow Parka'],
  [/Áo Khoác Lông Thú Đen Viền Vàng/gi, 'Gold-Trimmed Black Fur Coat'],
  [/Áo Hoodie Tương Lai Vegapunk/gi, 'Vegapunk Future Hoodie'],
  [/Áo Cardigan Đỏ Dài Tay Tân Thế Giới/gi, 'New World Red Long-Sleeve Cardigan'],
  [/Áo Cardigan Đỏ Mở Ngực/gi, 'Open-Chest Red Cardigan'],
  [/Áo Haori Sóng Biển/gi, 'Sea-Wave Haori'],
  [/Áo Haori Lửa Xoáy Hiken/gi, 'Hiken Flame-Swirl Haori'],
  [/Áo Sơ Mi Hoa Nhiệt Đới Xanh Trời/gi, 'Sky-Blue Tropical Flower Shirt'],
  [/Áo Sơ Mi Hoa Nhiệt Đới/gi, 'Tropical Flower Shirt'],
  [/Áo Sơ Mi Hoa Hướng Dương & Áo Choàng Đỏ/gi, 'Sunflower Shirt & Red Cape'],
  [/Áo Sơ Mi Mở Ngực Thời Trẻ/gi, 'Young Open-Chest Shirt'],
  [/Áo Sơ Mi Tím Chàm Ngôi Sao Super/gi, 'Indigo Super Star Shirt'],
  [/Sơ Mi Hoa Đỏ Thẫm Công Lý Tuyệt Đối/gi, 'Absolute Justice Crimson Floral Shirt'],
  [/Sơ Mi Đỏ Rượu Vang Đảo Sphinx/gi, 'Sphinx Island Wine-Red Shirt'],
  [/Sơ Mi Aloha Đỏ Rực Bang Chủ Franky/gi, 'Franky Boss Fiery Aloha Shirt'],
  [/Sơ Mi Trắng & Quần Kẻ Sọc/gi, 'White Shirt & Striped Trousers'],
  [/Sơ Mi Trắng Mở Ngực Đai Đỏ Jaya/gi, 'Jaya Open White Shirt & Red Sash'],
  [/Áo Vest Đen Mafia Hải Tặc/gi, 'Pirate Mafia Black Suit Vest'],
  [/Áo Vest Đỏ Rượu Chát & Hoa Hồng Ngực/gi, 'Burgundy Suit Vest & Chest Rose'],
  [/Áo Vest Trắng Ngà Quý Tộc Sabaody/gi, 'Sabaody Ivory Noble Vest'],
  [/Vest Đen & Sơ Mi Trắng Anh Hùng/gi, 'Hero Black Suit & White Shirt'],
  [/Vest Đen Lịch Lãm Đông Hải/gi, 'East Blue Dapper Black Suit'],
  [/Vest Sọc Vàng & Cà Vạt Đỏ/gi, 'Yellow-Striped Suit & Red Tie'],
  [/Âu Phục Trắng Thủy Sư Đô Đốc/gi, 'Fleet Admiral White Suit'],
  [/Âu Phục Trắng Hoàng Gia Đảo Bánh/gi, 'Whole Cake Royal White Suit'],
  [/Âu Phục Đỏ Rượu Vang Hai Hàng Khuy/gi, 'Double-Breasted Burgundy Suit'],
  [/Âu Phục Đỏ Máu Cài Hoa Hồng Ngực Áo/gi, 'Blood-Red Suit with Chest Rose'],
  [/Âu Phục Đen Kẻ Sọc Thế Giới Ngầm/gi, 'Underworld Pinstripe Black Suit'],
  [/Âu Phục Vàng Sọc Đô Đốc Borsalino/gi, 'Admiral Borsalino Yellow Pinstripe Suit'],
  [/Âu Phục Xám Than Hai Hàng Khuy/gi, 'Double-Breasted Charcoal Suit'],
  [/Đại Lễ Phục Trắng Chuẩn Đô Đốc/gi, 'Rear Admiral White Dress Uniform'],
  [/Lễ Phục Đen Đô Đốc Thời Trẻ/gi, 'Young Admiral Black Dress Uniform'],
  [/Lễ Phục Bạch Kim Quý Tộc Thế Giới/gi, 'World Noble Platinum Formal Suit'],
  [/Lễ Phục Đuôi Dài Xanh Chàm Sương Đêm/gi, 'Midnight Indigo Formal Tailcoat'],
  [/Quân Phục Ngục Trưởng Đen Viền Vàng/gi, 'Chief Warden Black-Gold Uniform'],
  [/Áo Gile Xanh Biển Đậm & Cà Vạt Vàng/gi, 'Deep Navy Vest & Yellow Tie'],
  [/Áo Gile Tím Hoàng Gia Sabaody/gi, 'Sabaody Royal Purple Vest'],
  [/Áo Ba Lỗ Xanh Navy Thợ Săn/gi, 'Navy Hunter Tank Top'],
  [/Áo Dài Đen Huy Hiệu Trái Tim/gi, 'Black Heart-Crest Long Coat'],
  [/Áo Khảo Cổ Vàng Nắng Shandora/gi, 'Shandora Sun-Gold Explorer Top'],
  [/Áo Tunic Lam Ngọc & Bình Rượu Bạc/gi, 'Teal Tunic & Silver Sake Flask'],
  [/Áo Giáp Photon/gi, 'Photon Armor'],
  [/Hắc Y Choàng Dài Kiếm Hào/gi, 'Master Swordsman Black Haori'],
  [/Y Phục Kunoichi Xanh Biển/gi, 'Ocean-Blue Kunoichi Attire'],
  [/Thánh Bào Trắng Hoàng Kim Thần Mặt Trời/gi, 'Sun God White-Gold Sacred Robes'],
  [/Chiến Y Xanh Đêm Băng Hải Tặc Roger/gi, 'Roger Pirates Midnight-Blue Battle Tunic'],
  [/Chiến Khố Đỏ Thẫm Hoàng Tộc Cự Nhân/gi, 'Giant Royal Crimson Battle Kilt'],
  [/Quần Áo Lụa & Nhẫn Bảo Ngọc/gi, 'Silk Robes & Jeweled Rings'],
  [/Quần Chiến Thuật Lam Đậm & Bốt Thép/gi, 'Navy Tactical Pants & Steel Boots'],
  [/Quần Hoa Viễn Chinh & Dép Hải Tặc/gi, 'Floral Expedition Pants & Pirate Sandals'],
  [/Quần Dài Lam Chàm Thượng Đảo/gi, 'Upper Yard Indigo Trousers'],
  [/Quần Âu Đỏ Rượu Vang & Nơ Vàng/gi, 'Burgundy Trousers & Gold Bowtie'],
  [/Quần Thụng Cam Hoa Văn Shandora/gi, 'Shandora-Patterned Orange Baggy Pants'],
  [/Quần Jeans Cạp Thấp Log Pose/gi, 'Low-Rise Jeans & Log Pose'],
  [/Đầm Da Đen Bóng Water 7 & Enies Lobby/gi, 'Water 7 & Enies Lobby Glossy Black Leather Dress'],
  [/Váy Hồng Hoàng Hậu Totto Land/gi, 'Totto Land Queen Pink Gown'],
  [/Váy Lụa Hồng Hoa Văn Cổ Điển/gi, 'Classic Patterned Pink Silk Dress'],
  [/Sườn Xám Tím Hoàng Gia Amazon Lily/gi, 'Amazon Lily Royal Purple Qipao'],
  [/Sườn Xám Xẻ Tà Tím Thẫm/gi, 'Deep Purple High-Slit Qipao'],
  [/Bikini Xanh Ngọc Đảo Người Cá/gi, 'Fish-Man Island Turquoise Bikini'],
  [/Bikini Tím Hoa Hồng Nhiệt Đới/gi, 'Tropical Rose Purple Bikini'],
  [/Bikini Lụa Đỏ Viền Hoàng Kim/gi, 'Gold-Trimmed Red Silk Bikini'],
  [/Kimono Trắng Hoa Trà Đỏ/gi, 'White & Red Camellia Kimono'],
  [/Kimono Đỏ Hoàng Gia Onigashima/gi, 'Onigashima Royal Red Kimono'],
  [/Yukata Đỏ Chắp Vá Võ Sĩ Luffytaro/gi, 'Luffytaro Patchwork Red Yukata'],
  [/Yukata Tím Trầm Lãng Khách/gi, 'Wanderer Deep Purple Yukata'],
  [/Đai Lưng/gi, 'Belt'],
  [/Đai Eo/gi, 'Waist Sash'],
  [/Đai Bụng/gi, 'Haramaki Sash'],
  [/Đai Thừng/gi, 'Rope Belt'],
  [/Khăn Choàng/gi, 'Scarf'],
  [/Khăn Cravat/gi, 'Cravat'],
  [/Khăn Len/gi, 'Wool Scarf'],
  [/Khăn Trùm Đầu/gi, 'Headscarf'],
  [/Mũ Sừng/gi, 'Horned Helmet'],
  [/Mũ Lông/gi, 'Fur Hat'],
  [/Mũ Phớt/gi, 'Fedora'],
  [/Mũ Thuyền Trưởng/gi, 'Captain Hat'],
  [/Mũ Hải Quân/gi, 'Marine Cap'],
  [/Mũ Cướp Biển/gi, 'Pirate Tricorne'],
  [/Mũ Cao Bồi/gi, 'Cowboy Hat'],
  [/Mũ Bảo Hộ/gi, 'Protective Helmet'],
  [/Mũ Trùm Lông/gi, 'Fur Hood'],
  [/Mũ Đấu Sĩ/gi, 'Gladiator Helm'],
  [/Mũ Sắt/gi, 'Iron Helmet'],
  [/Mũ Giáp/gi, 'Armored Helm'],
  [/Mũ Chóp Cao/gi, 'Top Hat'],
  [/Mũ Ba Góc/gi, 'Tricorne Hat'],
  [/Mũ Hai Sừng/gi, 'Bicorn Hat'],
  [/Mũ Rơm/gi, 'Straw Hat'],
  [/Mũ Hồng/gi, 'Pink Hat'],
  [/Vương Miện/gi, 'Crown'],
  [/Kính Râm/gi, 'Sunglasses'],
  [/Kính Mắt/gi, 'Glasses'],
  [/Kính Tròn/gi, 'Round Glasses'],
  [/Kính Phi Công/gi, 'Aviator Goggles'],
  [/Kính Bắn Tỉa/gi, 'Sniper Goggles'],
  [/Kính Bác Sĩ/gi, 'Doctor Glasses'],
  [/Kính Holo/gi, 'Holo Visor'],
  [/Kính Chiến Binh/gi, 'Warrior Visor'],
  [/Mặt Nạ/gi, 'Mask'],
  [/Bịt Mắt Ngủ/gi, 'Sleep Mask'],
  [/Găng Tay/gi, 'Gloves'],
  [/Ủng Phản Lực/gi, 'Jet-Propulsion Boots'],
  [/Ủng Chiến Giáp/gi, 'Armored Combat Boots'],
  [/Ủng Chiến Binh/gi, 'Warrior Boots'],
  [/Ủng Khóa Từ Trường/gi, 'Magnetic Lock Boots'],
  [/Bốt Cao Cổ/gi, 'Knee-High Boots'],
  [/Bốt Đi Tuyết/gi, 'Snow Boots'],
  [/Bốt Thép/gi, 'Steel Boots'],
  [/Giày Đẩy Đệm Khí/gi, 'Air-Cushion Hover Shoes'],
  [/Guốc Gỗ Geta/gi, 'Wooden Geta Sandals'],
  [/Danh Kiếm/gi, 'Famed Blade'],
  [/Thanh Đại Đao/gi, 'Great Nodachi'],
  [/Tam Đao/gi, 'Three Swords'],
  [/Tam Bảo Đao/gi, 'Three Sacred Blades'],
  [/Tam Kiếm/gi, 'Three Blades'],
  [/Kiếm Bạc/gi, 'Silver Sword'],
  [/Kiếm Gậy/gi, 'Cane Sword'],
  [/Thần Chùy/gi, 'Divine War Hammer'],
  [/Chùy Sắt/gi, 'Iron Kanabo'],
  [/Đinh Ba/gi, 'Trident'],
  [/Rìu Chiến/gi, 'Battle Axe'],
  [/Trượng Sấm/gi, 'Thunder Staff'],
  [/Trượng Đao/gi, 'Sword Cane'],
  [/Trượng Hoàng Kim/gi, 'Golden Staff'],
  [/Xiềng Xích/gi, 'Chains'],
  [/Hải Lâu Thạch/gi, 'Seastone'],
  [/Đá Biển/gi, 'Seastone'],
  [/Hào Quang/gi, 'Aura'],
  [/Vòng Hào Quang/gi, 'Halo Aura'],
  [/Cầu Vai/gi, 'Epaulettes'],
  [/Giáp Vai/gi, 'Pauldrons'],
  [/Cà Vạt/gi, 'Tie'],
  [/Nơ Bướm/gi, 'Bowtie'],
  [/Vòng Cổ/gi, 'Necklace'],
  [/Khuyên Tai/gi, 'Earrings'],
  [/Trâm Cài/gi, 'Hairpin'],
  [/Quạt Giấy/gi, 'Folding Fan'],
  [/Ba Lô/gi, 'Backpack'],
  [/Lửa Xanh/gi, 'Blue Flames'],
  [/Hắc Lôi/gi, 'Black Lightning'],
  [/Chớp Đen/gi, 'Black Lightning'],
  [/Đỏ Thẫm/gi, 'Crimson'],
  [/Hoàng Kim/gi, 'Golden'],
  [/Bạch Kim/gi, 'Platinum'],
  [/Hắc Kim/gi, 'Obsidian Gold'],
];

export function getLocalizedSkinKitPiece(
  piece: string,
  lang: CatalogLang
): string {
  if (lang === 'vi') {
    return isOriginalHeroEdition() ? sanitizeOriginalIpText(piece, 'vi') : piece;
  }
  let out = KIT_PIECE_EN[piece] ?? piece;
  if (out === piece) {
    for (const [pattern, replacement] of KIT_PIECE_PHRASE_REPLACEMENTS) {
      out = out.replace(pattern, replacement);
    }
  }
  const enOut = ensurePureEnglish(out);
  return isOriginalHeroEdition()
    ? ensurePureEnglish(sanitizeOriginalIpText(enOut, 'en'))
    : enOut;
}

export function getLocalizedRuneName(
  runeId: string,
  rawName: string,
  lang: CatalogLang
): string {
  const entry = RUNE_CATALOG.find((r) => r.id === runeId);
  const viName = entry?.name ?? rawName;
  if (lang === 'vi') return viName;
  return RUNE_EN[runeId]?.name ?? ensurePureEnglish(viName);
}

export function getLocalizedRuneDescription(
  runeId: string,
  rawDesc: string,
  lang: CatalogLang
): string {
  const entry = RUNE_CATALOG.find((r) => r.id === runeId);
  const viDesc = entry?.description ?? rawDesc;
  if (lang === 'vi') return viDesc;
  return RUNE_EN[runeId]?.desc ?? ensurePureEnglish(viDesc);
}

export function getLocalizedSkillName(
  skillId: string,
  rawName: string,
  lang: CatalogLang
): string {
  if (lang === 'vi') {
    const custom = CUSTOM_SKILL_CATALOG.find((s) => s.id === skillId);
    if (custom) return custom.name;
    const combo = COMBO_TECHNIQUE_CATALOG.find((c) => c.id === skillId);
    if (combo) return combo.name;
    const scroll = SKILL_SCROLL_CATALOG.find((s) => s.id === skillId);
    if (scroll) return scroll.name;
    const variant = SKILL_VARIANTS.find((v) => v.id === skillId);
    if (variant) return variant.name;
    return rawName;
  }

  const custom = CUSTOM_SKILL_CATALOG.find((s) => s.id === skillId);
  if (custom?.nameEn) return ensurePureEnglish(custom.nameEn);
  const combo = COMBO_TECHNIQUE_CATALOG.find((c) => c.id === skillId);
  if (combo?.nameEn) return ensurePureEnglish(combo.nameEn);
  if (SCROLL_AND_VARIANT_EN[skillId]) return SCROLL_AND_VARIANT_EN[skillId].name;
  if (SKILL_RAW_EN[rawName]) return SKILL_RAW_EN[rawName];

  // Dynamic Surge / Shatter Impact / Final pattern used by specsLoader.ts
  if (rawName) {
    let translated = rawName.replace(/: Bùng Nổ$/, ': Surge');
    for (const [fid, fData] of Object.entries(FIGHTER_CATALOG)) {
      const fEn = FIGHTER_EN[fid];
      if (!fEn) continue;
      if (translated.includes(fData.commercialName)) {
        translated = translated.replaceAll(fData.commercialName, fEn.name);
      }
      if (fData.signatureMoves?.awakenName && translated.includes(fData.signatureMoves.awakenName)) {
        translated = translated.replaceAll(
          fData.signatureMoves.awakenName,
          ensurePureEnglish(fData.signatureMoves.awakenName)
        );
      }
    }
    return ensurePureEnglish(translated);
  }
  return ensurePureEnglish(skillId);
}

export function getLocalizedSkillDescription(
  skillId: string,
  rawDesc: string,
  lang: CatalogLang
): string {
  if (lang === 'vi') {
    const custom = CUSTOM_SKILL_CATALOG.find((s) => s.id === skillId);
    if (custom) return custom.description;
    const combo = COMBO_TECHNIQUE_CATALOG.find((c) => c.id === skillId);
    if (combo) return combo.description;
    const scroll = SKILL_SCROLL_CATALOG.find((s) => s.id === skillId);
    if (scroll) return scroll.description;
    const variant = SKILL_VARIANTS.find((v) => v.id === skillId);
    if (variant) return variant.description;
    return rawDesc;
  }

  const custom = CUSTOM_SKILL_CATALOG.find((s) => s.id === skillId);
  if (custom?.descriptionEn) return ensurePureEnglish(custom.descriptionEn);
  const combo = COMBO_TECHNIQUE_CATALOG.find((c) => c.id === skillId);
  if (combo?.descriptionEn) return ensurePureEnglish(combo.descriptionEn);
  if (SCROLL_AND_VARIANT_EN[skillId]) return SCROLL_AND_VARIANT_EN[skillId].desc;
  return ensurePureEnglish(rawDesc);
}

export function getLocalizedShipName(
  shipId: string,
  rawName: string,
  lang: CatalogLang
): string {
  const entry = (SHIPS_CATALOG as Record<string, (typeof SHIPS_CATALOG)[keyof typeof SHIPS_CATALOG]>)[shipId];
  const baseName = entry?.name ?? rawName;
  if (lang === 'vi') return baseName;
  return SHIP_EN[shipId]?.name ?? ensurePureEnglish(baseName);
}

export function getLocalizedShipRoleBadge(
  shipId: string,
  rawRoleBadge: string,
  lang: CatalogLang
): string {
  if (lang === 'vi') return rawRoleBadge;
  return SHIP_EN[shipId]?.roleBadge ?? ensurePureEnglish(rawRoleBadge);
}

export function getLocalizedPetName(
  petId: string,
  rawName: string,
  lang: CatalogLang
): string {
  const entry = PETS_CATALOG.find((p) => p.id === petId);
  if (lang === 'vi') return entry?.nameVi ?? rawName;
  return PET_EN[petId]?.name ?? entry?.nameEn ?? ensurePureEnglish(rawName);
}

export function getLocalizedModeLabel(mode: string, lang: CatalogLang): string {
  const hit = MODE_LABELS[mode];
  if (hit) return hit[lang];
  if (lang === 'en') {
    return ensurePureEnglish(mode.replace(/_/g, ' '));
  }
  return mode.replace(/_/g, ' ');
}

const SERVER_NOTICE_PATTERNS: ReadonlyArray<{ re: RegExp; en: string | ((m: RegExpMatchArray) => string) }> = [
  { re: /^Không đủ Vàng/i, en: 'Not enough Gold (Berry).' },
  { re: /^Không đủ Kim Cương/i, en: 'Not enough Gems (Diamonds).' },
  { re: /^Đã sở hữu/i, en: 'Already owned.' },
  { re: /^Cần đăng nhập/i, en: 'Please sign in to perform this action.' },
  { re: /^Phiên đăng nhập hết hạn/i, en: 'Session expired. Please sign in again.' },
  { re: /^Không tìm thấy phòng/i, en: 'Room not found.' },
  { re: /^Phòng đã đầy/i, en: 'Room is already full.' },
  { re: /^Mật khẩu không đúng/i, en: 'Incorrect password.' },
  { re: /^Tên đăng nhập hoặc email đã tồn tại/i, en: 'Username or email already exists.' },
  { re: /^Chưa đủ điều kiện/i, en: 'Requirements not met yet.' },
  {
    re: /Đã tìm thấy (\d+)\/(\d+)/i,
    en: (m) => `Found ${m[1]}/${m[2]} players`,
  },
  {
    re: /Cần sở hữu tướng gốc trước/i,
    en: 'Own the base hero permanently first.',
  },
];

let noticeNames: Map<string, string> | null = null;

/** Names of things that the server writes into its texts. A name it does not know (a player's) stays as it is. */
function noticeNameInEnglish(value: string): string {
  if (!noticeNames) {
    noticeNames = new Map();
    for (const pet of PETS_CATALOG) noticeNames.set(pet.nameVi, getLocalizedPetName(pet.id, pet.nameVi, 'en'));
    for (const [id, ship] of Object.entries(SHIPS_CATALOG)) noticeNames.set(ship.name, getLocalizedShipName(id, ship.name, 'en'));
    for (const rune of RUNE_CATALOG) noticeNames.set(rune.name, getLocalizedRuneName(rune.id, rune.name, 'en'));
    for (const skill of [...CUSTOM_SKILL_CATALOG, ...COMBO_TECHNIQUE_CATALOG, ...SKILL_SCROLL_CATALOG]) {
      noticeNames.set(skill.name, getLocalizedSkillName(skill.id, skill.name, 'en'));
    }
  }
  const slot = /^Vòng (I{1,3}) · Ngọc (Đỏ|Tím|Xanh) ([AB])$/.exec(value);
  if (slot) {
    const color = slot[2] === 'Đỏ' ? 'Red' : slot[2] === 'Tím' ? 'Purple' : 'Green';
    return `Ring ${slot[1]} · ${color} Rune ${slot[3]}`;
  }
  return noticeNames.get(value) ?? value;
}

export function getLocalizedServerNotice(
  rawMessage: string,
  lang: CatalogLang
): string {
  if (!rawMessage) return '';
  if (lang === 'vi') return rawMessage;
  const known = translateServerNotice(rawMessage, noticeNameInEnglish);
  if (known !== null) return known;
  for (const rule of SERVER_NOTICE_PATTERNS) {
    const match = rawMessage.match(rule.re);
    if (match) {
      return typeof rule.en === 'function' ? rule.en(match) : rule.en;
    }
  }
  return ensurePureEnglish(rawMessage);
}

let fightNames: Map<string, string> | null = null;

/** Names inside a fight text (heroes, moves, ships). Over a fighter's head they are written in capitals. */
function fightNameInEnglish(value: string): string {
  if (!VI_DIACRITIC_RE.test(value)) return value;
  if (!fightNames) {
    fightNames = new Map();
    const add = (vi: string | undefined, en: string | undefined): void => {
      if (vi && en) fightNames?.set(vi.toUpperCase(), en);
    };
    for (const [vi, en] of Object.entries(SKILL_RAW_EN)) add(vi, en);
    for (const [id, vi] of Object.entries(FORM_NAMES_VI)) add(vi, FORM_NAMES_EN[id]);
    for (const skill of [...CUSTOM_SKILL_CATALOG, ...COMBO_TECHNIQUE_CATALOG, ...SKILL_SCROLL_CATALOG]) {
      add(skill.name, getLocalizedSkillName(skill.id, skill.name, 'en'));
    }
    for (const [id, ship] of Object.entries(SHIPS_CATALOG)) {
      add(ship.name, SHIP_EN[id]?.name);
      add(ship.activeCannon.cannonName, SHIP_EN[id]?.cannonName);
    }
    // "(Pre-Time-Skip · …)" belongs to the hero list, not over a fighter's head
    for (const [id, hero] of Object.entries(FIGHTER_CATALOG)) {
      add(hero.commercialName, getLocalizedFighterName(id, 'en').replace(/\s*\(.*\)$/, ''));
    }
  }
  const capitals = value.toUpperCase();
  const en = fightNames.get(capitals) ?? ensurePureEnglish(value);
  return value === capitals ? en.toUpperCase() : en;
}

const fightTextCache = new Map<string, string>();

/**
 * A text that the fight engine made (floating words, banners, labels) in the player's language.
 * The engine writes Vietnamese; damage numbers and English words pass through at no cost.
 */
export function getLocalizedFightText(raw: string, lang: CatalogLang): string {
  if (!raw || lang === 'vi' || !VI_DIACRITIC_RE.test(raw)) return raw;
  const cached = fightTextCache.get(raw);
  if (cached !== undefined) return cached;
  const text =
    translateFightText(raw, fightNameInEnglish) ??
    translateServerNotice(raw, noticeNameInEnglish) ??
    fightNameInEnglish(raw);
  if (fightTextCache.size > 500) fightTextCache.clear();
  fightTextCache.set(raw, text);
  return text;
}

const RANKED_TIER_TITLE_EN: Record<string, string> = {
  EAST_BLUE: 'East Blue Rookie',
  GRAND_LINE: 'Grand Line Pirate',
  SUPERNOVA: 'Supernova',
  WARLORD: 'Warlord of the Sea',
  YONKO: 'Emperor of the Sea',
  PIRATE_KING: 'Pirate King',
};

const RANKED_METAL_EN: Record<string, string> = {
  Đồng: 'Bronze',
  Bạc: 'Silver',
  Vàng: 'Gold',
  'Bạch Kim': 'Platinum',
  'Kim Cương': 'Diamond',
  'Huyền Thoại': 'Mythic',
};

export function getLocalizedRankedTierTitle(
  tierId: string,
  rawTitle: string,
  lang: CatalogLang
): string {
  if (lang === 'vi') return rawTitle;
  return RANKED_TIER_TITLE_EN[tierId] ?? ensurePureEnglish(rawTitle);
}

export function getLocalizedRankedMetal(
  rawMetal: string,
  lang: CatalogLang
): string {
  if (lang === 'vi') return rawMetal;
  return RANKED_METAL_EN[rawMetal] ?? ensurePureEnglish(rawMetal);
}
