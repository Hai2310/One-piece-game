/**
 * Original-IP Hero, Form & 3D Outfit Visual Edition (`Astral Sea Vanguard`)
 *
 * Isolates all copyright-free original anime character names, epithets, form titles,
 * outfit lore, 3D `.glb` paths (`/models/heroes_orig/*.glb`, `/models/outfits_orig/*.glb`),
 * and 2D portraits (`/assets/portraits_orig/...`) so:
 *   1. All 43 internal `FighterId`s, movesets, skills, combos, hitboxes, and stats remain 100% unchanged.
 *   2. Live deployed web (`--prod` serving `dist/` on port 3007) stays 100% untouched.
 *   3. Localhost (`localhost` / `127.0.0.1` or `ORIGINAL_HEROES=1` / `VITE_ORIGINAL_HEROES=1`)
 *      runs the complete copyright-free Original Anime 3D Hero & Outfit Edition.
 */

import type { FighterId } from './economyCatalog.ts';
import {
  FIGHTER_ELEMENT_PROFILE,
  HERO_ELEMENT_META,
  HERO_STEM_TO_ORIG_CODENAME,
  ORIG_CODENAME_TO_OUTFIT_STEM,
  OUTFIT_STEM_TO_ORIG_CODENAME,
  type CharacterProfile,
} from './originalCharacterProfiles.ts';

export function isOriginalHeroEdition(): boolean {
  // Explicit Node / Server / CLI environment check
  if (typeof process !== 'undefined' && process.env) {
    if (
      process.env.ORIGINAL_HEROES === '0' ||
      process.env.VITE_ORIGINAL_HEROES === '0'
    ) {
      return false;
    }
    if (
      process.env.ORIGINAL_HEROES === '1' ||
      process.env.VITE_ORIGINAL_HEROES === '1'
    ) {
      return true;
    }
  }

  // Vite / Browser check
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
    if (metaEnv) {
      if (metaEnv.VITE_ORIGINAL_HEROES === '0') return false;
      if (metaEnv.VITE_ORIGINAL_HEROES === '1') return true;
    }
  } catch {
    // Ignore when evaluated outside ESM/Vite
  }

  if (typeof window !== 'undefined' && window.location) {
    const search = window.location.search || '';
    if (search.includes('canon=1')) return false;
    if (search.includes('orig=1')) return true;
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return true;
    }
  }

  return false;
}

export interface OrigHeroMeta {
  nameVi: string;
  nameEn: string;
  epithetVi: string;
  epithetEn: string;
  archetypeVi: string;
  archetypeEn: string;
  critNameVi: string;
  critNameEn: string;
  critDescVi: string;
  critDescEn: string;
  portrait: string;
}

