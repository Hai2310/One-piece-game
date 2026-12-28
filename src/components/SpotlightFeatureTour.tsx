import { isOriginalHeroEdition, sanitizeOriginalIpText } from '../../shared/originalHeroEdition';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Dices,
  Flame,
  Gift,
  KeyRound,
  Map,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { TOUCH_CONTROLS, fillKeys, isTouchScreen } from '../game/GameSettings';
import {
  markSubpageTourSeen,
  type OnboardingTourScope,
} from '../utils/onboardingProgress';
import { liveOpsClient } from '../network/LiveOpsClient';

export interface SpotlightTourStep {
  id: string;
  targetSelector: string;
  titleVi: string;
  titleEn: string;
  badgeVi: string;
  badgeEn: string;
  descVi: string;
  descEn: string;
  highlightsVi: readonly string[];
  highlightsEn: readonly string[];
  accentHex: string;
  icon: React.ReactNode;
  actionLabelVi?: string;
  actionLabelEn?: string;
}

const TOUR_DECKS: Record<OnboardingTourScope, readonly SpotlightTourStep[]> = {
  LOBBY: [
    {
      id: 'lobby_fighters',
      targetSelector: '[data-testid="nav-fighters-btn"]',
      titleVi: 'Kho Tướng One Piece (43 Nhân Vật 3D)',
      titleEn: '43 One Piece 3D Fighters',
      badgeVi: 'ĐẠI SẢNH · 1/8',
      badgeEn: 'LOBBY · 1/8',
      descVi:
        'Xoay ngắm 3D 360°, Tinh Luyện, khảm Bảng Ngọc 3 Vòng và mở khóa từng dạng Gear / Haki cho Luffy, Zoro, Shanks, Kaido, Rob Lucci CP0, Loki...',
      descEn:
        'Rotate 360° 3D fighters, refine them, socket 3-Ring Runes, and inspect Gear/Haki forms for all 43 Canon legends!',
      highlightsVi: [
        '🔄 Biến hình 3D trực tiếp từng cấp Gear 2–5 & Thức Tỉnh',
        '💎 Khảm 18 viên Ngọc tăng Công, Thủ, Hút Máu theo tướng',
      ],
      highlightsEn: [
        '🔄 Preview 3D anime transformations (Gear 2–5 & Awakened forms)',
        '💎 Customize 18-slot Rune boards per character',
      ],
      accentHex: '#fbbf24',
      icon: <Shield className="w-4 h-4 text-amber-300" />,
    },
    {
      id: 'lobby_friends_profile',
      targetSelector: '[data-testid="open-friends-hub-btn"]',
      titleVi: 'Bạn Bè & Hồ Sơ (Tải Ảnh & Viền VIP)',
      titleEn: 'Friends & Profile Studio (Photo & VIP Rim)',
      badgeVi: 'ĐẠI SẢNH · 2/8',
      badgeEn: 'LOBBY · 2/8',
      descVi:
        'Tải ảnh thật của bạn lên Avatar, mở khóa 7 Viền Profile VIP Lấp Lánh, chọn hình nền phát sáng, viết Chữ Ký Hải Tặc, kết bạn và mời vào Phòng Riêng!',
      descEn:
        'Upload your device photo as Avatar, unlock 7 Animated Sparkling VIP Borders, customize profile banners & captain bio, and invite friends!',
      highlightsVi: [
        '📸 Tải ảnh từ máy tự động cắt nét (VIP lên tới HD 384×384)',
        '✨ Viền Avatar VIP lấp lánh xoay ánh kim hiển thị khắp bảng xếp hạng',
      ],
      highlightsEn: [
        '📸 Upload custom PNG/JPG/WebP photos (HD 384×384 for VIP)',
        '✨ Sparkling animated VIP borders rendered across Lobby & Leaderboards',
      ],
      accentHex: '#38bdf8',
      icon: <Users className="w-4 h-4 text-sky-300" />,
    },
    {
      id: 'lobby_ranked',
      targetSelector: '[data-testid="nav-ranked-btn"]',
      titleVi: 'Đấu Hạng Online · Đường Lên Vua Hải Tặc',
      titleEn: 'Ranked Arena · Road to Pirate King',
      badgeVi: 'ĐẠI SẢNH · 3/8',
      badgeEn: 'LOBBY · 3/8',
      descVi:
        'Bấm vào đây để mở Bảng Hạng chuyên biệt: tích Sao Rank, Dũng Cảm Chống Tụt Hạng, ghép trận Online 1vs1 / 5vs5 MOBA & nhận Rương Mùa Giải!',
      descEn:
        'Enter the dedicated Ranked Hub: collect Stars, fill Bravery Shield RP, queue 1v1 / 5v5 MOBA Ranked, and claim Seasonal Vaults!',
      highlightsVi: [
        '🏆 Chia 6 Đại Bậc từ Tân Binh Đông Hải đến Vua Hải Tặc (> 6 Tỷ ฿)',
        '🛡️ Vào giao diện Đấu Hạng sẽ có chỉ dẫn chi tiết từng thẻ chế độ!',
      ],
      highlightsEn: [
        '🏆 Climb 6 Grand Tiers up to Yonko (>3B) & Pirate King (>6B)',
        '🛡️ Detailed interactive guide awaits inside the Ranked screen!',
      ],
      accentHex: '#f97316',
      icon: <Trophy className="w-4 h-4 text-orange-300" />,
    },
    {
      id: 'lobby_modes',
      targetSelector: '[data-testid="nav-modes-btn"]',
      titleVi: 'Trung Tâm Chế Độ (1vs1 · 2vs2 · 5vs5 · 8 Đảo)',
      titleEn: 'Modes Hub (1v1 · 2v2 · 5v5 MOBA · 8 Islands)',
      badgeVi: 'ĐẠI SẢNH · 4/8',
      badgeEn: 'LOBBY · 4/8',
      descVi:
        'Tất cả chế độ giải trí & chiến thuật: Tạo Phòng Đấu Thường (không trừ Rank), Luân Phiên 3 người, 2vs2 Pháo Đài Kho Báu, 5vs5 MOBA, Impel Down & Chiến Dịch 8 Đảo!',
      descEn:
        'Access Unranked Casual Rooms, 3-Player Tag Relay, 2v2 Treasure Rush, 5v5 MOBA, Impel Down & 8-Island Story Saga!',
      highlightsVi: [
        '🌿 Map 5vs5 MOBA có 36 Bụi Rậm tàng hình & hiệu ứng Choáng/Hất Tung',
        '🏠 Tạo Phòng Riêng mời bạn bè + thêm Bot lấp chỗ cực nhanh',
      ],
      highlightsEn: [
        '🌿 5v5 MOBA features 36 stealth bushes & Canon Crowd Control',
        '🏠 Create Private Rooms with instant friend invites & Bot backfill',
      ],
      accentHex: '#22d3ee',
      icon: <Swords className="w-4 h-4 text-cyan-300" />,
    },
    {
      id: 'lobby_shop_vip',
      targetSelector: '[data-testid="nav-shop-vip-btn"]',
      titleVi: 'Cửa Hàng & Đặc Quyền VIP Siêu Lấp Lánh',
      titleEn: 'Shop & VIP Privileges Vault',
      badgeVi: 'ĐẠI SẢNH · 5/8',
      badgeEn: 'LOBBY · 5/8',
      descVi:
        'Nâng VIP mở ngay Viền Profile Lấp Lánh, Hình Nền phát sáng, Tải Ảnh HD, nhận Vàng & Kim Cương miễn phí mỗi ngày, giảm giá tới -40% & tăng +250% Vàng trận!',
      descEn:
        'VIP unlocks Sparkling Avatar Frames, Glowing Banners, HD photo uploads, free Daily Gold & Diamonds, up to 40% Shop Discounts & +250% Battle Gold!',
      highlightsVi: [
        '👑 Lên VIP tặng ngay viền phát sáng kim tuyến + khung Truy Nã 24K',
        '💎 Nhận thưởng hàng ngày tới 28,000 Vàng & 400 Kim Cương',
      ],
      highlightsEn: [
        '👑 Instant sparkling metallic borders & 24K Wanted Poster frames',
        '💎 Daily Supply up to 28,000 Gold & 400 Diamonds',
      ],
      accentHex: '#e879f9',
      icon: <ShoppingBag className="w-4 h-4 text-fuchsia-300" />,
    },
    {
      id: 'lobby_events',
      targetSelector: '[data-testid="nav-events-btn"]',
      titleVi: 'Sự Kiện Tuần & Vòng Quay Tướng',
      titleEn: 'Weekly Events & Hero Wheels',
      badgeVi: 'ĐẠI SẢNH · 6/8',
      badgeEn: 'LOBBY · 6/8',
      descVi:
        'Sáng thứ Hai đổi chủ đề: ba tướng sao chơi miễn phí cả tuần, đánh trận gom Vỏ Sao đổi quà. Điểm danh ngày 3 nhận Robin, ngày 7 nhận Zoro trước 2 năm.',
      descEn:
        'A new theme every Monday: three star heroes are free all week, and matches give Star Shells to trade for gifts. Check in on day 3 for Robin and on day 7 for pre-timeskip Zoro.',
      highlightsVi: [
        '🎡 Quay miễn phí mỗi ngày (VIP có tới 8 lượt)',
        '⭐ Vòng quay tướng: tỉ lệ ghi ngay cạnh vòng',
      ],
      highlightsEn: [
        '🎡 Free Daily Wheel spins (up to 8 with VIP)',
        '⭐ Hero wheels show their odds next to the wheel',
      ],
      accentHex: '#34d399',
      icon: <Gift className="w-4 h-4 text-emerald-300" />,
    },
    {
      id: 'lobby_ship',
      targetSelector: '[data-testid="open-ship-dock-btn"]',
      titleVi: 'Xưởng Chiến Hạm 3D (Đi Thuyền & Xả Pháo [H])',
      titleEn: '3D Flagship Dockyard & Artillery [H]',
      badgeVi: 'ĐẠI SẢNH · 7/8',
      badgeEn: 'LOBBY · 7/8',
      descVi:
        'Sở hữu & nâng cấp Going Merry, Thousand Sunny, Polar Tang, Oro Jackson... để triệu hồi đại bác Chiến Hạm bắn hỗ trợ giữa trận!',
      descEn:
        'Upgrade Going Merry, Thousand Sunny, Polar Tang & Oro Jackson to call 3D Naval Cannon Barrages [H] mid-match!',
      highlightsVi: [
        '⛵ Phím [H] triệu hồi mưa đại bác phá giáp & gây choáng',
        '🔥 Tăng chỉ số HP, Sức Mạnh & tốc độ hồi Nộ cho cả đội',
      ],
      highlightsEn: [
        '⛵ Press [H] in battle for explosive Fleet Artillery salvos',
        '🔥 Boosts entire squad HP, Attack & Rage generation',
      ],
      accentHex: '#60a5fa',
      icon: <Anchor className="w-4 h-4 text-blue-300" />,
    },
    {
      id: 'lobby_start_bot',
      targetSelector: '[data-testid="lobby-launch-moba-bot-demo"]',
      titleVi: 'Xuất Phát! Tập Huấn 1 Trận Bot Làm Chủ Bản Đồ',
      titleEn: 'Set Sail! Play 1 Bot Bout to Master Controls',
      badgeVi: 'ĐẠI SẢNH · 8/8',
      badgeEn: 'LOBBY · 8/8',
      descVi:
        'Lần đầu chơi ở mỗi map (1vs1, 2vs2, 5vs5) bạn sẽ được vào 1 trận tập huấn với Bot kèm thanh kiểm tra nút bấm sống động trước khi mở khóa Đấu Người Online!',
      descEn:
        'Clear 1 Bot practice bout on each map (1v1, 2v2, 5v5) with the Live Key Checker before unlocking Online Human PvP!',
      highlightsVi: [
        '🎮 Thực hành WASD, [{light}] Combo, [{skill1}]/[{skill2}] Skill, [{guard}] Đỡ, [{dash}] Lướt, [{awaken}] Biến hình, [{ult}] Ult',
        '✨ Lần đăng nhập sau từ IP này sẽ không hiện lại để bạn chơi mượt ngay!',
      ],
      highlightsEn: [
        '🎮 Live interactive check for WASD, [{light}], [{skill1}]/[{skill2}], [{guard}], [{dash}], [{awaken}], [{ult}]',
        '✨ Subsequent logins from this IP stay distraction-free!',
      ],
      accentHex: '#10b981',
      icon: <Flame className="w-4 h-4 text-emerald-300" />,
      actionLabelVi: '⚔️ Vào Trận Tập Huấn 5vs5 Bot!',
      actionLabelEn: '⚔️ Launch 5v5 Bot Tutorial!',
    },
  ],

  RANKED: [
    {
      id: 'ranked_stars',
      targetSelector: '[data-testid="ranked-star-socket-bar"]',
      titleVi: 'Hệ Thống Sao Rank & Tích Lũy Ấn Thắng Trận',
      titleEn: 'Ranked Star Sockets & Victory Shards',
      badgeVi: 'ĐẤU HẠNG · 1/5',
      badgeEn: 'RANKED · 1/5',
      descVi:
        'Thanh ổ Sao hiển thị trực tiếp tiến trình thăng hạng của bạn. Mỗi trận thắng cộng Ẩn & Sao (5vs5 thắng 1 trận ăn trọn +1★!), thắng chuỗi nhận thêm RP siêu tốc!',
      descEn:
        'Track your exact division Stars in real time. Every win awards Shards & Stars (1 win = +1★ in 5v5 MOBA!), with bonus Win Streak RP!',
      highlightsVi: [
        '⭐ 1vs1: 3 thắng = +1★ · 2vs2 / 3 người luân phiên: 2 thắng = +1★ · 5vs5 MOBA: 1 thắng = +1★',
        '👑 Leo xuyên 6 Đại Bậc từ Tân Binh → Tứ Hoàng → Vua Hải Tặc',
      ],
      highlightsEn: [
        '⭐ 1v1: 3 wins = +1★ · 3-player relay: 2 wins = +1★ · 5v5 MOBA: 1 win = +1★',
        '👑 Advance across 6 Grand Tiers all the way to Pirate King',
      ],
      accentHex: '#fbbf24',
      icon: <Trophy className="w-4 h-4 text-amber-300" />,
    },
    {
      id: 'ranked_bravery',
      targetSelector: '[data-testid="ranked-bravery-rp-panel"]',
      titleVi: 'Điểm Dũng Cảm & Khiên Bảo Hộ Chống Rớt Sao',
      titleEn: 'Bravery RP & Anti-Demotion Shield',
      badgeVi: 'ĐẤU HẠNG · 2/5',
      badgeEn: 'RANKED · 2/5',
      descVi:
        'Chơi đẹp, đánh hết mình hoặc đạt MVP / Hạng S sẽ tích Điểm Dũng Cảm. Đủ 60 RP hệ thống tự động kích hoạt Khiên Bảo Hộ — thua trận KHÔNG bị trừ Sao!',
      descEn:
        'Earn Bravery RP via Win Streaks, MVP, and S-Grade performance. Reaching 60 RP arms an automatic Shield preventing Star loss on defeat!',
      highlightsVi: [
        '🛡️ Đạt 60/60 Điểm Dũng Cảm tự động chặn tụt Sao 1 lần',
        '⚡ MVP hoặc Hạng S nhận thưởng +30 đến +40 RP tức thì',
      ],
      highlightsEn: [
        '🛡️ Auto-shields 1 Star drop when hitting 60/60 Bravery RP',
        '⚡ MVP & S-Grade scores award +30 to +40 instant Bravery RP',
      ],
      accentHex: '#38bdf8',
      icon: <ShieldCheck className="w-4 h-4 text-sky-300" />,
    },
    {
      id: 'ranked_1v1_card',
      targetSelector: '[data-testid="ranked-mode-card-RANKED_1V1"]',
      titleVi: 'Đấu Hạng 1vs1 (3 Tướng) — Kỹ Năng Cá Nhân Thuần Túy',
      titleEn: '1v1 Solo Ranked (3-Hero Tag Relay)',
      badgeVi: 'ĐẤU HẠNG · 3/5',
      badgeEn: 'RANKED · 3/5',
      descVi:
        'Mỗi người chọn đội hình 3 tướng One Piece, đấu vô hạn thời gian (∞). Nhấn [{tag}] hoặc [{tag_alt}] đổi tướng dự bị bất kỳ lúc nào để khắc chế hệ đối thủ!',
      descEn:
        'Draft 3 One Piece heroes in an unlimited-time duel (∞). Swap between your 3 squad members anytime with [{tag}] or [{tag_alt}] to outplay matchups!',
      highlightsVi: [
        '🦸 Phải hạ gục toàn bộ 3/3 tướng đối thủ mới phân thắng bại',
        '🤖 Lần đầu vào Đấu Hạng 1vs1 cần xong 1 trận Tập Huấn Bot trước!',
      ],
      highlightsEn: [
        '🦸 Knock out all 3/3 opposing heroes to claim Ranked victory',
        '🤖 Complete 1 quick Bot training match first to unlock human PvP!',
      ],
      accentHex: '#f97316',
      icon: <Swords className="w-4 h-4 text-orange-300" />,
    },
    {
      id: 'ranked_3v3_card',
      targetSelector: '[data-testid="ranked-mode-card-RANKED_3V3"]',
      titleVi: 'Đấu Hạng 5vs5 MOBA Grand Line · Đỉnh Cao Chiến Thuật',
      titleEn: '5v5 MOBA Ranked · Pinnacle Team Strategy',
      badgeVi: 'ĐẤU HẠNG · 4/5',
      badgeEn: 'RANKED · 4/5',
      descVi:
        'Đấu trường 10 người (hoặc Phòng Bạn Bè): Cấm/Chọn tướng, đẩy lính 3 đường · 20 Trụ, núp 36 Bụi Rậm phục kích, ăn Sea King/Kraken & mở Dạng Cuối ở Lv.15!',
      descEn:
        '10-player Ban/Pick tactical MOBA: 3 lanes · 20 turrets · 36 stealth bushes · Canon Crowd Control for 43 heroes · Lv.15 Peak Form Unlocks!',
      highlightsVi: [
        '🌿 Toàn bộ 43 tướng đều có hiệu ứng Choáng / Hất tung / Kéo / Làm chậm',
        '⭐ Thưởng lớn nhất: Chỉ cần 1 trận thắng = +1★!',
      ],
      highlightsEn: [
        '🌿 Bespoke Canon Stun, Knockback, Airborne & Pull on all 43 fighters',
        '⭐ Highest ladder efficiency: 1 Win = +1★!',
      ],
      accentHex: '#10b981',
      icon: <Crown className="w-4 h-4 text-emerald-300" />,
    },
    {
      id: 'ranked_rewards_code',
      targetSelector: '[data-testid="ranked-open-rewards-btn"]',
      titleVi: 'Kho Thưởng Mùa Giải & Vào Phòng Nhanh Bằng Mã',
      titleEn: 'Season Rewards Vault & Room Code Join',
      badgeVi: 'ĐẤU HẠNG · 5/5',
      badgeEn: 'RANKED · 5/5',
      descVi:
        'Mở Kho Thưởng để nhận Skin Rank độc quyền, Khung Truy Nã, Vàng & Kim Cương theo bậc Rank cao nhất mùa — hoặc nhập Mã Phòng ở phía dưới để hội quân với đồng đội!',
      descEn:
        'Open the Season Vault to claim exclusive Rank Skins, Bounty Frames & Diamonds — or enter a teammate’s Room Code below to squad up instantly!',
      highlightsVi: [
        '🎁 Càng lên bậc cao (Thất Vũ Hải, Tứ Hoàng, Vua Hải Tặc) rương quà càng khủng',
        '🔑 Hỗ trợ nhập mã Phòng 6 ký tự mời bạn bè cùng tổ đội leo Rank',
      ],
      highlightsEn: [
        '🎁 Higher tiers unlock rarer Seasonal Skins, Gold & Diamond vaults',
        '🔑 Enter 6-char room codes below to join squad lobbies anytime',
      ],
      accentHex: '#e879f9',
      icon: <Gift className="w-4 h-4 text-fuchsia-300" />,
    },
  ],

  MODES: [
    {
      id: 'modes_scale',
      targetSelector: '[data-testid="modes-scale-1v1"]',
      titleVi: 'Chọn Nhanh Quy Mô Trận Đấu (1vs1 · 2vs2 · 5vs5)',
      titleEn: 'Quick Match Scale Switcher (1v1 · 2v2 · 5v5)',
      badgeVi: 'CHẾ ĐỘ · 1/5',
      badgeEn: 'MODES · 1/5',
      descVi:
        'Chuyển đổi nhanh giữa Đấu Đơn 1vs1, Đấu Cặp 2vs2 và Đấu Đội 5vs5. Quy mô này sẽ áp dụng cho cả đấu Offline AI lẫn Tạo Phòng Bạn Bè!',
      descEn:
        'Switch between 1v1 Solo, 2v2 Squad, and 5v5 MOBA/Team scale. Controls both offline AI modes and default custom room creation!',
      highlightsVi: [
        '⚔️ 1vs1: Solo kỹ năng hoặc Luân phiên 3 tướng',
        '💎 2vs2: Tranh đoạt 3 Kho Báu A·B·C · 🌿 5vs5: Đại chiến MOBA 3 đường',
      ],
      highlightsEn: [
        '⚔️ 1v1: Pure duel or 3-hero tag · 💎 2v2: 3 Treasure Zones · 🌿 5v5 MOBA',
      ],
      accentHex: '#fbbf24',
      icon: <Compass className="w-4 h-4 text-amber-300" />,
    },
    {
      id: 'modes_casual_rooms',
      targetSelector: '[data-testid="casual-unranked-room-hub"]',
      titleVi: 'Phòng Đấu Thường & Mời Bạn (Không Tụt Rank)',
      titleEn: 'Casual Unranked Rooms & Friend Invites',
      badgeVi: 'CHẾ ĐỘ · 2/5',
      badgeEn: 'MODES · 2/5',
      descVi:
        'Tạo ngay Phòng Riêng 1vs1, 1vs1 3 Người, 2vs2 hoặc 5vs5 MOBA trên màn hình rộng! Có thể mời bạn bè, bình chọn Chiến Hạm và thêm Bot lấp chỗ trống — tuyệt đối KHÔNG mất Sao Rank!',
      descEn:
        'Launch a wide-screen Private Room for 1v1, 3-Player Relay, 2v2 or 5v5 MOBA! Invite friends, vote Flagships & add Bots with ZERO Ranked RP risk!',
      highlightsVi: [
        '🏠 Có sẵn 4 nút tạo phòng siêu nhanh theo từng chế độ',
        '🤖 Vẫn nhận đầy đủ Berry, Vàng & EXP để cày cấp Tài Khoản!',
      ],
      highlightsEn: [
        '🏠 4 instant 1-click room launchers for every format',
        '🤖 Still grants full Berry, Gold & Account XP rewards!',
      ],
      accentHex: '#38bdf8',
      icon: <Users className="w-4 h-4 text-sky-300" />,
    },
    {
      id: 'modes_relay',
      targetSelector: '[data-testid="launch-relay-solo-bot"]',
      titleVi: '1vs1 Luân Phiên 3 Tướng — Đấu Đơn Hoặc Ghép 3 Người',
      titleEn: '1v1 3-Hero Tag Relay — Solo or 3-Player Co-op',
      badgeVi: 'CHẾ ĐỘ · 3/5',
      badgeEn: 'MODES · 3/5',
      descVi:
        'Chơi 1 mình điều khiển luân phiên 3 tướng với phím [{tag}/{tag_alt}], HOẶC lập team 3 người thật cùng luân phiên vào sân tiếp sức cho nhau cực kỳ kịch tính!',
      descEn:
        'Control a 3-hero tag team solo with [{tag}/{tag_alt}], OR form a 3-player squad taking turns tagging into the arena dynamically!',
      highlightsVi: [
        '⚡ Bấm nút này để thử Solo 3 Tướng vs Bot ngay không cần chờ',
        '👥 Bên cạnh có nút Tạo Phòng 3 Người & Ghép Tự Động đồng đội Bot!',
      ],
      highlightsEn: [
        '⚡ Instant Solo 3-Hero vs Bot practice with 1 click',
        '👥 Side-by-side options for 3P Friend Rooms & AI Ally Auto-fill!',
      ],
      accentHex: '#f472b6',
      icon: <Sparkles className="w-4 h-4 text-pink-300" />,
    },
    {
      id: 'modes_moba_bot',
      targetSelector: '[data-testid="moba-map-theme-picker"]',
      titleVi: 'Chọn 3 Bản Đồ 5vs5 MOBA & Tập Huấn Bot Trực Tiếp',
      titleEn: 'Pick 3 Iconic 5v5 MOBA Maps & Practice vs Bots',
      badgeVi: 'CHẾ ĐỘ · 4/5',
      badgeEn: 'MODES · 4/5',
      descVi:
        'Chọn giao diện bản đồ Wano Onigashima, Đấu Trường Dressrosa hoặc Vịnh Marineford, rồi bấm Đấu Thường 5vs5 vs Bot để thực chiến các cụm bụi phản ứng & chiêu khống chế!',
      descEn:
        'Choose Wano Onigashima, Dressrosa Colosseum, or Marineford Bay, then jump straight into a 5v5 Bot match with reactive bushes & Canon Crowd Control!',
      highlightsVi: [
        '🗺️ Mỗi bản đồ có ánh sáng, kiến trúc & bầu không khí riêng',
        '🤖 Hoàn thành 1 trận 5vs5 Bot là mở khóa 5vs5 Online Đấu Người!',
      ],
      highlightsEn: [
        '🗺️ Distinct lighting, landmarks & atmosphere per map theme',
        '🤖 Finish 1 5v5 Bot match here to unlock 5v5 Online PvP!',
      ],
      accentHex: '#10b981',
      icon: <Map className="w-4 h-4 text-emerald-300" />,
    },
    {
      id: 'modes_special_saga',
      targetSelector: '[data-testid="launch-impel-survival-btn"]',
      titleVi: 'Ngục Impel Down · URF · Vòng Quay Định Mệnh & 8 Đảo',
      titleEn: 'Impel Down Gauntlet · URF · Roulette & 8-Island Saga',
      badgeVi: 'CHẾ ĐỘ · 5/5',
      badgeEn: 'MODES · 5/5',
      descVi:
        'Thử thách Sinh Tồn Ngục Impel Down (+25% HP mỗi mạng hạ), Chế Độ URF Hồi Chiêu 80%, Vòng Quay Tướng Ngẫu Nhiên và Chiến Dịch 8 Đảo cày Truy Nã cực nhanh!',
      descEn:
        'Conquer Impel Down Survival (+25% HP on KO), 80% CDR URF Mayhem, All-Random 3-Hero Roulette, and the 8-Island Grand Line Story Campaign!',
      highlightsVi: [
        '🔥 Kéo xuống dưới để khám phá Boss Tứ Hoàng & toàn bộ Chiến Dịch 8 Đảo',
        '💰 Nguồn cày Vàng, EXP Tài Khoản & mở khóa Tướng nhanh nhất cho Tân Thủ!',
      ],
      highlightsEn: [
        '🔥 Scroll down for Yonko Boss Raids & all 8 Story Islands',
        '💰 Fastest beginner route for Gold, XP & Bounty progression!',
      ],
      accentHex: '#ef4444',
      icon: <Dices className="w-4 h-4 text-rose-300" />,
    },
  ],

  FIGHTERS: [
    {
      id: 'fighters_era',
      targetSelector: '[data-testid="roster-era-ALL_ERAS"]',
      titleVi: 'Bộ Lọc Kỷ Nguyên Hải Tặc (Chuẩn Canon Anime)',
      titleEn: 'Canon Era Filter (Pre-TS & New World)',
      badgeVi: 'KHO TƯỚNG · 1/3',
      badgeEn: 'FIGHTERS · 1/3',
      descVi:
        'Tách biệt rõ giữa các tướng Trước Time-Skip (như Luffy Gear 2–3) và Tân Thế Giới (Luffy Gear 4–5 Nika, Tứ Hoàng, Rob Lucci CP0, Loki Elbaf)!',
      descEn:
        'Cleanly filters between Pre-Timeskip legends (Luffy Gear 2–3) and New World powerhouses (Gear 4–5 Nika, Yonko, Rob Lucci CP0, Loki)!',
      highlightsVi: [
        '🏴‍☠️ Tìm nhanh tướng theo hạng C → S → SS → SSS → SSS+',
      ],
      highlightsEn: [
        '🏴‍☠️ Filter easily across Tiers C through S, SS, SSS & SSS+',
      ],
      accentHex: '#fbbf24',
      icon: <Compass className="w-4 h-4 text-amber-300" />,
    },
    {
      id: 'fighters_mastery',
      targetSelector: '[data-testid="fighters-open-mastery-zone-btn"]',
      titleVi: 'Tinh Luyện, Thức Tỉnh & Bảng Ngọc',
      titleEn: 'Refining, Awakening & 18-Rune Board',
      badgeVi: 'KHO TƯỚNG · 2/3',
      badgeEn: 'FIGHTERS · 2/3',
      descVi:
        'Tinh Luyện tướng bằng tiền, mở khóa dạng biến hình cao cấp và khảm 18 viên Ngọc giúp tướng khỏe hơn. Thông Thạo thì không mua được: cứ đánh trận là tăng!',
      descEn:
        'Refine fighters with coins, unlock higher Gear/Awakening transformations & equip 18 Runes. Mastery cannot be bought: it grows with every match!',
      highlightsVi: [
        '💎 Bấm vào từng thẻ tướng bên dưới để xem 3D & tùy biến Chiêu Thức riêng',
      ],
      highlightsEn: [
        '💎 Click any fighter card below to open 360° 3D Showcase & Skill Sets',
      ],
      accentHex: '#f97316',
      icon: <Flame className="w-4 h-4 text-orange-300" />,
    },
    {
      id: 'fighters_slots',
      targetSelector: '[data-testid="nav-modes-btn"]',
      titleVi: 'Chọn Xong Tướng? Vào Chế Độ Hoặc Đấu Hạng Ngay!',
      titleEn: 'Squad Ready? Jump Into Modes or Ranked!',
      badgeVi: 'KHO TƯỚNG · 3/3',
      badgeEn: 'FIGHTERS · 3/3',
      descVi:
        'Tướng bạn chọn ở Kho Tướng sẽ tự động làm tướng xuất trận P1 và Đại Diện Sảnh 3D. Bấm Chế Độ hoặc Đấu Hạng để xuất chiến!',
      descEn:
        'Your selected P1 fighter becomes your active 3D Lobby showcase & battle lead. Head to Modes or Ranked to fight!',
      highlightsVi: [
        '💡 Mẹo: Rob Lucci CP0 hạng SS cực mạnh ở cả 1vs1 lẫn 5vs5 MOBA!',
      ],
      highlightsEn: [
        '💡 Tip: Tier SS Rob Lucci CP0 dominates both 1v1 & 5v5 MOBA!',
      ],
      accentHex: '#22d3ee',
      icon: <KeyRound className="w-4 h-4 text-cyan-300" />,
    },
  ],
};