export const ORIG_HERO_META: Readonly<Record<FighterId, OrigHeroMeta>> = {
  luffy: {
    nameVi: 'Kaelen · Tân Binh Hải Phong',
    nameEn: 'Kaelen · Gale Vanguard',
    epithetVi: 'Chiến Binh Linh Đàn Đông Hải · Xung Nhịp Tốc Độ & Khổng Quyền',
    epithetEn: 'Azure Sea Elastic Brawler · Pulse Overdrive & Titan Fist',
    archetypeVi: 'Đấu Sĩ Linh Đàn Tốc Chiến · Nạp Nộ Biến Hình Liên Hoàn',
    archetypeEn: 'Elastic Martial Brawler · Rapid Pulse & Giant Fist Morph',
    critNameVi: 'Ý Chí Hải Phong',
    critNameEn: 'Tempest Vanguard Will',
    critDescVi: 'Đòn chí mạng hồi ngay +14 Nộ để kích hoạt Xung Nhịp Cấp 2 & Cấp 3 cực nhanh.',
    critDescEn: 'Critical hits grant +14 instant Rage to rapidly activate Pulse Tier 2 & Tier 3.',
    portrait: '/assets/portraits_orig/kaelen_rookie_vanguard.jpg',
  },
  luffy_post_ts: {
    nameVi: 'Kaelen · Bá Vương Hải Lưu',
    nameEn: 'Kaelen · Sovereign Tempest',
    epithetVi: 'Thuyền Trưởng Hải Đoàn Phong Vương · Thức Tỉnh Thái Dương Thần',
    epithetEn: 'Tempest Fleet Captain · Full 5-Tier Solar Zenith Awakening',
    archetypeVi: 'Đấu Sĩ Đa Dạng 5 Cấp Biến Hình · Bá Khí Sấm Đen & Thần Mặt Trời',
    archetypeEn: '5-Form Sovereign Brawler · Astral Lightning & Solar God Zenith',
    critNameVi: 'Nhịp Tim Thái Dương',
    critNameEn: 'Solar Zenith Heartbeat',
    critDescVi: 'Đòn chí mạng phóng xung lực bá vương và hồi nhanh thanh Nộ thức tỉnh.',
    critDescEn: 'Critical hits unleash sovereign shockwaves and accelerate Awakening Rage.',
    portrait: '/assets/portraits_orig/kaelen_gale_vanguard.jpg',
  },
  zoro: {
    nameVi: 'Raizen · Tam Tuyệt Kiếm Thánh',
    nameEn: 'Raizen · Tri-Blade Sovereign',
    epithetVi: 'Kiếm Hào Bích Ảnh · Tam Tinh Bảo Đao & Minh Vương Kiếm Thế',
    epithetEn: 'Emerald Shadow Swordmaster · Tri-Star Katanas & Abyssal King',
    archetypeVi: 'Kiếm Sĩ Sát Thương Chí Mạng · Xuyên Giáp & Cửu Ảnh Minh Kiếm',
    archetypeEn: 'Armor-Piercing Crit Swordsman · Nine-Phantom Blade Storm',
    critNameVi: 'Hắc Tinh Xuyên Giáp Trảm',
    critNameEn: 'Star-Forged Armor Cleave',
    critDescVi: 'Đòn chí mạng bỏ qua 25% giáp phòng thủ và bào mòn mạnh thanh đỡ đòn.',
    critDescEn: 'Critical hits deal +25% armor penetration and heavily shred enemy guard.',
    portrait: '/assets/portraits_orig/raizen_jade_samurai.jpg',
  },
  zoro_pre_ts: {
    nameVi: 'Raizen · Lãng Khách Tam Đao',
    nameEn: 'Raizen · Wandering Tri-Blade',
    epithetVi: 'Thợ Săn Lãng Khách · Sư Tử Tuyệt Trảm & Quỷ Ảnh Cửu Kiếm',
    epithetEn: 'Roaming Blade Hunter · Lion Flash & Nine-Blade Phantom',
    archetypeVi: 'Tam Đao Tốc Trảm · Phản Đòn Rút Kiếm Xuyên Thép',
    archetypeEn: 'Three-Blade Iai Blitz · Steel-Cutting Counter Slash',
    critNameVi: 'Hơi Thở Trảm Thiết',
    critNameEn: 'Breath of Severed Steel',
    critDescVi: 'Đòn chí mạng chém xuyên 25% giáp đỡ đòn bằng kiếm ý sắc bén.',
    critDescEn: 'Critical hits slice through 25% guard armor with razor sword intent.',
    portrait: '/assets/portraits_orig/raizen_young_ronin.jpg',
  },
  sanji: {
    nameVi: 'Veyron · Hỏa Cước Công Tử',
    nameEn: 'Veyron · Blazing Sky-Chevalier',
    epithetVi: 'Kỵ Sĩ Không Chiến · Hồng Liên Cước & Lam Viêm Thần Tốc',
    epithetEn: 'Aerial Flame Chevalier · Crimson Heel & Azure Plasma Kick',
    archetypeVi: 'Sát Thủ Không Chiến Tốc Độ Cao · Thiêu Đốt Lửa Xanh',
    archetypeEn: 'High-Speed Aerial Assassin · Superheated Azure Plasma Burn',
    critNameVi: 'Lam Viêm Thiêu Đốt',
    critNameEn: 'Azure Plasma Scorch',
    critDescVi: 'Đòn chí mạng thiêu đốt mục tiêu bằng lửa xanh siêu nhiệt trong 3 giây.',
    critDescEn: 'Critical hits ignite targets with superheated blue plasma flames for 3 seconds.',
    portrait: '/assets/portraits_orig/veyron_sky_chevalier.jpg',
  },
  sanji_pre_ts: {
    nameVi: 'Veyron · Hắc Vũ Cước Sư',
    nameEn: 'Veyron · Obsidian Kick Cavalier',
    epithetVi: 'Quý Công Tử Hắc Cước · Ma Viêm Xoáy Cước Phá Giáp',
    epithetEn: 'Obsidian Suit Martial Cavalier · Blazing Heel Spin Breaker',
    archetypeVi: 'Liên Hoàn Cước Tốc Độ · Phá Thế Phòng Thủ Tầm Gần',
    archetypeEn: 'Rapid Kick Combo Specialist · Guard-Breaking Flame Heel',
    critNameVi: 'Ma Viêm Ma Sát Cước',
    critNameEn: 'Friction Blaze Heel',
    critDescVi: 'Đòn chí mạng nung đỏ gót giày thiêu đốt kẻ địch và phá vỡ thế thủ.',
    critDescEn: 'Critical hits superheat the heel to scorch enemies and break defensive stances.',
    portrait: '/assets/portraits_orig/veyron_azure_cavalier.jpg',
  },
  nami_pre_ts: {
    nameVi: 'Lyra · Hoa Tiêu Thiên Khí',
    nameEn: 'Lyra · Sky-Current Navigator',
    epithetVi: 'Pháp Sư Khí Tượng · Ảo Ảnh Sương Mù & Lôi Vân Trượng',
    epithetEn: 'Arcana Weather Tactician · Mirage Mist & Thunder Nimbus Staff',
    archetypeVi: 'Pháp Sư Tầm Trung · Bẫy Ảo Ảnh & Sét Lan Khống Chế',
    archetypeEn: 'Mid-Range Weather Mage · Mirage Illusions & Thunder AoE',
    critNameVi: 'Lôi Cầu Xung Điện',
    critNameEn: 'Arcana Thunder Sphere',
    critDescVi: 'Đòn chí mạng kích nổ cầu sét gây +22 sát thương chuẩn và tê liệt nhẹ.',
    critDescEn: 'Critical hits detonate thunder orbs for +22 true damage and brief paralysis.',
    portrait: '/assets/portraits_orig/lyra_sky_navigator.jpg',
  },
  nami_storm: {
    nameVi: 'Lyra · Nữ Thần Bão Tố',
    nameEn: 'Lyra · Tempest Valkyrie',
    epithetVi: 'Thánh Nữ Lôi Vân · Tinh Linh Bão Sấm & Cuồng Phong Thiên Phạt',
    epithetEn: 'Stormweaver Valkyrie · Living Thunder Spirit & Cyclone Wrath',
    archetypeVi: 'Pháp Sư Bùng Nổ Sét Diện Rộng · Làm Choáng Liên Chuỗi',
    archetypeEn: 'AoE Lightning Burst Mage · Chain-Stun Storm Control',
    critNameVi: 'Lôi Linh Liên Xích',
    critNameEn: 'Chain Storm Spirit',
    critDescVi: 'Đòn chí mạng giật sét dây chuyền gây +22 sát thương chuẩn và choáng ngắn.',
    critDescEn: 'Critical hits arc storm lightning for +22 true damage and brief stun.',
    portrait: '/assets/portraits_orig/lyra_storm_valkyrie.jpg',
  },
  usopp_sogeking: {
    nameVi: 'Zephyr · Mặt Nạ Ưng Tinh',
    nameEn: 'Zephyr · Hawk-Star Marksman',
    epithetVi: 'Xạ Thủ Mặt Nạ Chim Ưng · Phản Chấn Xung Kích & Hỏa Điểu Tiễn',
    epithetEn: 'Masked Falcon Sharpshooter · Impact Pulse & Firebird Bolt',
    archetypeVi: 'Xạ Thủ Cơ Động · Đạn Lửa Tầm Xa & Phản Đòn Xung Lực',
    archetypeEn: 'Tactical Crossbow Marksman · Impact Counter & Firebird Bolts',
    critNameVi: 'Hỏa Điểu Xuyên Vân Tiễn',
    critNameEn: 'Firebird Star Piercer',
    critDescVi: 'Đòn chí mạng thắp lửa mũi tên hỏa điểu thiêu đốt và xuyên khiên tầm xa.',
    critDescEn: 'Critical hits ignite firebird bolts to burn targets and pierce ranged guard.',
    portrait: '/assets/portraits_orig/zephyr_hawk_marksman.jpg',
  },
  usopp_snipe: {
    nameVi: 'Zephyr · Xạ Thần Thảo Mộc',
    nameEn: 'Zephyr · Sylvan Deadeye',
    epithetVi: 'Thần Tiễn Rừng Thiêng · Bẫy Dây Leo Cổ Thụ & Thấu Thị Tâm Nhãn',
    epithetEn: 'Sylvan Eagle Marksman · Living Vine Traps & Astral Sight',
    archetypeVi: 'Xạ Thủ Chí Mạng Tầm Xa · Kiểm Soát Khu Vực Bằng Bẫy Thực Vật',
    archetypeEn: 'High-Crit Long-Range Marksman · Botanical Zone Traps',
    critNameVi: 'Ưng Nhãn Xuyên Tâm',
    critNameEn: 'Astral Deadeye Pierce',
    critDescVi: 'Đòn chí mạng bắn trúng điểm yếu gây +25% xuyên giáp và đẩy lùi.',
    critDescEn: 'Critical hits strike weak spots for +25% armor penetration and knockback.',
    portrait: '/assets/portraits_orig/zephyr_sylvan_deadeye.jpg',
  },
  chopper_pre_ts: {
    nameVi: 'Poko · Linh Thú Dược Sư',
    nameEn: 'Poko · Spirit-Fawn Alchemist',
    epithetVi: 'Tiểu Linh Thú Giả Kim · Linh Đan Đa Hình & Cuồng Thú Khổng Lồ',
    epithetEn: 'Crystal-Antler Spirit Doctor · Elixir Morphs & Primal Behemoth',
    archetypeVi: 'Đấu Sĩ Linh Hoạt · Dò Điểm Yếu & Hóa Khổng Lồ Đột Biến',
    archetypeEn: 'Weak-Point Analyst Brawler · Heavy Hoof & Giant Behemoth',
    critNameVi: 'Linh Nhãn Phân Tích Điểm Yếu',
    critNameEn: 'Spirit Scope Weak-Spot',
    critDescVi: 'Đòn chí mạng tìm đúng kẽ hở giúp xuyên 25% giáp và dồn sát thương.',
    critDescEn: 'Critical hits pinpoint guard gaps for 25% armor pierce and heavy burst.',
    portrait: '/assets/portraits_orig/poko_celestial_healer.jpg',
  },
  chopper_monster: {
    nameVi: 'Poko · Thần Thú Biến Hóa',
    nameEn: 'Poko · Primal Spirit Shifter',
    epithetVi: 'Đại Dược Sư Linh Sơn · Võ Thuật Linh Thú & Bạo Chúa Cự Thú',
    epithetEn: 'Master Spirit Shifter · Martial Stance & Colossal Rune Behemoth',
    archetypeVi: 'Đấu Sĩ Chuyển Đổi Đa Dạng · Hóa Thần Thú Càn Quét Giao Tranh',
    archetypeEn: 'Multi-Form Shapeshifter · Colossal Behemoth Teamfight Tank',
    critNameVi: 'Linh Đan Bạo Phát',
    critNameEn: 'Primal Elixir Impulse',
    critDescVi: 'Đòn chí mạng tạo chấn động mạnh và tăng tốc tích Nộ hóa Cự Thú.',
    critDescEn: 'Critical hits deliver heavy shockwaves and accelerate Rage for Behemoth form.',
    portrait: '/assets/portraits_orig/poko_primal_fenrir.jpg',
  },
  robin_pre_ts: {
    nameVi: 'Selene · Học Giả Cổ Ngữ',
    nameEn: 'Selene · Astral Archivist',
    epithetVi: 'Bóng Hồng Di Tích · Huyền Hoa Khóa Khớp & Vũ Điệu Trăm Cánh',
    epithetEn: 'Relic Archivist · Phantom Petal Joint-Lock & Hundred-Wing Glide',
    archetypeVi: 'Pháp Sư Khống Chế Tầm Trung · Trói Chân & Hút Sinh Lực',
    archetypeEn: 'Mid-Range Control Sorceress · Phantom Bind & Vitality Drain',
    critNameVi: 'Huyền Hoa Tinh Khóa',
    critNameEn: 'Astral Lotus Lockdown',
    critDescVi: 'Đòn chí mạng triệu hồi ấn hoa trói địch, hút máu và kéo vào tầm khống chế.',
    critDescEn: 'Critical hits sprout restraining petals to drain HP and pull foes close.',
    portrait: '/assets/portraits_orig/selene_night_lotus.jpg',
  },
  robin_bloom: {
    nameVi: 'Selene · Huyền Hoa Ma Nữ',
    nameEn: 'Selene · Night-Lotus Sorceress',
    epithetVi: 'Nữ Hoàng Hoa Bóng Đêm · Ám Dực Ma Nữ & Thiên Hoa Tuyệt Khóa',
    epithetEn: 'Night-Orchid Empress · Abyssal Wing Avatar & Thousand-Petal Clutch',
    archetypeVi: 'Khống Chế Vùng Giao Tranh · Hóa Thân Ma Nữ Áp Chế Diện Rộng',
    archetypeEn: 'Zone Control Sorceress · Abyssal Wing Avatar Lock',
    critNameVi: 'Ám Hoa Đoạt Mệnh',
    critNameEn: 'Abyssal Petal Clutch',
    critDescVi: 'Đòn chí mạng trói chặt mục tiêu và hấp thụ sinh lực hồi phục bản thân.',
    critDescEn: 'Critical hits bind the target in dark petals and drain vitality.',
    portrait: '/assets/portraits_orig/selene_astral_archivist.jpg',
  },
  franky_pre_ts: {
    nameVi: 'Magnus · Chiến Giáp Hơi Nước',
    nameEn: 'Magnus · Aether-Forge Brawler',
    epithetVi: 'Kỹ Sư Thiết Quyền · Xích Quyền Phóng Lực & Pháo Áp Suất Aether',
    epithetEn: 'Master Aether-Smith · Chain Piston Right & Aether Pressure Cannon',
    archetypeVi: 'Đấu Sĩ Bán Cơ Khí · Phá Khiên Diện Rộng & Hỏa Phun Cận Chiến',
    archetypeEn: 'Armored Mech Brawler · Rocket Punch, Flame Vent & Air Cannon',
    critNameVi: 'Lõi Năng Lượng Quá Tải',
    critNameEn: 'Aether Core Overcharge',
    critDescVi: 'Đòn chí mạng nổ xung kích khí nén phá nát lá chắn kẻ địch xung quanh.',
    critDescEn: 'Critical hits fire compressed Aether shockwaves that shatter nearby shields.',
    portrait: '/assets/portraits_orig/magnus_aether_engineer.jpg',
  },
  franky_cyborg: {
    nameVi: 'Magnus · Đại Tướng Cơ Giáp',
    nameEn: 'Magnus · Centurion Mecha',
    epithetVi: 'Pháo Đài Thép Di Động · Quang Pháo Hủy Diệt & Chiến Giáp Tướng Quân',
    epithetEn: 'Heavy Reactor Cyborg · Photon Cannon & Centurion Shogun Mecha',
    archetypeVi: 'Đỡ Đòn Hạng Nặng · Triệu Hồi Cơ Giáp Khổng Lồ Càn Quét',
    archetypeEn: 'Heavy Armored Juggernaut · Photon Beam & Giant Shogun Mecha',
    critNameVi: ' Xung Lực Lò Phản Ứng',
    critNameEn: 'Reactor Overdrive Blast',
    critDescVi: 'Đòn chí mạng kích nổ pháo áp suất phá vỡ hoàn toàn thế đỡ đòn.',
    critDescEn: 'Critical hits detonate reactor air pressure to shatter enemy guard.',
    portrait: '/assets/portraits_orig/magnus_neon_cyborg.jpg',
  },
  brook_pre_ts: {
    nameVi: 'Noctis · Kiếm Sĩ Dạ Khúc',
    nameEn: 'Noctis · Nocturne Duelist',
    epithetVi: 'Quý Ông Dạ Khúc · Khúc Nhạc Ngủ Say & Tam Bộ Tuyệt Kiếm',
    epithetEn: 'Phantom Violin Fencer · Lullaby Sonata & Three-Pace Flash Cut',
    archetypeVi: 'Kiếm Sĩ Tốc Độ Ánh Chớp · Lướt Xuyên Qua Địch Kết Liễu',
    archetypeEn: 'Flash Fencing Duelist · Sleep Melody & Instant Sheathe Slash',
    critNameVi: 'Tam Bộ Dạ Khúc Trảm',
    critNameEn: 'Three-Pace Nocturne Cut',
    critDescVi: 'Đòn chí mạng tốc độ cực nhanh giúp nhận ngay +14 Nộ khi tra kiếm.',
    critDescEn: 'Blindingly fast critical hits grant +14 Rage immediately upon sheathing.',
    portrait: '/assets/portraits_orig/noctis_phantom_duelist.jpg',
  },
  brook_soul: {
    nameVi: 'Noctis · Linh Vương Băng Khúc',
    nameEn: 'Noctis · Frost-Soul Maestro',
    epithetVi: 'Nhạc Trưởng Minh Hàn · Hàn Khí Âm Giới & Kiếm Khúc Đoạt Hồn',
    epithetEn: 'Spectral Symphony King · Netherworld Frost & Soul-Chill Rapier',
    archetypeVi: 'Kiếm Sĩ Siêu Tốc · Đóng Băng Tốc Độ Địch & Tăng Tốc Bản Thân',
    archetypeEn: 'Hyper-Speed Frost Fencer · Spectral Chill & Movement Surge',
    critNameVi: 'Hàn Khí Minh Giới',
    critNameEn: 'Netherworld Frost Chill',
    critDescVi: 'Đòn chí mạng phủ băng hàn làm chậm đối thủ và tăng tốc chạy bản thân.',
    critDescEn: 'Critical hits chill enemy movement and boost your own speed.',
    portrait: '/assets/portraits_orig/noctis_frost_reaper.jpg',
  },
  jinbe_tide: {
    nameVi: 'Taidon · Hải Triều Võ Thánh',
    nameEn: 'Taidon · Abyssal Tide Grandmaster',
    epithetVi: 'Hiệp Sĩ Đại Dương · Thủy Triều Nhu Quyền & Sóng Ngầm Phá Giáp',
    epithetEn: 'Sea-Dragon Martial Sage · Tidal Karate & Internal Wave Breaker',
    archetypeVi: 'Võ Sư Công Thủ Toàn Diện · Phản Đòn Thủy Lực Xuyên Giáp',
    archetypeEn: 'Tidal Martial Grandmaster · Guard-Piercing Counter Shockwave',
    critNameVi: 'Thủy Chấn Xuyên Thấu',
    critNameEn: 'Tidal Internal Shockwave',
    critDescVi: 'Đòn chí mạng truyền sóng nước xuyên qua phòng thủ và hồi thể lực đỡ đòn.',
    critDescEn: 'Critical hits send water shockwaves past guard and restore block stamina.',
    portrait: '/assets/portraits_orig/taidon_tide_monk.jpg',
  },
  boa_empress: {
    nameVi: 'Seraphina · Nữ Đế Xà Tinh',
    nameEn: 'Seraphina · Serpent-Star Empress',
    epithetVi: 'Tuyệt Sắc Nữ Vương · Tinh Thạch Hóa Đá & Liên Hoàn Hương Cước',
    epithetEn: 'Imperial Star Sovereign · Crystal Petrification & Perfume Kick Arts',
    archetypeVi: 'Đấu Sĩ Khống Chế Cực Mạnh · Hóa Đá Mục Tiêu Mở Chuỗi Combo',
    archetypeEn: 'Petrifying Kick Empress · High-Crit Stun & Combo Control',
    critNameVi: 'Ấn Chú Hóa Đá',
    critNameEn: 'Starlight Petrification',
    critDescVi: 'Đòn chí mạng hóa đá kẻ địch trong chốc lát, kéo dài choáng để nối combo.',
    critDescEn: 'Critical hits briefly petrify enemies, extending stun to open combo chains.',
    portrait: '/assets/portraits_orig/seraphina_ruby_empress.jpg',
  },
  smoker_white: {
    nameVi: 'Vane · Bạch Vụ Chấp Pháp',
    nameEn: 'Vane · White-Mist Enforcer',
    epithetVi: 'Thợ Săn Sương Trắng · Phong Ấn Hồn Thạch & Bạch Vụ Truy Kích',
    epithetEn: 'White-Mist Marshal · Null-Stone Baton & Spectral Smoke Lockdown',
    archetypeVi: 'Đấu Sĩ Truy Đuổi Cơ Động · Hút Nộ & Khóa Kỹ Năng Thoát Thân',
    archetypeEn: 'Mist Vanguard Chaser · Rage-Draining Null-Stone Lockdown',
    critNameVi: 'Đầu Trượng Hồn Thạch',
    critNameEn: 'Null-Stone Baton Strike',
    critDescVi: 'Đòn chí mạng rút 16 Nộ của kẻ địch và khóa khả năng lướt trốn thoát.',
    critDescEn: 'Critical hits drain 16 enemy Rage and lock down movement escapes.',
    portrait: '/assets/portraits_orig/vane_mist_enforcer.jpg',
  },
  law_surgeon: {
    nameVi: 'Kurogane · Không Gian Kiếm Y',
    nameEn: 'Kurogane · Spatial Blade Savant',
    epithetVi: 'Kiếm Sư Dị Không · Lãnh Địa Không Gian & Đoạn Không Trường Đao',
    epithetEn: 'Dimensional Blade Savant · Spatial Domain & Internal Pulse Pierce',
    archetypeVi: 'Kiếm Sĩ Dịch Chuyển Chiến Thuật · Đột Kích Xuyên Giáp Tối Đa',
    archetypeEn: 'Spatial Teleportation Tactician · Defense-Bypassing Nodachi',
    critNameVi: 'Xung Đao Xuyên Nội Thể',
    critNameEn: 'Spatial Pulse Pierce',
    critDescVi: 'Đòn chí mạng bỏ qua 35% phòng thủ và giảm hồi chiêu Lãnh Địa Không Gian.',
    critDescEn: 'Critical hits bypass 35% defense and shorten Spatial Domain cooldowns.',
    portrait: '/assets/portraits_orig/kurogane_spatial_savant.jpg',
  },
  ace_flame: {
    nameVi: 'Ignis · Viêm Đế Hỏa Quyền',
    nameEn: 'Ignis · Solar-Fist Maverick',
    epithetVi: 'Thống Lĩnh Hỏa Diệm · Hỏa Quyền Bộc Phá & Đại Nhật Viêm Cầu',
    epithetEn: 'Blazing Maverick Commander · Solar Fire Fist & Supernova Sun Sphere',
    archetypeVi: 'Đấu Sĩ Pháp Sư Lửa Tầm Trung · Bùng Nổ Thiêu Đốt Diện Rộng',
    archetypeEn: 'Pyrokinetic Striker · Blazing Fireballs & Supernova Eruption',
    critNameVi: 'Viêm Đế Bộc Hỏa',
    critNameEn: 'Solar Flare Ignition',
    critDescVi: 'Đòn chí mạng phát nổ cột lửa thiêu đốt và gây thêm sát thương chuẩn.',
    critDescEn: 'Critical hits erupt in solar flames, scorching targets for bonus burn damage.',
    portrait: '/assets/portraits_orig/ignis_pyro_brawler.jpg',
  },
  enel_god: {
    nameVi: 'Raijin · Thiên Lôi Thần Vương',
    nameEn: 'Raijin · Sky-Thunder Sovereign',
    epithetVi: 'Chúa Tể Lôi Đình · Thiên Phạt Lôi Trụ & Hóa Thân Lôi Thần Khổng Lồ',
    epithetEn: 'Celestial Thunder God · Sky Judgment Pillar & 200M-Volt Storm Avatar',
    archetypeVi: 'Pháp Sư Sấm Sét Tối Thượng · Dịch Chuyển Tia Chớp & Hóa Thần',
    archetypeEn: 'Lightning Sovereign · Instant Blink & Giant Thunder God Avatar',
    critNameVi: 'Thiên Phạt Cao Áp',
    critNameEn: 'Celestial Voltage Surge',
    critDescVi: 'Đòn chí mạng phóng luồng điện cao áp xuyên giáp và làm tê liệt thoáng chốc.',
    critDescEn: 'Critical hits discharge high-voltage lightning that pierces armor and stuns.',
    portrait: '/assets/portraits_orig/raijin_thunder_deity.jpg',
  },
  magellan_venom: {
    nameVi: 'Malakor · Minh Ngục Độc Vương',
    nameEn: 'Malakor · Abyss-Venom Warden',
    epithetVi: 'Cai Ngục Thâm Uyên · Tam Đầu Độc Long & Hóa Thân Quỷ Độc Hủy Diệt',
    epithetEn: 'Abyssal Bastion Warden · Three-Headed Hydra & Plague Archdemon',
    archetypeVi: 'Kiểm Soát Vùng Độc Ăn Mòn · Hút Sinh Lực & Hóa Đại Quỷ Độc',
    archetypeEn: 'Corrosive Venom Zone Controller · Armor-Melting Plague Demon',
    critNameVi: 'Kịch Độc Thâm Uyên',
    critNameEn: 'Abyssal Corrosive Venom',
    critDescVi: 'Đòn chí mạng ăn mòn sinh lực địch, hồi 2.5% HP và tăng nhanh thanh Nộ.',
    critDescEn: 'Critical hits siphon toxic vitality, healing 2.5% HP and boosting Rage.',
    portrait: '/assets/portraits_orig/malakor_venom_warden.jpg',
  },
  marco_phoenix: {
    nameVi: 'Aurelius · Thanh Phượng Thống Lĩnh',
    nameEn: 'Aurelius · Azure-Phoenix Commander',
    epithetVi: 'Thống Lĩnh Cánh Lam Viêm · Lửa Tái Sinh Bất Tử & Thiên Phượng Xung Kích',
    epithetEn: 'Immortal Wing Commander · Regenerating Cyan Flames & Phoenix Dive',
    archetypeVi: 'Đấu Sĩ Không Chiến Bền Bỉ · Tự Hồi Máu Khi Tấn Công Chí Mạng',
    archetypeEn: 'Immortal Aerial Striker · Cyan Flame Self-Regeneration',
    critNameVi: 'Lửa Phượng Hoàng Tái Sinh',
    critNameEn: 'Azure Phoenix Rebirth',
    critDescVi: 'Mỗi đòn chí mạng hồi 3.5% HP tối đa nhờ lửa bất tử và cộng +8 Nộ.',
    critDescEn: 'Each critical hit restores 3.5% Max HP with immortal flames and grants +8 Rage.',
    portrait: '/assets/portraits_orig/aurelius_phoenix_paladin.jpg',
  },
  doflamingo_string: {
    nameVi: 'Vesper · Huyết Vũ Khôi Lỗi Vương',
    nameEn: 'Vesper · Scarlet-Plume Marionette',
    epithetVi: 'Bá Chúa Tơ Huyết · Lồng Giam Tuyệt Vọng & Mười Sáu Mũi Tơ Thánh',
    epithetEn: 'Crimson-Plume Overlord · Razor Thread Cage & Sixteen Sacred Lances',
    archetypeVi: 'Sát Thủ Khống Chế Tầm Trung · Cắt Đứt Chảy Máu & Kéo Giật Mục Tiêu',
    archetypeEn: 'Razor-Thread Assassin · Bleeding Laceration & Arena Cage Control',
    critNameVi: 'Tơ Huyết Cắt Động Mạch',
    critNameEn: 'Crimson Razor Threads',
    critDescVi: 'Đòn chí mạng gây xuất huyết và giật kéo đối thủ vào chuỗi liên kích.',
    critDescEn: 'Critical hits inflict bleeding lacerations and yank foes into combos.',
    portrait: '/assets/portraits_orig/vesper_crimson_puppeteer.jpg',
  },
  kizaru_light: {
    nameVi: 'Solarius · Quang Tốc Đô Đốc',
    nameEn: 'Solarius · Prismatic Light Arbiter',
    epithetVi: 'Thánh Phán Ánh Sáng · Quang Kiếm Tốc Biến & Mưa Quang Tử Hủy Diệt',
    epithetEn: 'Grand Arbiter of Light · Lightspeed Blink & Prismatic Photon Rain',
    archetypeVi: 'Sát Thủ Tốc Độ Ánh Sáng · Bắn Tỉa Laser & Đột Kích Tức Thời',
    archetypeEn: 'Lightspeed Blitz Assassin · Prismatic Laser Barrage',
    critNameVi: 'Khúc Xạ Quang Tốc',
    critNameEn: 'Prismatic Lightspeed Burst',
    critDescVi: 'Đòn chí mạng phát nổ chùm tia quang tử phụ gây thêm +26 sát thương.',
    critDescEn: 'Critical hits detonate a secondary photon burst dealing +26 instant damage.',
    portrait: '/assets/portraits_orig/solarius_photon_arbiter.jpg',
  },
  akainu_magma: {
    nameVi: 'Vulcan · Dung Nham Thống Soái',
    nameEn: 'Vulcan · Magma Grand Marshal',
    epithetVi: 'Nguyên Soái Hỏa Sơn · Thiết Quyền Nham Thạch & Mưa Thiên Thạch Lửa',
    epithetEn: 'Supreme Volcanic Marshal · Molten Magma Fist & Meteor Eruption',
    archetypeVi: 'Đấu Sĩ Sát Thương Thiêu Đốt Hủy Diệt · Nung Chảy Mọi Lá Chắn',
    archetypeEn: 'Heavy Volcanic Juggernaut · Guard-Melting Magma Eruption',
    critNameVi: 'Nanh Sói Dung Nham',
    critNameEn: 'Molten Hellhound Fang',
    critDescVi: 'Đòn chí mạng thiêu rụi mục tiêu và làm tan chảy thanh thể lực đỡ đòn.',
    critDescEn: 'Critical hits fiercely scorch targets and melt defensive guard stamina.',
    portrait: '/assets/portraits_orig/vulcan_magma_warden.jpg',
  },
  aokiji_frost: {
    nameVi: 'Glacius · Vĩnh Băng Đô Đốc',
    nameEn: 'Glacius · Absolute-Zero Arbiter',
    epithetVi: 'Phán Quan Băng Tuyết · Kỷ Nguyên Đóng Băng & Hàn Băng Chiến Đao',
    epithetEn: 'Glacial Frost Arbiter · Absolute-Zero Age & Cryo-Sabre Arts',
    archetypeVi: 'Khống Chế Đóng Băng Toàn Sân · Khuếch Đại Sát Thương Mục Tiêu Lạnh',
    archetypeEn: 'Arena-Wide Freeze Controller · Glacial Sabre Shatter',
    critNameVi: 'Độ Không Tuyệt Đối',
    critNameEn: 'Absolute-Zero Frostbite',
    critDescVi: 'Đòn chí mạng phủ sương băng làm chậm địch và tăng sát thương đòn kế tiếp.',
    critDescEn: 'Critical hits coat foes in frost, slowing movement and amplifying follow-ups.',
    portrait: '/assets/portraits_orig/glacius_frost_arbiter.jpg',
  },
  katakuri_mochi: {
    nameVi: 'Morvain · Thấu Thị Thương Vương',
    nameEn: 'Morvain · Foresight Lance Warlord',
    epithetVi: 'Chiến Thần Thấu Thị · Tinh Thương Xoáy Thép & Vòng Không Gian Cường Kích',
    epithetEn: 'Future-Sight Warlord · Spiral Star-Trident & Dimensional Ring Fists',
    archetypeVi: 'Đấu Sĩ Tầm Trung Toàn Năng · Nhìn Trước Đòn Đánh & Khóa Chặt Mục Tiêu',
    archetypeEn: 'Foresight Counter Lancer · High-Reach Trident & Ring Barrage',
    critNameVi: 'Thấu Thị Tương Lai Khóa Đích',
    critNameEn: 'Foresight Target Lock',
    critDescVi: 'Đòn chí mạng đọc trước chuyển động, gây khựng cứng và xuyên giáp mạnh.',
    critDescEn: 'Critical hits read enemy motion, inflicting heavy stagger and armor pierce.',
    portrait: '/assets/portraits_orig/morvain_crimson_lancer.jpg',
  },
  fujitora_gravity: {
    nameVi: 'Seijuro · Tinh Trọng Kiếm Thánh',
    nameEn: 'Seijuro · Star-Gravity Kensai',
    epithetVi: 'Kiếm Thánh Trọng Trường · Áp Lực Vạn Cân & Thiên Thạch Giáng Thế',
    epithetEn: 'Blindfolded Gravity Sword-Saint · Crushing Field & Cosmic Meteor',
    archetypeVi: 'Kiếm Sĩ Khống Chế Diện Rộng · Ép Trọng Lực & Gọi Vẫn Thạch Vũ Trụ',
    archetypeEn: 'Gravity Zone Swordmaster · Heavy Singularity & Meteor Summon',
    critNameVi: 'Trọng Trường Đè Nén',
    critNameEn: 'Singularity Gravity Crush',
    critDescVi: 'Đòn chí mạng tăng gấp đôi trọng lực đè chậm đối thủ và phá giáp.',
    critDescEn: 'Critical hits intensify gravity to slow enemies and crush armor.',
    portrait: '/assets/portraits_orig/seijuro_gravity_kensai.jpg',
  },
  kaido: {
    nameVi: 'Drakonis · Thương Long Bá Chúa',
    nameEn: 'Drakonis · Azure-Dragon Overlord',
    epithetVi: 'Đế Vương Long Tộc · Lôi Minh Tinh Chùy, Bán Long & Hỏa Long Thần',
    epithetEn: 'Supreme Dragon Emperor · Thunder Star-Mace, Hybrid & Solar Sky-Dragon',
    archetypeVi: 'Bá Chúa 4 Dạng Hóa Rồng · Chống Chịu Cực Đại & Hơi Thở Hủy Diệt',
    archetypeEn: '4-Form Dragon Raid Boss · Unstoppable Mace & Sky-Dragon Breath',
    critNameVi: 'Lôi Long Bá Khí Chấn',
    critNameEn: 'Dragon Sovereign Thunder',
    critDescVi: 'Đòn chí mạng giáng sét đen làm choáng nhẹ và xuyên thủng phòng ngự.',
    critDescEn: 'Critical hits strike with black dragon lightning, staggering foes.',
    portrait: '/assets/portraits_orig/drakonis_azure_drake.jpg',
  },
  bigmom_soul: {
    nameVi: 'Astralia · Linh Hồn Nữ Hoàng',
    nameEn: 'Astralia · Soul-Eclipse Matriarch',
    epithetVi: 'Nữ Đế Tinh Hồn · Đại Kiếm Hoàng Gia & Song Tinh Nhật Lôi Hộ Vệ',
    epithetEn: 'Imperial Soul Matriarch · Sovereign Greatsword & Twin Sun-Storm Orbs',
    archetypeVi: 'Nữ Vương Càn Quét Giao Tranh · Hút Hồn Lực & Gọi Bão Lửa Sấm Sét',
    archetypeEn: 'Colossal Soul Empress · Vitality Drain & Elemental Sun-Storm Wrath',
    critNameVi: 'Đoạt Hồn Tinh Thực',
    critNameEn: 'Soul-Eclipse Siphon',
    critDescVi: 'Đòn chí mạng rút linh lực mục tiêu để hồi máu và cường hóa nguyên tố.',
    critDescEn: 'Critical hits drain target soul energy to heal and empower elemental attacks.',
    portrait: '/assets/portraits_orig/astralia_eclipse_empress.jpg',
  },
  lucci_cp0: {
    nameVi: 'Caelum · Bạch Ảnh Sát Thần',
    nameEn: 'Caelum · White-Aegis Phantom',
    epithetVi: 'Đặc Vụ Bạch Ưng · Lục Tuyệt Sát Kỹ & Hóa Thân Hắc Viêm Báo Thần',
    epithetEn: 'White-Aegis Grand Assassin · Sixfold Martial Art & Void-Flame Panther',
    archetypeVi: 'Sát Thủ Tốc Độ Cực Hạn · 3 Dạng Hóa Báo Săn Mồi Xuyên Giáp',
    archetypeEn: 'Hyper-Speed Martial Assassin · 3-Form Awakened Shadow-Panther',
    critNameVi: 'Tuyệt Kỹ Xuyên Tâm Trảo',
    critNameEn: 'Sixfold Heart-Piercer Claw',
    critDescVi: 'Đòn chí mạng đâm xuyên giáp nội tại gây sát thương chuẩn và xuất huyết.',
    critDescEn: 'Critical hits pierce internal armor for bonus true damage and bleed.',
    portrait: '/assets/portraits_orig/caelum_white_aegis.jpg',
  },
  loki_elbaf: {
    nameVi: 'Valen · Cổ Thần Hắc Lôi',
    nameEn: 'Valen · Jotun Black-Thunder Prince',
    epithetVi: 'Hoàng Tử Cổ Tộc Phương Bắc · Thần Chùy Sấm Đen & Hắc Dực Ma Long',
    epithetEn: 'Runebound Jotun Prince · Black-Thunder Warhammer & Abyssal Wyvern',
    archetypeVi: 'Thần Chiến Binh Khổng Lồ 4 Dạng · Thần Chùy Phá Đất & Hóa Rồng Đen',
    archetypeEn: '4-Form Colossal Runelord · World-Shattering Hammer & Wyvern Dragon',
    critNameVi: 'Hắc Lôi Cổ Thần Phạt',
    critNameEn: 'Jotun Black-Thunder Wrath',
    critDescVi: 'Đòn chí mạng giáng sấm sét cổ thần nghiền nát lá chắn và hất văng.',
    critDescEn: 'Critical hits call ancient black lightning to shatter shields and launch foes.',
    portrait: '/assets/portraits_orig/valen_frost_prince.jpg',
  },
  sengoku_buddha: {
    nameVi: 'Auron · Hoàng Kim Thánh Tượng',
    nameEn: 'Auron · Golden Zenith Marshal',
    epithetVi: 'Đại Thống Soái Tinh Hải · Hào Quang Chân Kim & Thánh Tượng Chấn Thiên',
    epithetEn: 'Grand Astral Marshal · Radiant Gold Palm & Colossal Seraph Avatar',
    archetypeVi: 'Thống Soái Công Thủ Tối Thượng · Hóa Thánh Tượng Vàng Phóng Xung Kích',
    archetypeEn: 'Golden Colossus Marshal · Sacred Shockwave & High-Defense Avatar',
    critNameVi: 'Chưởng Ấn Hoàng Kim',
    critNameEn: 'Golden Zenith Shockwave',
    critDescVi: 'Đòn chí mạng phát sóng xung kích vàng đẩy lùi và giảm công kẻ địch.',
    critDescEn: 'Critical hits emit golden shockwaves that knock back and weaken foes.',
    portrait: '/assets/portraits_orig/auron_zenith_paladin.jpg',
  },
  shanks_crimson: {
    nameVi: 'Valerius · Xích Kiếm Hoàng Đế',
    nameEn: 'Valerius · Scarlet-Blade Sovereign',
    epithetVi: 'Hoàng Đế Xích Vũ · Bá Vương Tuyệt Đỉnh & Xích Long Thần Trảm',
    epithetEn: 'Crimson-Mane Emperor · Supreme Sovereign Aura & Divine Scarlet Slash',
    archetypeVi: 'Kiếm Đế Tốc Độ & Áp Chế Bá Khí · Nhất Kiếm Phá Tan Chiến Trường',
    archetypeEn: 'Supreme Sovereign Swordsman · Long-Range Crimson Wave & Stagger',
    critNameVi: 'Xích Đế Thần Uy',
    critNameEn: 'Scarlet Sovereign Domination',
    critDescVi: 'Đòn chí mạng bùng nổ bá khí đỏ thẫm làm khựng cứng và xuyên giáp.',
    critDescEn: 'Critical hits unleash crimson sovereign pressure to stagger and pierce armor.',
    portrait: '/assets/portraits_orig/valerius_scarlet_sovereign.jpg',
  },
  garp_fist: {
    nameVi: 'Titanus · Ngân Hà Thiết Quyền',
    nameEn: 'Titanus · Galaxy-Fist Paragon',
    epithetVi: 'Huyền Thoại Thiết Quyền · Tinh Vân Xung Kích & Cú Đấm Chấn Vũ Trụ',
    epithetEn: 'Legendary Iron-Fist Hero · Star-Shatter Knuckle & Galaxy Impact',
    archetypeVi: 'Quyền Vương Sức Mạnh Thuần Túy · Một Đấm Phá Nát Địa Hình',
    archetypeEn: 'Pure-Power Fist Paragon · Arena-Shattering Galaxy Shockwaves',
    critNameVi: 'Thiết Quyền Xuyên Tinh Hà',
    critNameEn: 'Galaxy Impact Knuckle',
    critDescVi: 'Đòn chí mạng tạo chấn động thiên hà đập tan giáp và hất tung mạnh.',
    critDescEn: 'Critical hits trigger a galactic shockwave that crushes guard and launches.',
    portrait: '/assets/portraits_orig/titanus_galaxy_paragon.jpg',
  },
  whitebeard_quake: {
    nameVi: 'Atlas · Chấn Thiên Bá Vương',
    nameEn: 'Atlas · Sky-Quake Sovereign',
    epithetVi: 'Người Đàn Ông Chấn Động Tinh Hải · Thiên Long Đại Đao & Nứt Vỡ Không Gian',
    epithetEn: 'World-Shaking Sea Titan · Celestial Halberd & Spatial Tectonic Quake',
    archetypeVi: 'Bá Vương Sức Mạnh Tuyệt Đối · Nứt Vỡ Không Khí Đánh Bay Đội Hình',
    archetypeEn: 'Tectonic Halberd Titan · Air-Cracking Quake Waves & TeamKnockback',
    critNameVi: 'Không Chấn Nứt Trời',
    critNameEn: 'Sky-Shattering Quake',
    critDescVi: 'Đòn chí mạng làm nứt không gian phát nổ chấn động lan toàn vùng xung quanh.',
    critDescEn: 'Critical hits crack the air itself, unleashing a wide tectonic shockwave.',
    portrait: '/assets/portraits_orig/atlas_quake_patriarch.jpg',
  },
  blackbeard_dark: {
    nameVi: 'Malphas · Hắc Nhật Bá Chúa',
    nameEn: 'Malphas · Void-Quake Tyrant',
    epithetVi: 'Bá Chúa Hắc Uyên · Lỗ Đen Hấp Thụ & Song Lực Hư Không Chấn Động',
    epithetEn: 'Abyssal Eclipse Tyrant · Black-Hole Pull & Dual Void-Quake Mastery',
    archetypeVi: 'Bá Chúa Khống Chế & Hủy Diệt · Hút Kẻ Địch Vào Tâm Chấn Nổ Tung',
    archetypeEn: 'Dual-Power Void Tyrant · Gravity Vortex Pull & Point-Blank Quake',
    critNameVi: 'Hắc Uyên Thôn Phệ',
    critNameEn: 'Void Singularity Pull',
    critDescVi: 'Đòn chí mạng hút sinh lực và kéo giật kẻ địch vào tâm chấn hắc ám.',
    critDescEn: 'Critical hits siphon energy and pull targets toward your void singularity.',
    portrait: '/assets/portraits_orig/malphas_void_sovereign.jpg',
  },
  rayleigh_dark: {
    nameVi: 'Silvanus · Minh Vương Kiếm Tổ',
    nameEn: 'Silvanus · Silver-Eclipse Grandmaster',
    epithetVi: 'Kiếm Tổ Bạc Trắng · Tam Tuyệt Bá Khí & Nội Kình Lưu Ánh Phá Giáp',
    epithetEn: 'Silver-Mane Sword Grandmaster · Triple Sovereign Aura & Internal Sever',
    archetypeVi: 'Đại Kiếm Sư Phản Xạ Thần Tốc · Đột Kích Xuyên Thấu Nội Giáp',
    archetypeEn: 'Master Reflex Swordsman · Internal Aura Blast & Blink Counter',
    critNameVi: 'Lưu Ánh Nội Phá',
    critNameEn: 'Silver-Eclipse Internal Burst',
    critDescVi: 'Đòn chí mạng truyền kiếm khí nổ từ bên trong bỏ qua 35% giáp trụ.',
    critDescEn: 'Critical hits detonate aura from within, bypassing 35% enemy defense.',
    portrait: '/assets/portraits_orig/silvanus_silver_grandmaster.jpg',
  },
  roger_king: {
    nameVi: 'Aurelion · Hải Vương Tối Thượng',
    nameEn: 'Aurelion · Supreme Sea Sovereign',
    epithetVi: 'Đế Vương Tinh Hải · Hoàng Kim Bá Đao & Tuyệt Kỹ Thần Uy Vạn Hải',
    epithetEn: 'Supreme King of the Astral Seas · Sovereign Cutlass & Divine Severance',
    archetypeVi: 'Đế Vương Toàn Năng Bậc SSS+ · Kiếm Khí Bá Vương Càn Quét Mọi Đối Thủ',
    archetypeEn: 'Apex SSS+ Sea Sovereign · Unstoppable Sovereign Slash & Aura Pressure',
    critNameVi: 'Thần Uy Đế Vương Hải',
    critNameEn: 'Supreme Sovereign Severance',
    critDescVi: 'Đòn chí mạng phóng kiếm khí hoàng kim xuyên giáp và áp chế tinh thần.',
    critDescEn: 'Critical hits unleash golden sovereign waves that pierce guard and stagger.',
    portrait: '/assets/portraits_orig/aurelion_supreme_sovereign.jpg',
  },
};

/**
 * Clean phrase-level translator converting any canon proper nouns in skin names,
 * skin descriptions, form names, kit pieces, or arc ribbons into our Original-IP
 * `Astral Sea Vanguard` universe so zero trademarked character/place/faction terms remain.
 */
const ORIG_TEXT_REPLACEMENTS_VI: ReadonlyArray<readonly [RegExp, string]> = [
  [/Monkey D\.\s*Luffy|Luffytaro|Luffy|Lucy/gi, 'Kaelen'],
  [/Roronoa\s*Zoro|Zoro/gi, 'Raizen'],
  [/Vinsmoke\s*Sanji|Sangoro|Mr\.\s*Prince|Sanji/gi, 'Veyron'],
  [/Nami/gi, 'Lyra'],
  [/God\s*Usopp|Thánh\s*Usopp|Sogeking|Usopp/gi, 'Zephyr'],
  [/Tony\s*Tony\s*Chopper|Chopperemon|Chopper/gi, 'Poko'],
  [/Nico\s*Robin|Miss\s*All\s*Sunday|O-Robi|Robin/gi, 'Selene'],
  [/Đại\s*Tướng\s*Franky|General\s*Franky|Franky/gi, 'Magnus'],
  [/Soul\s*King|Brook/gi, 'Noctis'],
  [/Jinbe/gi, 'Taidon'],
  [/Boa\s*Hancock|Hancock|Boa/gi, 'Seraphina'],
  [/Smoker/gi, 'Vane'],
  [/Trafalgar\s*D\.\s*Water\s*Law|Trafalgar\s*Law|\bLaw\b/gi, 'Kurogane'],
  [/Portgas\s*D\.\s*Ace|\bAce\b/gi, 'Ignis'],
  [/God\s*Enel|Chúa\s*Trời\s*Enel|Enel/gi, 'Raijin'],
  [/Magellan/gi, 'Malakor'],
  [/Marco/gi, 'Aurelius'],
  [/Donquixote\s*Doflamingo|Doflamingo|Joker/gi, 'Vesper'],
  [/Kizaru|Borsalino/gi, 'Solarius'],
  [/Akainu|Sakazuki/gi, 'Vulcan'],
  [/Aokiji|Kuzan/gi, 'Glacius'],
  [/Charlotte\s*Katakuri|Katakuri/gi, 'Morvain'],
  [/Fujitora|Issho/gi, 'Seijuro'],
  [/Kaido\s*Bách\s*Thú|Kaido/gi, 'Drakonis'],
  [/Charlotte\s*Linlin|Big\s*Mom|Linlin/gi, 'Astralia'],
  [/Rob\s*Lucci|Lucci/gi, 'Caelum'],
  [/Hattori/gi, 'Bạch Ưng'],
  [/Loki\s*Elbaf|Loki/gi, 'Valen'],
  [/Sengoku/gi, 'Auron'],
  [/Shanks\s*Tóc\s*Đỏ|Shanks/gi, 'Valerius'],
  [/Monkey\s*D\.\s*Garp|Garp/gi, 'Titanus'],
  [/Edward\s*Newgate|Whitebeard|Râu\s*Trắng/gi, 'Atlas'],
  [/Marshall\s*D\.\s*Teach|Blackbeard|Râu\s*Đen|Teach/gi, 'Malphas'],
  [/Silvers\s*Rayleigh|Rayleigh/gi, 'Silvanus'],
  [/Gol\s*D\.\s*Roger|Roger/gi, 'Aurelion'],
  // Places, Factions & Trademark Motifs
  [/Mũ\s*Rơm|Straw\s*Hat/gi, 'Phong Vương'],
  [/One\s*Piece/gi, 'Tinh Hải'],
  [/Đại\s*Hải\s*Trình|Grand\s*Line/gi, 'Đại Tinh Hải'],
  [/Tân\s*Thế\s*Giới|New\s*World/gi, 'Tân Tinh Giới'],
  [/Đông\s*Hải|East\s*Blue/gi, 'Lam Hải'],
  [/Bắc\s*Hải|North\s*Blue/gi, 'Bắc Tinh Hải'],
  [/Wano\s*Quốc|Wano/gi, 'Vân Kiếm Quốc'],
  [/Onigashima/gi, 'Đỉnh Long Sơn'],
  [/Egghead/gi, 'Thành Tân Aether'],
  [/Vegapunk|SSG/gi, 'Aether Tech'],
  [/Elbaf/gi, 'Cổ Thần Giới'],
  [/Dressrosa|Corrida/gi, 'Đấu Trường Nhật Quang'],
  [/Whole\s*Cake\s*Island|Whole\s*Cake|Totto\s*Land|Đảo\s*Bánh\s*Ngọt|Đảo\s*Bánh/gi, 'Thành Hoàng Gia Pha Lê'],
  [/Alabasta|Rainbase/gi, 'Vương Quốc Hoàng Sa'],
  [/Skypiea|Shandora|Upper\s*Yard|Fairy\s*Vearth/gi, 'Thiên Không Thần Đảo'],
  [/New\s*Marineford|Marineford/gi, 'Pháo Đài Tinh Hải'],
  [/Impel\s*Down/gi, 'Thâm Uyên Vĩnh Ngục'],
  [/Sabaody/gi, 'Quần Đảo Pha Lê'],
  [/Enies\s*Lobby/gi, 'Tháp Phán Quyết'],
  [/Water\s*7/gi, 'Thủy Đô Aether'],
  [/Thriller\s*Bark|Florian/gi, 'Đảo Sương Dạ Khúc'],
  [/Punk\s*Hazard/gi, 'Đảo Băng Hỏa'],
  [/Amazon\s*Lily|Cửu\s*Xà\s*Quốc|Kuja/gi, 'Đế Quốc Tinh Xà'],
  [/Đảo\s*Người\s*Cá|Fish-?Man\s*Island/gi, 'Thủy Cung Hải Lưu'],
  [/Hachinosu/gi, 'Đảo Hắc Uyên'],
  [/God\s*Valley|Thung\s*Lũng\s*Thần/gi, 'Thung Lũng Cổ Thần'],
  [/Mary\s*Geoise|Thiên\s*Long\s*Nhân/gi, 'Thánh Điện Thượng Giới'],
  [/Laugh\s*Tale/gi, 'Chân Trời Tối Thượng'],
  [/Oro\s*Jackson|Moby\s*Dick|Thousand\s*Sunny|Rumbar/gi, 'Tinh Hạm Hoàng Gia'],
  [/Strong\s*World|Stampede|Film\s*Red/gi, 'Đại Lễ Tinh Hải'],
  [/Germa\s*66|Germa|Raid\s*Suit/gi, 'Hắc Ảnh Giáp'],
  [/Baroque\s*Works|Franky\s*House|Băng\s*Hải\s*Tặc\s*Rocks|Rocks/gi, 'Quân Đoàn Cổ Đại'],
  [/CP0|CP9/gi, 'Bạch Ảnh Vệ'],
  [/Tứ\s*Hoàng|Yonko/gi, 'Tứ Đế Tinh Hải'],
  [/Thất\s*Vũ\s*Hải|Warlord/gi, 'Thất Vương Hải'],
  [/Vua\s*Hải\s*Tặc|Pirate\s*King/gi, 'Đế Vương Tinh Hải'],
  [/Hải\s*Quân|Marines|Marine/gi, 'Tinh Hải Vệ'],
  [/Hải\s*Tặc|Pirates|Pirate/gi, 'Chiến Đoàn Hải Lưu'],
  [/Haki\s*Bá\s*Vương|Conqueror\s*Haki/gi, 'Bá Khí Đế Vương'],
  [/Haki/gi, 'Bá Khí'],
  [/Sun\s*God\s*Nika|Thần\s*Mặt\s*Trời\s*Nika|Nika/gi, 'Thái Dương Thần'],
  [/Níðhöggr|Nidhoggr/gi, 'Hắc Dực Ma Long'],
  [/Ragnir/gi, 'Lôi Thần Chùy'],
  [/Rumble\s*Ball/gi, 'Linh Đan Biến Hóa'],
  [/Tuần\s*Lộc|Reindeer/gi, 'Linh Thú'],
  [/Người\s*Cá|Fish-?Man/gi, 'Hải Long Tộc'],
  [/Poneglyph|Ohara/gi, 'Cổ Ngữ Tinh Thạch'],
  [/Gear\s*5/gi, 'Thái Dương Thức Tỉnh'],
  [/Gear\s*4\s*[·:–-]?\s*Boundman|Boundman|Bounce\s*Man/gi, 'Bạo Phong Thần Giáp'],
  [/Gear\s*4\s*[·:–-]?\s*Snakeman|Snakeman|Snake\s*Man/gi, 'Xích Ảnh Lôi Xà'],
  [/Gear\s*4/gi, 'Thần Giáp Cấp 4'],
  [/Gear\s*3/gi, 'Cự Quyền Cấp 3'],
  [/Gear\s*2/gi, 'Xung Nhịp Cấp 2'],
  [/Jet\s*&\s*Red\s*Hawk|Red\s*Hawk/gi, ' Xích Ưng Hỏa Quyền'],
  [/Elephant\s*Gun\s*&\s*Grizzly\s*Magnum|Elephant\s*Gun|Grizzly\s*Magnum/gi, 'Thái Cổ Phá Sơn Quyền'],
  [/Bone\s*Balloon/gi, 'Thiết Cốt Cự Quyền'],
  [/Santoryu/gi, 'Tam Tuyệt Kiếm'],
  [/Kyutoryu\s*Asura|Quỷ\s*Thần\s*Asura|Asura/gi, 'Cửu Ảnh Minh Vương'],
  [/King\s*of\s*Hell/gi, 'Minh Giới Kiếm Hoàng'],
  [/Shishi\s*Sonson/gi, 'Sư Tử Tuyệt Trảm'],
  [/Black\s*Leg/gi, 'Hỏa Vũ Cước'],
  [/Diable\s*Jambe/gi, 'Hồng Liên Viêm Cước'],
  [/Ifrit\s*Jambe/gi, 'Lam Viêm Thần Cước'],
  [/Flambage\s*Shot/gi, 'Bộc Viêm Xoáy Cước'],
  [/Baratie/gi, 'Thánh Điện Hải Lưu'],
  [/Làng\s*Syrup|Syrup\s*Village/gi, 'Thảo Nguyên Tinh Phong'],
  [/Đảo\s*Xạ\s*Thủ|Sniper\s*Island/gi, 'Đỉnh Ưng Tinh'],
  [/Pop\s*Green/gi, 'Thảo Mộc Linh Tiễn'],
  [/Clima-?Tact/gi, 'Thiên Khí Lôi Trượng'],
  [/Cat\s*Burglar\s*&\s*Zeus|Zeus\s*Breeze\s*Tempo|Zeus/gi, 'Lôi Linh Cuồng Phong'],
  [/Demonio\s*Fleur/gi, 'Ám Dực Huyền Hoa'],
  [/Cien\s*Fleur/gi, 'Bách Hoa Tinh Khóa'],
  [/Monster\s*Point/gi, 'Thần Thú Cự Hóa'],
  [/Brain\s*Point/gi, 'Linh Nhãn Dược Sư'],
  [/Arm\s*Point\s*Kokutei|Arm\s*Point/gi, 'Thiết Đề Cường Kích'],
  [/Kung-?Fu\s*&\s*Heavy\s*Point/gi, 'Võ Thuật Trọng Thú'],
  [/Horn\s*&\s*Guard\s*Point/gi, 'Tinh Giác Hộ Vệ'],
  [/BF-38\s*Shogun|General\s*Shogun/gi, 'Chiến Giáp Tướng Quân'],
  [/BF-37|BF-36/gi, 'Cơ Giáp Aether'],
  [/Radical\s*Beam/gi, 'Quang Pháo Aether'],
  [/Coup\s*de\s*Vent/gi, 'Pháo Xung Áp'],
  [/Yahazu\s*Giri\s*Hanauta|Hanauta/gi, 'Tam Bộ Dạ Khúc Trảm'],
  [/Underworld\s*Chill/gi, 'Hàn Khí Minh Giới'],
  [/Surgeon\s*of\s*Death/gi, 'Không Gian Kiếm Y'],
  [/K-?ROOM\s*Puncture\s*Wille|Puncture\s*Wille|K-?ROOM/gi, 'Đoạn Không Tuyệt Trảm'],
  [/Hiken/gi, 'Viêm Đế Quyền'],
  [/Hotarubi\s*Hidaruma/gi, 'Lưu Tinh Hỏa Vũ'],
  [/Dai\s*Enkai\s*Entei|Entei/gi, 'Đại Nhật Viêm Cầu'],
  [/Amaru/gi, 'Hóa Thân Lôi Thần'],
  [/Kiten|Raigo/gi, 'Lôi Vân Thiên Phạt'],
  [/Venom\s*Demon\s*Kinjite|Kinjite/gi, 'Đại Quỷ Độc Thâm Uyên'],
  [/Mogura/gi, 'Tinh Thương Xoáy Thép'],
  [/Muso\s*Donuts|Zangiri\s*Mochi/gi, 'Vòng Không Gian Bá Vương'],
  [/Tengai\s*Shinsei/gi, 'Thiên Thạch Giáng Thế'],
  [/Yasakani\s*Sacred\s*Jewel/gi, 'Mưa Quang Tử Thánh Phán'],
  [/Dai\s*Funka/gi, 'Đại Hỏa Sơn Phun Trào'],
  [/Daibutsu/gi, 'Hoàng Kim Thánh Tượng'],
  [/Prometheus\s*&\s*Zeus|Prometheus/gi, 'Song Tinh Nhật Lôi'],
  [/Kamusari/gi, 'Xích Đế Thần Trảm'],
  [/Galaxy\s*Impact/gi, 'Ngân Hà Chấn Kích'],
  [/Perfume\s*Femur/gi, 'Tinh Thạch Hương Cước'],
  [/Leopard\s*Hybrid/gi, 'Bán Thú Hắc Báo'],
  [/Awakened\s*Leopard/gi, 'Hắc Viêm Báo Thần'],
  [/Kaen\s*Daiko\s*[—–-]?\s*Hỏa\s*Long\s*Đại\s*Cự|Kaen\s*Daiko/gi, 'Thái Dương Hỏa Long Thần'],
  [/Thanh\s*Long\s*Khổng\s*Lồ/gi, 'Thương Thiên Thần Long'],
  [/Dạng\s*Lai\s*Nhân\s*Thú\s*Bá\s*Vương/gi, 'Bán Long Chiến Thần'],
  [/Model:\s*(Seiryu|Thanh\s*Long|Nika|Daibutsu|Báo\s*Đốm|Leopard|Phoenix|Phượng\s*Hoàng)/gi, 'Thần Hồn Thức Tỉnh'],
  [/Trái\s*Ác\s*Quỷ/gi, 'Lõi Tinh Hồn'],
  [/(Uo\s*Uo|Hito\s*Hito|Goro\s*Goro|Doku\s*Doku|Yomi\s*Yomi|Tori\s*Tori|Ryu\s*Ryu|Hebi\s*Hebi|Inu\s*Inu|Zou\s*Zou|Bara\s*Bara|Suna\s*Suna| Nikyu\s*Nikyu|Kage\s*Kage|Supa\s*Supa|Gomu\s*Gomu|Mera\s*Mera|Ope\s*Ope|Moku\s*Moku|Ito\s*Ito|Pika\s*Pika|Magu\s*Magu|Hie\s*Hie|Mochi\s*Mochi|Zushi\s*Zushi|Soru\s*Soru|Neko\s*Neko|Gura\s*Gura|Yami\s*Yami|Mero\s*Mero|Hana\s*Hana)(\s*no\s*Mi)?|Zushi/gi, 'Tinh Hồn'],
];