export interface SpotlightFeatureTourProps {
  open: boolean;
  scope?: OnboardingTourScope;
  onClose: () => void;
  onQuickStartBot3v3?: () => void;
}

export const SpotlightFeatureTour: React.FC<SpotlightFeatureTourProps> = ({
  open,
  scope = 'LOBBY',
  onClose,
  onQuickStartBot3v3,
}) => {
  const { isEn } = useI18n();
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });

  const deck = TOUR_DECKS[scope] ?? TOUR_DECKS.LOBBY;
  const step = deck[stepIdx] ?? deck[0];
  const copy = (text: string) => isOriginalHeroEdition() ? sanitizeOriginalIpText(text, isEn ? 'en' : 'vi') : text;

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined') return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = document.querySelector(step.targetSelector) as HTMLElement | null;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setTargetRect(rect);
        return;
      }
    }
    setTargetRect(null);
  }, [step.targetSelector]);

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
  }, [open, scope]);

  useEffect(() => {
    if (!open) return;
    const el = document.querySelector(step.targetSelector) as HTMLElement | null;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const raf = window.requestAnimationFrame(measureTarget);
    const t1 = window.setTimeout(measureTarget, 140);
    const t2 = window.setTimeout(measureTarget, 320);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, stepIdx, step.targetSelector, measureTarget]);

  const handleFinish = useCallback(
    (launchBot = false) => {
      markSubpageTourSeen(scope);
      void liveOpsClient.ackIpOnboarding({ scope });
      onClose();
      if (launchBot) {
        onQuickStartBot3v3?.();
      }
    },
    [scope, onClose, onQuickStartBot3v3]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      // Keys typed into a text box belong to that box, Enter above all: it sends the message.
      if (ev.target instanceof HTMLElement && ev.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        handleFinish(false);
      } else if (ev.key === 'ArrowRight' || ev.key === 'Enter') {
        ev.preventDefault();
        if (stepIdx < deck.length - 1) {
          setStepIdx((p) => p + 1);
        } else {
          handleFinish(false);
        }
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        setStepIdx((p) => Math.max(0, p - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIdx, deck.length, handleFinish]);

  const layout = useMemo(() => {
    const cardW = Math.min(430, viewport.w - 24);
    const cardH = 290;
    if (!targetRect) {
      return {
        cardLeft: Math.round((viewport.w - cardW) / 2),
        cardTop: Math.round((viewport.h - cardH) / 2),
        beam: null as null | { x1: number; y1: number; x2: number; y2: number },
      };
    }

    const tgtCx = targetRect.left + targetRect.width / 2;
    const tgtCy = targetRect.top + targetRect.height / 2;
    const spaceBelow = viewport.h - targetRect.bottom;
    const spaceAbove = targetRect.top;
    const spaceRight = viewport.w - targetRect.right;

    let cardLeft: number;
    let cardTop: number;
    let x1: number;
    let y1: number;
    let x2: number;
    let y2: number;

    if (spaceBelow >= 305) {
      cardLeft = Math.round(
        Math.max(12, Math.min(viewport.w - cardW - 12, tgtCx - cardW / 2))
      );
      cardTop = Math.round(targetRect.bottom + 54);
      x1 = Math.round(cardLeft + cardW / 2);
      y1 = cardTop;
      x2 = Math.round(tgtCx);
      y2 = Math.round(targetRect.bottom + 10);
    } else if (spaceAbove >= 305) {
      cardLeft = Math.round(
        Math.max(12, Math.min(viewport.w - cardW - 12, tgtCx - cardW / 2))
      );
      cardTop = Math.max(12, Math.round(targetRect.top - cardH - 54));
      x1 = Math.round(cardLeft + cardW / 2);
      y1 = Math.round(cardTop + cardH - 18);
      x2 = Math.round(tgtCx);
      y2 = Math.round(targetRect.top - 10);
    } else if (spaceRight >= cardW + 64) {
      cardLeft = Math.round(targetRect.right + 56);
      cardTop = Math.round(
        Math.max(12, Math.min(viewport.h - cardH - 12, tgtCy - cardH / 2))
      );
      x1 = cardLeft;
      y1 = Math.round(cardTop + cardH / 2);
      x2 = Math.round(targetRect.right + 10);
      y2 = Math.round(tgtCy);
    } else {
      cardLeft = Math.max(12, Math.round(targetRect.left - cardW - 56));
      cardTop = Math.round(
        Math.max(12, Math.min(viewport.h - cardH - 12, tgtCy - cardH / 2))
      );
      x1 = Math.round(cardLeft + cardW);
      y1 = Math.round(cardTop + cardH / 2);
      x2 = Math.round(targetRect.left - 10);
      y2 = Math.round(tgtCy);
    }

    return {
      cardLeft,
      cardTop,
      beam: { x1, y1, x2, y2 },
    };
  }, [targetRect, viewport]);

  if (!open) return null;

  const isLast = stepIdx === deck.length - 1;
  const spotPad = 8;
  const holeX = targetRect ? Math.max(0, targetRect.left - spotPad) : 0;
  const holeY = targetRect ? Math.max(0, targetRect.top - spotPad) : 0;
  const holeW = targetRect ? targetRect.width + spotPad * 2 : 0;
  const holeH = targetRect ? targetRect.height + spotPad * 2 : 0;
  const pct = Math.round(((stepIdx + 1) / deck.length) * 100);

  return (
    <div
      data-testid="spotlight-feature-tour"
      data-tour-scope={scope}
      className="fixed inset-0 z-[150]"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Interactive Feature Tour' : 'Hướng Dẫn Chi Tiết'}
    >
      {/* Fullscreen SVG Spotlight Mask + Animated Golden Beam Arrow */}
      <svg
        className="pointer-events-auto fixed inset-0 w-full h-full"
        onClick={() => {
          if (!isLast) setStepIdx((p) => p + 1);
        }}
      >
        <defs>
          <mask id={`gld-spotlight-mask-${scope}`}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={holeX}
                y={holeY}
                width={holeW}
                height={holeH}
                rx="14"
                ry="14"
                fill="black"
              />
            )}
          </mask>
          <marker
            id={`gld-tour-arrowhead-${scope}`}
            markerWidth="10"
            markerHeight="10"
            refX="7"
            refY="5"
            orient="auto"
          >
            <path d="M 0 1 L 9 5 L 0 9 z" fill={step.accentHex} />
          </marker>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(3, 7, 18, 0.72)"
          mask={`url(#gld-spotlight-mask-${scope})`}
        />
        {layout.beam && (
          <>
            <line
              x1={layout.beam.x1}
              y1={layout.beam.y1}
              x2={layout.beam.x2}
              y2={layout.beam.y2}
              stroke={step.accentHex}
              strokeOpacity="0.28"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1={layout.beam.x1}
              y1={layout.beam.y1}
              x2={layout.beam.x2}
              y2={layout.beam.y2}
              stroke={step.accentHex}
              strokeWidth="3"
              strokeDasharray="8 6"
              strokeLinecap="round"
              markerEnd={`url(#gld-tour-arrowhead-${scope})`}
              className="tour-beam-dash"
            />
            <circle
              cx={layout.beam.x2}
              cy={layout.beam.y2}
              r="5"
              fill={step.accentHex}
              fillOpacity="0.85"
            />
          </>
        )}
      </svg>

      {/* Precision Glowing Corner-Bracket Focus Ring Around Target Element */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-2xl border-2 transition-all duration-200 animate-pulse"
          style={{
            left: holeX,
            top: holeY,
            width: holeW,
            height: holeH,
            borderColor: step.accentHex,
            boxShadow: `0 0 28px ${step.accentHex}bb, inset 0 0 14px ${step.accentHex}44`,
          }}
        />
      )}

      {/* Sleek Frosted Glassmorphic Instruction Card */}
      <div
        className="pointer-events-auto fixed z-[160] w-[min(430px,calc(100vw-24px))] rounded-2xl border bg-[#070f22]/90 backdrop-blur-xl p-4 sm:p-5 text-slate-100 shadow-[0_24px_72px_rgba(0,0,0,0.92)] transition-all duration-200"
        style={{
          left: layout.cardLeft,
          top: layout.cardTop,
          borderColor: `${step.accentHex}aa`,
          boxShadow: `0 0 38px ${step.accentHex}38, inset 0 1px 0 rgba(255,255,255,0.12)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Progress Hairline */}
        <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: `linear-gradient(90deg, ${step.accentHex}, #fde047)`,
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border"
            style={{
              borderColor: `${step.accentHex}75`,
              backgroundColor: `${step.accentHex}1c`,
              color: step.accentHex,
            }}
          >
            {step.icon}
            <span>{isEn ? step.badgeEn : step.badgeVi}</span>
          </span>

          <button
            type="button"
            data-testid="tour-skip-btn"
            onClick={() => handleFinish(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-600/70 bg-slate-900/90 hover:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>{isEn ? 'Skip' : 'Bỏ Qua'}</span>
          </button>
        </div>

        <h3 className="font-display text-base sm:text-lg font-black text-white leading-snug">
          {copy(isEn ? step.titleEn : step.titleVi)}
        </h3>
        <p className="mt-1.5 text-xs text-slate-200/95 leading-relaxed">
          {copy(fillKeys(isEn ? step.descEn : step.descVi, isEn))}
        </p>

        <ul className="mt-2.5 space-y-1 rounded-xl border border-white/10 bg-slate-950/70 p-2.5">
          {(isEn ? step.highlightsEn : step.highlightsVi).map((hl, idx) => (
            <li key={idx} className="text-[11px] font-semibold text-amber-100/95 leading-snug">
              {hl.includes('{light}') && isTouchScreen() ? TOUCH_CONTROLS[isEn ? 'en' : 'vi'][0] : copy(fillKeys(hl, isEn))}
            </li>
          ))}
        </ul>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {deck.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Step ${idx + 1}`}
                onClick={() => setStepIdx(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === stepIdx ? 'w-5' : 'w-1.5 bg-slate-600 hover:bg-slate-400'
                }`}
                style={idx === stepIdx ? { backgroundColor: step.accentHex } : undefined}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {stepIdx > 0 && (
              <button
                type="button"
                data-testid="tour-prev-btn"
                onClick={() => setStepIdx((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-600 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Back' : 'Quay Lại'}</span>
              </button>
            )}

            {isLast && scope === 'LOBBY' && onQuickStartBot3v3 && (
              <button
                type="button"
                data-testid="tour-launch-bot-btn"
                onClick={() => handleFinish(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? step.actionLabelEn : step.actionLabelVi}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="tour-next-btn"
              onClick={() => {
                if (isLast) handleFinish(false);
                else setStepIdx((p) => p + 1);
              }}
              className="inline-flex items-center gap-1 rounded-xl px-4 py-1.5 text-xs font-black text-slate-950 shadow-lg hover:brightness-110 cursor-pointer"
              style={{
                background: `linear-gradient(90deg, ${step.accentHex}, #fde047)`,
              }}
            >
              <span>
                {isLast
                  ? isEn
                    ? 'Done!'
                    : 'Hoàn Thành'
                  : isEn
                    ? `Next (${stepIdx + 1}/${deck.length})`
                    : `Tiếp (${stepIdx + 1}/${deck.length})`}
              </span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SpotlightFeatureTour;