const ORIG_TEXT_REPLACEMENTS_EN: ReadonlyArray<readonly [RegExp, string]> = [
  [/Monkey D\.\s*Luffy|Luffytaro|Luffy|Lucy/gi, 'Kaelen'],
  [/Roronoa\s*Zoro|Zoro/gi, 'Raizen'],
  [/Vinsmoke\s*Sanji|Sangoro|Mr\.\s*Prince|Sanji/gi, 'Veyron'],
  [/Nami/gi, 'Lyra'],
  [/God\s*Usopp|Sogeking|Usopp/gi, 'Zephyr'],
  [/Tony\s*Tony\s*Chopper|Chopperemon|Chopper/gi, 'Poko'],
  [/Nico\s*Robin|Miss\s*All\s*Sunday|O-Robi|Robin/gi, 'Selene'],
  [/General\s*Franky|Franky/gi, 'Magnus'],
  [/Soul\s*King|Brook/gi, 'Noctis'],
  [/Jinbe/gi, 'Taidon'],
  [/Boa\s*Hancock|Hancock|Boa/gi, 'Seraphina'],
  [/Smoker/gi, 'Vane'],
  [/Trafalgar\s*D\.\s*Water\s*Law|Trafalgar\s*Law|\bLaw\b/gi, 'Kurogane'],
  [/Portgas\s*D\.\s*Ace|\bAce\b/gi, 'Ignis'],
  [/God\s*Enel|Enel/gi, 'Raijin'],
  [/Magellan/gi, 'Malakor'],
  [/Marco/gi, 'Aurelius'],
  [/Donquixote\s*Doflamingo|Doflamingo|Joker/gi, 'Vesper'],
  [/Kizaru|Borsalino/gi, 'Solarius'],
  [/Akainu|Sakazuki/gi, 'Vulcan'],
  [/Aokiji|Kuzan/gi, 'Glacius'],
  [/Charlotte\s*Katakuri|Katakuri/gi, 'Morvain'],
  [/Fujitora|Issho/gi, 'Seijuro'],
  [/Beast\s*Kaido|Kaido/gi, 'Drakonis'],
  [/Charlotte\s*Linlin|Big\s*Mom|Linlin/gi, 'Astralia'],
  [/Rob\s*Lucci|Lucci/gi, 'Caelum'],
  [/Hattori/gi, 'White Falcon'],
  [/Loki\s*Elbaf|Loki/gi, 'Valen'],
  [/Sengoku/gi, 'Auron'],
  [/Red-Haired\s*Shanks|Red\s*Hair\s*Shanks|Shanks/gi, 'Valerius'],
  [/Monkey\s*D\.\s*Garp|Garp/gi, 'Titanus'],
  [/Edward\s*Newgate|Whitebeard/gi, 'Atlas'],
  [/Marshall\s*D\.\s*Teach|Blackbeard|Teach/gi, 'Malphas'],
  [/Silvers\s*Rayleigh|Rayleigh/gi, 'Silvanus'],
  [/Gol\s*D\.\s*Roger|Roger/gi, 'Aurelion'],
  [/Straw\s*Hat\s*Pirates|Straw\s*Hats|Straw\s*Hat/gi, 'Tempest Vanguard'],
  [/One\s*Piece/gi, 'Astral Crown'],
  [/Grand\s*Line/gi, 'Astral Sea'],
  [/New\s*World/gi, 'Outer Astral Sea'],
  [/East\s*Blue/gi, 'Azure Sea'],
  [/North\s*Blue/gi, 'Northern Star Sea'],
  [/Wano\s*Country|Wano/gi, 'Cloudblade Realm'],
  [/Onigashima/gi, 'Dragonspire Peak'],
  [/Egghead/gi, 'Neo-Aether Spire'],
  [/Vegapunk|SSG/gi, 'Aether Tech'],
  [/Elbaf/gi, 'Jotunheim'],
  [/Dressrosa|Corrida/gi, 'Solaria Arena'],
  [/Whole\s*Cake\s*Island|Whole\s*Cake|Totto\s*Land/gi, 'Crystal Citadel'],
  [/Alabasta|Rainbase/gi, 'Aurelia Sands'],
  [/Skypiea|Shandora|Upper\s*Yard|Fairy\s*Vearth/gi, 'Celestia Sky-Isle'],
  [/New\s*Marineford|Marineford/gi, 'Starfall Bastion'],
  [/Impel\s*Down/gi, 'Abyssal Spire'],
  [/Sabaody/gi, 'Prism Archipelago'],
  [/Enies\s*Lobby/gi, 'Judgment Spire'],
  [/Water\s*7/gi, 'Aqua Metropolis'],
  [/Thriller\s*Bark|Florian/gi, 'Nocturne Isle'],
  [/Punk\s*Hazard/gi, 'Frostfire Isle'],
  [/Amazon\s*Lily|Kuja/gi, 'Serpent-Star Empire'],
  [/Fish-?Man\s*Island/gi, 'Abyssal Coral Sanctum'],
  [/Hachinosu/gi, 'Dreadhaven Isle'],
  [/God\s*Valley/gi, 'Titan Rift'],
  [/Mary\s*Geoise|Celestial\s*Dragon/gi, 'High Zenith Sanctum'],
  [/Laugh\s*Tale/gi, 'Horizon Crown'],
  [/Oro\s*Jackson|Moby\s*Dick|Thousand\s*Sunny|Rumbar/gi, 'Astral Flagship'],
  [/Strong\s*World|Stampede|Film\s*Red/gi, 'Astral Gala'],
  [/Germa\s*66|Germa|Raid\s*Suit/gi, 'Phantom Exo-Armor'],
  [/Baroque\s*Works|Franky\s*House|Rocks\s*Pirates|Rocks/gi, 'Ancient Vanguard'],
  [/CP0|CP9/gi, 'White Aegis'],
  [/Yonko|Four\s*Emperors|Emperor\s*of\s*the\s*Sea/gi, 'Astral Sovereign'],
  [/Warlord\s*of\s*the\s*Sea|Seven\s*Warlords|Warlord/gi, 'High Sea Warden'],
  [/Pirate\s*King/gi, 'Supreme Sea Sovereign'],
  [/Marines|Marine|Navy/gi, 'Astral Guard'],
  [/Pirates|Pirate/gi, 'Sea Vanguard'],
  [/Conqueror'?s?\s*Haki/gi, 'Sovereign Aura'],
  [/Haki/gi, 'Astral Aura'],
  [/Sun\s*God\s*Nika|Nika/gi, 'Solar Zenith'],
  [/Níðhöggr|Nidhoggr/gi, 'Abyssal Wyvern'],
  [/Ragnir/gi, 'Thunder Warhammer'],
  [/Rumble\s*Ball/gi, 'Spirit Elixir'],
  [/Reindeer/gi, 'Spirit-Fawn'],
  [/Fish-?Man/gi, 'Tideborn'],
  [/Poneglyph|Ohara/gi, 'Star-Rune Relic'],
  [/Gear\s*5/gi, 'Solar Zenith'],
  [/Gear\s*4\s*[·:–-]?\s*Boundman|Boundman|Bounce\s*Man/gi, 'Storm-Titan Exo-Armor'],
  [/Gear\s*4\s*[·:–-]?\s*Snakeman|Snakeman|Snake\s*Man/gi, 'Crimson-Viper Cyber-Blitz'],
  [/Gear\s*4/gi, 'Overdrive Tier 4'],
  [/Gear\s*3/gi, 'Titan Fist Tier 3'],
  [/Gear\s*2/gi, 'Pulse Tier 2'],
  [/Jet\s*&\s*Red\s*Hawk|Red\s*Hawk/gi, 'Crimson Falcon Fist'],
  [/Elephant\s*Gun\s*&\s*Grizzly\s*Magnum|Elephant\s*Gun|Grizzly\s*Magnum/gi, 'Colossal World-Breaker'],
  [/Bone\s*Balloon/gi, 'Iron-Titan Knuckle'],
  [/Santoryu/gi, 'Tri-Blade Style'],
  [/Kyutoryu\s*Asura|Asura/gi, 'Nine-Blade Phantom'],
  [/King\s*of\s*Hell/gi, 'Abyssal Blade Sovereign'],
  [/Shishi\s*Sonson/gi, 'Lion Flash Sever'],
  [/Black\s*Leg/gi, 'Sky-Flame Heel'],
  [/Diable\s*Jambe/gi, 'Crimson Blaze Heel'],
  [/Ifrit\s*Jambe/gi, 'Azure Plasma Heel'],
  [/Flambage\s*Shot/gi, 'Blazing Vortex Kick'],
  [/Baratie/gi, 'Azure Sanctum'],
  [/Syrup\s*Village/gi, 'Starwind Meadow'],
  [/Sniper\s*Island/gi, 'Hawk-Star Peak'],
  [/Pop\s*Green/gi, 'Sylvan Spirit Bolt'],
  [/Clima-?Tact/gi, 'Arcana Storm Staff'],
  [/Cat\s*Burglar\s*&\s*Zeus|Zeus\s*Breeze\s*Tempo|Zeus/gi, 'Living Storm Spirit'],
  [/Demonio\s*Fleur/gi, 'Abyssal Wing Lotus'],
  [/Cien\s*Fleur/gi, 'Hundred-Petal Bind'],
  [/Monster\s*Point/gi, 'Primal Behemoth'],
  [/Brain\s*Point/gi, 'Spirit-Scope Form'],
  [/Arm\s*Point\s*Kokutei|Arm\s*Point/gi, 'Heavy Hoof Strike'],
  [/BF-38\s*Shogun|General\s*Shogun/gi, 'Centurion War-Mecha'],
  [/BF-37|BF-36/gi, 'Aether Cyborg'],
  [/Radical\s*Beam/gi, 'Aether Photon Cannon'],
  [/Coup\s*de\s*Vent/gi, 'Aether Pressure Blast'],
  [/Yahazu\s*Giri\s*Hanauta|Hanauta/gi, 'Three-Pace Nocturne Cut'],
  [/Surgeon\s*of\s*Death/gi, 'Spatial Blade Savant'],
  [/K-?ROOM\s*Puncture\s*Wille|Puncture\s*Wille|K-?ROOM/gi, 'Spatial Domain Sever'],
  [/Hiken/gi, 'Solar Fire Fist'],
  [/Dai\s*Enkai\s*Entei|Entei/gi, 'Supernova Sun Sphere'],
  [/Amaru/gi, 'Celestial Storm Avatar'],
  [/Venom\s*Demon\s*Kinjite|Kinjite/gi, 'Abyssal Plague Archdemon'],
  [/Mogura/gi, 'Spiral Star-Trident'],
  [/Muso\s*Donuts|Zangiri\s*Mochi/gi, 'Dimensional Ring Barrage'],
  [/Tengai\s*Shinsei/gi, 'Cosmic Meteor Fall'],
  [/Yasakani\s*Sacred\s*Jewel/gi, 'Prismatic Photon Rain'],
  [/Dai\s*Funka/gi, 'Volcanic Meteor Eruption'],
  [/Daibutsu/gi, 'Golden Seraph Colossus'],
  [/Prometheus\s*&\s*Zeus|Prometheus/gi, 'Twin Sun-Storm Orbs'],
  [/Kamusari/gi, 'Scarlet Sovereign Slash'],
  [/Leopard\s*Hybrid/gi, 'Void-Panther Hybrid'],
  [/Awakened\s*Leopard/gi, 'Awakened Void-Panther'],
  [/Kaen\s*Daiko\s*[—–-]?\s*Flame\s*Dragon\s*Torch|Kaen\s*Daiko/gi, 'Solar Sky-Dragon Avatar'],
  [/Model:\s*(Seiryu|Nika|Daibutsu|Leopard|Phoenix)/gi, 'Astral Avatar'],
  [/Devil\s*Fruits?|Devil\s*Fruit/gi, 'Astral Core'],
  [/(Uo\s*Uo|Hito\s*Hito|Goro\s*Goro|Doku\s*Doku|Yomi\s*Yomi|Tori\s*Tori|Ryu\s*Ryu|Hebi\s*Hebi|Inu\s*Inu|Zou\s*Zou|Gomu\s*Gomu|Mera\s*Mera|Ope\s*Ope|Moku\s*Moku|Ito\s*Ito|Pika\s*Pika|Magu\s*Magu|Hie\s*Hie|Mochi\s*Mochi|Zushi\s*Zushi|Soru\s*Soru|Neko\s*Neko|Gura\s*Gura|Yami\s*Yami|Mero\s*Mero|Hana\s*Hana)(\s*no\s*Mi)?/gi, 'Astral Core'],
];

export function sanitizeOriginalIpText(raw: string, lang: 'vi' | 'en' = 'vi'): string {
  if (!raw) return raw;
  let out = raw;
  const table = lang === 'en' ? ORIG_TEXT_REPLACEMENTS_EN : ORIG_TEXT_REPLACEMENTS_VI;
  for (const [pattern, rep] of table) {
    out = out.replace(pattern, rep);
  }
  return out;
}

/**
 * Remaps any `/models/heroes/*.glb` or `/models/luffy-gear5/*.glb` path to its 100% pure Original-IP codename `/models/heroes_orig/<codename>.glb`.
 */
export function toOriginalHeroGlbPath(rawPath: string | null | undefined): string | null {
  if (!rawPath) return null;
  const [clean, query] = rawPath.split('?');
  if (
    clean.startsWith('/models/heroes/') ||
    clean.startsWith('/models/luffy-gear5/') ||
    clean.startsWith('/models/heroes_orig/')
  ) {
    const base = clean.split('/').pop()!;
    const stem = base.endsWith('.glb') ? base.slice(0, -4) : base;
    const pureStem = HERO_STEM_TO_ORIG_CODENAME[stem] ?? stem;
    const mapped = `/models/heroes_orig/${pureStem}.glb`;
    return query ? `${mapped}?${query}` : mapped;
  }
  return rawPath;
}

/**
 * Remaps any `/models/outfits/*.glb` path to its 100% pure Original-IP codename `/models/outfits_orig/<codename>.glb`.
 */
export function toOriginalOutfitGlbPath(rawPath: string | null | undefined): string | null {
  if (!rawPath) return null;
  const [clean, query] = rawPath.split('?');
  if (clean.startsWith('/models/outfits/') || clean.startsWith('/models/outfits_orig/')) {
    const base = clean.split('/').pop()!;
    const stem = base.endsWith('.glb') ? base.slice(0, -4) : base;
    const pureStem = OUTFIT_STEM_TO_ORIG_CODENAME[stem] ?? stem;
    const mapped = `/models/outfits_orig/${pureStem}.glb`;
    return query ? `${mapped}?${query}` : mapped;
  }
  return rawPath;
}

/**
 * Maps `/models/outfits_orig/<codename>.glb` back to `/models/outfits/<legacy>.glb` for internal catalog verification.
 */
export function fromOriginalOutfitGlbPath(rawPath: string): string {
  const clean = rawPath.split('?')[0];
  if (!clean.startsWith('/models/outfits_orig/')) return clean;
  const base = clean.split('/').pop() ?? '';
  const stem = base.endsWith('.glb') ? base.slice(0, -4) : base;
  const legacyStem = ORIG_CODENAME_TO_OUTFIT_STEM[stem] ?? stem;
  return `/models/outfits/${legacyStem}.glb`;
}

/**
 * Maps every `formKey` to its dedicated rendered 2D form portrait in `/assets/portraits_orig/`.
 */
const ORIG_FORM_PORTRAIT_STEM: Readonly<Record<string, string>> = {
  luffy_base: 'kaelen_rookie_vanguard',
  luffy_pre_ts_base: 'kaelen_rookie_vanguard',
  luffy_pre_ts_gear2: 'forms/kaelen_rookie_pulse',
  luffy_pre_ts_gear3: 'forms/kaelen_rookie_titan',
  luffy_post_ts_base: 'kaelen_gale_vanguard',
  luffy_post_ts_redhawk: 'forms/kaelen_crimson_pulse',
  luffy_gear2: 'forms/kaelen_crimson_pulse',
  luffy_gear3: 'forms/kaelen_colossal_fist',
  luffy_gear4: 'forms/kaelen_storm_juggernaut',
  luffy_gear4_boundman: 'forms/kaelen_storm_juggernaut',
  luffy_gear4_snakeman: 'forms/kaelen_viper_overdrive',
  luffy_gear5: 'forms/kaelen_solar_zenith',
  zoro_base: 'raizen_jade_samurai',
  zoro_asura: 'forms/raizen_nine_blade_phantom',
  zoro_koh: 'forms/raizen_abyssal_sovereign',
  zoro_pre_ts_base: 'raizen_young_ronin',
  zoro_pre_ts_bandana: 'forms/raizen_iai_ronin',
  zoro_pre_ts_asura: 'forms/raizen_phantom_ronin',
  sanji_base: 'veyron_sky_chevalier',
  sanji_diable: 'veyron_sky_chevalier',
  sanji_ifrit: 'veyron_sky_chevalier',
  sanji_pre_ts_base: 'veyron_azure_cavalier',
  sanji_pre_ts_diable: 'forms/veyron_blaze_cavalier',
  chopper_kungfu_heavy: 'poko_spirit_fawn',
  chopper_horn_guard: 'poko_spirit_fawn',
  chopper_monster_point: 'poko_primal_fenrir',
  chopper_pre_ts_base: 'poko_celestial_healer',
  chopper_pre_ts_arm: 'poko_celestial_healer',
  chopper_pre_ts_monster: 'poko_primal_fenrir',
  chopper_pre_ts_awakened: 'poko_primal_fenrir',
  nami_storm_base: 'lyra_storm_valkyrie',
  nami_storm_awakened: 'lyra_storm_valkyrie',
  nami_pre_ts_base: 'lyra_sky_navigator',
  nami_pre_ts_thunderbolt: 'lyra_sky_navigator',
  usopp_snipe_base: 'zephyr_sylvan_deadeye',
  usopp_snipe_awakened: 'zephyr_sylvan_deadeye',
  usopp_pre_ts_base: 'zephyr_hawk_marksman',
  usopp_sogeking: 'zephyr_hawk_marksman',
  usopp_sogeking_base: 'zephyr_hawk_marksman',
  usopp_sogeking_mask: 'zephyr_hawk_marksman',
  usopp_sogeking_awakened: 'zephyr_hawk_marksman',
  robin_bloom_base: 'selene_astral_archivist',
  robin_bloom_awakened: 'selene_astral_archivist',
  robin_pre_ts_base: 'selene_night_lotus',
  robin_pre_ts_cien_fleur: 'selene_night_lotus',
  franky_cyborg_base: 'magnus_neon_cyborg',
  franky_cyborg_awakened: 'magnus_neon_cyborg',
  franky_general_shogun: 'forms/magnus_centurion_mecha',
  franky_pre_ts_base: 'magnus_aether_engineer',
  franky_pre_ts_centaur: 'magnus_aether_engineer',
  brook_soul: 'noctis_frost_reaper',
  brook_soul_base: 'noctis_frost_reaper',
  brook_soul_awakened: 'noctis_frost_reaper',
  brook_pre_ts_base: 'noctis_phantom_duelist',
  brook_pre_ts_hanauta: 'noctis_phantom_duelist',
  smoker_white_base: 'vane_mist_enforcer',
  smoker_white_logia: 'forms/vane_spectral_avatar',
  smoker_white_awakened: 'forms/vane_spectral_avatar',
  rayleigh_dark_base: 'silvanus_silver_grandmaster',
  rayleigh_dark_conqueror: 'forms/silvanus_sovereign_sage',
  rayleigh_dark_awakened: 'forms/silvanus_sovereign_sage',
  enel_god_base: 'raijin_thunder_deity',
  enel_god_raigo: 'raijin_thunder_deity',
  enel_god_amaru: 'forms/raijin_storm_avatar',
  magellan_venom_base: 'malakor_venom_warden',
  magellan_venom_demon: 'forms/malakor_plague_archdemon',
  sengoku_buddha_base: 'auron_zenith_paladin',
  sengoku_buddha_daibutsu: 'forms/auron_golden_seraph',
  kaido_base: 'drakonis_azure_drake',
  kaido_hybrid: 'forms/drakonis_drake_hybrid',
  kaido_dragon: 'forms/drakonis_sky_dragon',
  kaido_flamedragon: 'forms/drakonis_solar_dragon',
  bigmom_soul_base: 'astralia_eclipse_empress',
  bigmom_soul_awakened: 'forms/astralia_eclipse_awakened',
  loki_elbaf_base: 'valen_frost_prince',
  loki_base: 'valen_frost_prince',
  loki_ragnir_unchained: 'forms/valen_thunder_hammer',
  loki_ragnir: 'forms/valen_thunder_hammer',
  loki_nidhoggr_hybrid: 'forms/valen_wyvern_hybrid',
  loki_hybrid: 'forms/valen_wyvern_hybrid',
  loki_nidhoggr_dragon: 'forms/valen_abyssal_wyvern',
  loki_dragon: 'forms/valen_abyssal_wyvern',
  lucci_base: 'caelum_white_aegis',
  lucci_cp0_base: 'caelum_white_aegis',
  lucci_hybrid: 'forms/caelum_panther_hybrid',
  lucci_awakened: 'forms/caelum_void_panther',
  blackbeard_dark_base: 'malphas_void_sovereign',
  blackbeard_dual_emperor: 'malphas_void_sovereign',
};

export function resolveOriginalCharacterPortrait(
  fighterId: FighterId,
  isGear5 = false,
  formId?: string
): string {
  if (formId && ORIG_FORM_PORTRAIT_STEM[formId]) {
    return `/assets/portraits_orig/${ORIG_FORM_PORTRAIT_STEM[formId]}.jpg?v=orig9`;
  }
  if ((fighterId === 'luffy' || fighterId === 'luffy_post_ts') && isGear5) {
    return '/assets/portraits_orig/forms/kaelen_solar_zenith.jpg?v=orig9';
  }
  const meta = ORIG_HERO_META[fighterId];
  return meta ? `${meta.portrait}?v=orig9` : '/assets/portraits_orig/kaelen_gale_vanguard.jpg?v=orig9';
}

export function resolveOriginalOutfitPortrait(outfitModelPath?: string | null): string | null {
  if (!outfitModelPath) return null;
  const clean = outfitModelPath.split('?')[0];
  const base = clean.split('/').pop();
  if (!base || !base.endsWith('.glb')) return null;
  const stem = base.slice(0, -4);
  const pureStem = OUTFIT_STEM_TO_ORIG_CODENAME[stem] ?? stem;
  return `/assets/portraits_orig/outfits/${pureStem}.jpg?v=orig9`;
}

export function getOriginalCharacterProfile(fighterId: FighterId): CharacterProfile {
  const meta = ORIG_HERO_META[fighterId] ?? ORIG_HERO_META.luffy;
  const ep = FIGHTER_ELEMENT_PROFILE[fighterId] ?? FIGHTER_ELEMENT_PROFILE.luffy;
  const elMeta = HERO_ELEMENT_META[ep.element];
  return {
    codename: ep.codename,
    fighterId,
    displayNameVi: meta.nameVi,
    displayNameEn: meta.nameEn,
    epithetVi: meta.epithetVi,
    epithetEn: meta.epithetEn,
    roleVi: ep.roleVi,
    roleEn: ep.roleEn,
    rarity: ep.rarity,
    element: ep.element,
    elementLabelVi: elMeta.labelVi,
    elementLabelEn: elMeta.labelEn,
    elementColor: elMeta.color,
    secondaryColor: elMeta.secondary,
    modelPath: `/models/heroes_orig/${ep.codename}.glb`,
    splashPortraitPath: `${meta.portrait}?v=orig9`,
  };
}

const NON_PROSE_OBJECT_KEYS = new Set<string>([
  'id',
  'inGameFighterId',
  'fighterId',
  'heroId',
  'presetKey',
  'linkedPresetKey',
  'slotType',
  'hpLayerTheme',
  'frameTheme',
  'category',
  'rarity',
  'kenBurnsClass',
  'objectPosition',
  'accentHex',
  'secondaryHex',
  'portrait',
  'awakenedPortrait',
  'portraitSrc',
  'fallbackSrc',
  'cameoSrc',
  'src',
  'image',
]);

export function sanitizeOriginalDisplayObject<T>(value: T, lang: 'vi' | 'en' = 'vi'): T {
  if (typeof value === 'string') {
    if (
      value.startsWith('/') ||
      value.startsWith('#') ||
      value.startsWith('http') ||
      /^[a-z0-9_:-]+$/.test(value)
    ) {
      return value;
    }
    return sanitizeOriginalIpText(value, lang) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeOriginalDisplayObject(item, lang)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (NON_PROSE_OBJECT_KEYS.has(k)) {
        out[k] = v;
      } else {
        const keyLang: 'vi' | 'en' = k.endsWith('En') ? 'en' : k.endsWith('Vi') ? 'vi' : lang;
        out[k] = sanitizeOriginalDisplayObject(v, keyLang);
      }
    }
    return out as T;
  }
  return value;
}
