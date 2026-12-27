import { useEffect, useState } from 'react';
import type { StageId } from '../game/types';

export type AppLanguage = 'vi' | 'en';

export const LANGUAGE_STORAGE_KEY = 'gld3d_lang_v1';
/** The website pages (welcome, login, docs) keep `vn` or `en` under their own name; a choice on either side holds for both. */
export const WEB_LANG_STORAGE_KEY = 'gbg_web_lang';
export const WEB_LANG_EVENT_NAME = 'gbg:web-lang-change';

export type ExtendedStageId =
  | StageId
  | 'enies_lobby'
  | 'egghead_island'
  | 'elbaf_yggdrasil'
  | 'skypiea_shandora'
  | 'impel_down'
  | 'whole_cake_mirror';

export const STAGE_LABELS_I18N: Record<AppLanguage, Record<ExtendedStageId, string>> = {
  vi: {
    onigashima: 'Đỉnh Đảo Quỷ Onigashima',
    marineford: 'Quảng Trường Marineford',
    shibuya_neo: 'Đô Thị Đêm Neo-Tokyo',
    dressrosa: 'Đấu Trường La Mã Corrida',
    grandline: 'Đảo Đá Grand Line',
    enies_lobby: 'Tháp Tư Pháp Enies Lobby',
    egghead_island: 'Đảo Tương Lai Egghead',
    elbaf_yggdrasil: 'Vương Quốc Chiến Binh Elbaf',
    skypiea_shandora: 'Đảo Trời Skypiea',
    impel_down: 'Đại Ngục Impel Down',
    whole_cake_mirror: 'Thế Giới Gương Whole Cake',
  },
  en: {
    onigashima: 'Onigashima Skull Dome',
    marineford: 'Marineford War Plaza',
    shibuya_neo: 'Neo-Tokyo Night Nexus',
    dressrosa: 'Corrida Grand Colosseum',
    grandline: 'Grand Line Reef Island',
    enies_lobby: 'Enies Lobby Tower of Law',
    egghead_island: 'Egghead Future Island',
    elbaf_yggdrasil: 'Elbaf Warrior Kingdom',
    skypiea_shandora: 'Skypiea Golden Shandora',
    impel_down: 'Impel Down Crimson Hell',
    whole_cake_mirror: 'Whole Cake Mirror World',
  },
};

export const TRANSLATIONS = {
  vi: {
    // Navigation & Header
    'nav.lobby': 'Sảnh Chính 3D',
    'nav.lobbyShort': 'Sảnh 3D',
    'nav.fighters': 'Kho Tướng ({count})',
    'nav.fightersShort': 'Kho Tướng',
    'nav.ranked': 'Đấu Hạng',
    'nav.modes': 'Chế Độ Khác',
    'nav.shop': 'Cửa Hàng & Nạp',
    'nav.shopShort': 'Cửa Hàng',
    'nav.events': 'Bounty Pass & Sự Kiện',
    'nav.eventsShort': 'Sự Kiện',
    'nav.settings': 'Cài Đặt',
    'nav.loginRegister': 'Đăng Nhập / Đăng Ký',
    'nav.loginShort': 'Đăng Nhập',
    'nav.accountBadge': 'Tài Khoản',
    'nav.wantedPng': 'Truy Nã PNG',
    'nav.captainDefault': 'Thuyền Trưởng',
    'nav.gold': 'Vàng',
    'nav.diamonds': 'KC',

    // 3v3 level & awaken
    'moba.level': 'CẤP',
    'moba.maxLevel': 'CẤP TỐI ĐA',
    'moba.levelUp': 'LÊN CẤP {level}!',
    'moba.awaken': 'THỨC TỈNH',
    'moba.formLocked': 'DẠNG BỊ KHÓA · CẦN CẤP {level}',
    'moba.lockedShort': 'Cấp {level}',
    'moba.formUnlocked': 'MỞ KHÓA {form}!',
    'moba.unlockNow': 'MỞ KHÓA SỚM',
    'moba.nextNeed': 'Mở sớm: đầy thanh + {gold} vàng farm + {items} trang bị',
    'moba.farmProgress': 'Farm {gold}/{needGold} · Đồ {items}/{needItems}',
    'moba.allUnlocked': 'Đã mở mọi dạng',
    'moba.baseForm': 'Gốc',

    // Lobby 3D
    'lobby.tierForms': 'Hạng {tier} · {count} Cấp Biến Hình',
    'lobby.squadHeader': 'Đội Hình Xuất Chiến ({format})',
    'lobby.changeFighter': 'Đổi Tướng →',
    'lobby.inspectHero': 'Xem Từng Dạng & Thiên Bàn Ngọc 18 Ô',
    'lobby.transform3d': 'Biến Hình 3D',
    'lobby.moveList': 'Bảng Chiêu',
    'lobby.model3d': 'Model 3D',
    'lobby.saveWebm': 'Lưu WebM',
    'lobby.recordF9': 'Quay [F9]',
    'lobby.quests7d': 'Nhiệm Vụ & Điểm Danh 7 Ngày',
    'lobby.top100': 'Bảng Xếp Hạng',
    'lobby.showHud': 'Hiện HUD [H]',
    'lobby.zen3d': 'Ngắm 3D [H]',
    'lobby.stageStatus': 'Sàn Đấu 3D · {stage} · Trực tuyến {online} thuyền trưởng ({ping}ms)',
    'lobby.changeMode': 'Đổi Chế Độ ({mode})',
    'lobby.modeAi': 'Đấu AI',
    'lobby.mode2p': '2P Cùng Máy',
    'lobby.modeTraining': 'Phòng Tập',
    'lobby.startBattle': 'VÀO TRẬN NGAY',
    'lobby.spaciousBadge': '2v2 / 5v5 Sân Mở Rộng x2.2',

    // Fighters Roster Screen
    'roster.title': 'Kho Tướng',
    'roster.subtitle':
      'Chọn ô đội hình bên dưới rồi bấm vào chân dung tướng để xuất chiến hoặc mở khóa kỹ năng, Trang Phục 3D và cấp Thức Tỉnh.',
    'roster.slotP1Lead': 'Đội trưởng',
    'roster.slotP1Sub1': 'Hỗ trợ 1',
    'roster.slotP1Sub2': 'Hỗ trợ 2',
    'roster.slotP1Solo': 'Tướng của bạn',
    'roster.slotP2': 'Đối thủ',
    'roster.allCount': 'Tất Cả ({count})',
    'roster.tierLabel': 'Hạng {tier}',
    'roster.uploadVrm': 'Nạp file .VRM / .GLB',
    'roster.weeklyFree': 'Xoay Tua Tuần',
    'roster.p1Main': 'P1 Chính',
    'roster.supportIdx': 'Hỗ Trợ {idx}',
    'roster.formsCrit': '{count} Dạng · CM {crit}%',
    'roster.leadP1': 'ĐẤU SĨ CHỦ LỰC P1',
    'roster.rivalP2': 'ĐỐI THỦ P2 / AI',
    'roster.atkCrit': 'Công {atk} · Chí Mạng {crit}%',
    'roster.runesCount': '{count}/18 Ngọc',
    'roster.formsTitle': 'Các Cấp Biến Hình & Thức Tỉnh:',
    'roster.hotkey': 'Phím [{key}]',
    'roster.openShowcase': 'Mở Giao Diện Riêng · Xem Từng Dạng & Lắp Ngọc',
    'roster.skinSkillVault': 'Kho Skin & Chiêu',
    'roster.launchNow': 'XUẤT CHIẾN NGAY',

    // Ranked Screen
    'ranked.seasonBadge': 'Mùa Giải 1 · Tân Thế Giới · 100% Kỹ Năng Công Bằng',
    'ranked.title': 'Đấu Hạng Đại Hải Trình',
    'ranked.subtitle':
      '6 Bậc Danh Hiệu Hải Tặc × 6 Cấp (VI → I) · Xếp hạng độc lập cho 1vs1, 2vs2 Cướp Kho Báu & 5vs5 · {online} thuyền trưởng trực tuyến',
    'ranked.shieldTitle': 'Khiên Bảo Hộ Bậc Hạng',
    'ranked.shieldDesc': 'Thua trận không rớt xuống dưới sàn bậc hiện tại',
    'ranked.mode1v1': '1vs1 Đơn Đấu',
    'ranked.mode1v1Desc': 'Đấu trường công bằng kỹ năng cá nhân · Leo từ Tân Binh lên Vua Hải Tặc.',
    'ranked.mode2v2': '2vs2 Cướp Kho Báu',
    'ranked.mode2v2Desc': 'Sân đấu rộng Đại Đấu Trường · Tranh đoạt 3 Rương A·B·C trong 180 giây.',
    'ranked.mode3v3': 'Xếp Hạng 5v5 · Grand Line Rift',
    'ranked.mode3v3Desc':
      'Bản đồ MOBA 3 đường (Top · Mid · Bot) · Cấm/Chọn 1-2-2-2-2-1 · Rừng & Hải Vương · Phá Nhà Chính.',
    'ranked.mode3v3Rift': 'Xếp Hạng 5v5 · Grand Line Rift',
    'ranked.mode3v3RiftDesc':
      'Bản đồ MOBA 3 đường (Top · Mid · Bot) · Cấm/Chọn 1-2-2-2-2-1 · Rừng & Hải Vương · Phá Nhà Chính.',
    'ranked.queueFound': 'Đã tìm thấy {found}/10',
    'ranked.readyCheckTitle': 'Trận Đấu Đã Sẵn Sàng',
    'ranked.readyCheckAccept': 'Chấp Nhận',
    'ranked.readyCheckDecline': 'Từ Chối',
    'ranked.readyCheckProgress': '{accepted}/10 Thuyền trưởng đã sẵn sàng',
    'draft.banPickTitle': 'Cấm & Chọn Chiến Thuật (1-2-2-2-2-1)',
    'draft.banPhase': 'Lượt Cấm',
    'draft.pickPhase': 'Lượt Chọn',
    'draft.lockIn': 'Khóa Chọn',
    'moba.minimapTitle': 'Bản Đồ Chiến Thuật',
    'moba.pingAttack': 'Tấn Công',
    'moba.pingRetreat': 'Rút Lui',
    'moba.pingGather': 'Tập Hợp',
    'moba.pingDanger': 'Nguy Hiểm',
    'moba.recall': 'Biến Về [B]',
    'moba.recallChanneling': 'Đang Biến Về Bệ Đá Cổ...',
    'moba.respawnIn': 'Hồi sinh sau {sec}s',
    'moba.kda': 'Hạ / Chết / Hỗ Trợ',
    'moba.scoreboardTitle': 'Bảng Điểm Trận Đấu [Tab]',
    'moba.surrenderBtn': 'Đầu Hàng (8:00+)',
    'moba.surrenderVote': 'Biểu Quyết Đầu Hàng ({votes}/3)',
    'moba.shopTitle': 'Cửa Hàng Trang Bị 6 Ô',
    'moba.shopSlots': 'Trang Bị Đang Mang (6 Ô)',
    'ranked.rpLabel': 'Điểm Xếp Hạng (RP)',
    'ranked.winLoss': 'Thắng / Thua',
    'ranked.winRate': 'Tỷ Lệ Thắng',
    'ranked.streak': 'Chuỗi Thắng',
    'ranked.findMatch': 'TÌM TRẬN XẾP HẠNG ({badge})',
    'ranked.ladderMap': 'Bản Đồ 6 Bậc Rank Hải Tặc (Mỗi Bậc Từ VI → I)',
    'ranked.currentBadge': 'HIỆN TẠI',
    'ranked.loginHint': 'Cần đăng nhập tài khoản Hải Tặc để lưu điểm RP & đấu xếp hạng trực tuyến',

    // Other Modes Screen
    'modes.title': 'Chế Độ Khác · Đấu Tập & Săn Boss Tổ Đội',
    'modes.subtitle':
      'Đấu Offline 1P / 2P / Phòng Tập (chơi ngay không cần đăng nhập), Hợp Sức Săn Boss Kaido và Phòng Riêng cùng bạn bè.',
    'modes.team3v3': 'Đội 3 Tướng',
    'modes.solo1v1': 'Đơn 1v1',
    'modes.weatherSunset': 'Hoàng Hôn',
    'modes.weatherStorm': 'Bão Sét',
    'modes.weatherMoon': 'Đêm Trăng',
    'modes.qualLow': 'Thấp',
    'modes.qualMed': 'Trung',
    'modes.qualHigh': 'Cao',
    'modes.qualUltra': 'Cực',
    'modes.bossTag': 'PVE HỢP SỨC · SÂN ĐẤU ĐẠI CHIẾN · +25% VÀNG MVP',
    'modes.bossTitle': '01. Săn Boss Tứ Hoàng Kaido',
    'modes.bossDesc':
      'Phối hợp tổ đội trên đại quảng trường mở rộng đối đầu siêu Boss Kaido 3 giai đoạn (Bán Thú → Thanh Long 3D → Hỏa Long), né vùng AoE và đua sát thương.',
    'modes.bossCta': 'Khiêu Chiến Boss Tứ Hoàng',
    'modes.offlineTag': 'OFFLINE · CHƠI NGAY KHÔNG CẦN ĐĂNG NHẬP',
    'modes.offlineTitle': '02. Đấu AI · 2P Bàn Phím · Phòng Tập',
    'modes.offlineCta': 'Bắt Đầu Trận Offline',
    'modes.privateTag': 'MỜI BẠN ZALO / DISCORD · SÂN RỘNG 1V1 / 2V2 / 5V5',
    'modes.privateTitle': '03. Phòng Riêng 1 Chạm (?room=)',
    'modes.privateDesc':
      'Tạo mã phòng riêng gửi link cho bạn bè vào chiến ngay trên trình duyệt, hoặc nhập mã phòng sẵn có bên dưới.',
    'modes.roomPlaceholder': 'Nhập mã phòng (VD: AB12CD)',
    'modes.joinRoom': 'Vào Phòng',
    'modes.createRoom': 'Tạo Phòng & Lấy Link Mời Bạn',

    // Auth Modal (One Piece Wanted / Fleet Logbook)
    'auth.wantedHeader': 'SỔ ĐĂNG BỘ HẢI TẶC · ĐẠI HẢI TRÌNH',
    'auth.titleLogin': 'Đăng Nhập Thuyền Trưởng',
    'auth.titleRegister': 'Đăng Ký Hải Tặc Mới',
    'auth.titleAccount': 'Hồ Sơ Tài Khoản Hải Tặc',
    'auth.browseFirstNote':
      'Bạn luôn được vào thẳng Sảnh 3D, Kho Tướng & Đấu Offline miễn phí. Đăng nhập để đấu Xếp Hạng Online, nạp KC PayPal / VietQR và đồng bộ vĩnh viễn!',
    'auth.guestPreserveBadge':
      'Bảo toàn 100% Vàng, Ngọc, Tướng & Skin đang chơi ở chế độ Khách + Tặng ngay +150 Kim Cương!',
    'auth.tabLogin': 'Đăng Nhập',
    'auth.tabRegister': 'Đăng Ký Mới (+150 KC)',
    'auth.emailOrUser': 'Email hoặc Tên Thuyền Trưởng',
    'auth.emailLabel': 'Địa chỉ Email',
    'auth.usernameLabel': 'Danh Xưng Thuyền Trưởng',
    'auth.passwordLabel': 'Mật khẩu bảo mật (tối thiểu 6 ký tự)',
    'auth.confirmPasswordLabel': 'Nhập lại mật khẩu',
    'auth.submitLogin': 'ĐĂNG NHẬP RA KHƠI',
    'auth.submitRegister': 'KHỞI TẠO HẢI TẶC & NHẬN +150 KC',
    'auth.orDivider': 'HOẶC LIÊN KẾT NHANH',
    'auth.googleBtn': 'Tiếp Tục Với Google',
    'auth.continueGuest': 'Để sau · Tiếp tục dạo Trang Chủ (Khách)',
    'auth.logoutBtn': 'Đăng Xuất Về Chế Độ Khách',
    'auth.loggedInAs': 'Đang đăng nhập chính thức',
    'auth.errPasswordMismatch': 'Mật khẩu nhập lại không khớp.',
    'auth.errPasswordShort': 'Mật khẩu cần tối thiểu 6 ký tự.',
    'auth.successLogin': 'Chào mừng thuyền trưởng trở lại Đại Hải Trình!',
    'auth.successRegister': 'Đăng ký thành công! Đã bảo toàn dữ liệu và cộng thưởng bảo mật!',

    // Payments (PayPal + VietQR MB Bank)
    'shop.navRoster': 'Kho Tướng & Skin',
    'shop.navShop': 'Nạp KC · PayPal & VietQR',
    'shop.navPass': 'Bounty Pass',
    'shop.navQuests': 'Nhiệm Vụ & 7 Ngày',
    'shop.navTop100': 'Bảng Xếp Hạng',
    'shop.tabTopup': 'Nạp KC · PayPal & VietQR MB',
    'shop.tabRunes': 'Cửa Hàng Ngọc ({count})',
    'shop.tabScrolls': 'Bí Kíp Chiêu Thức ({count})',
    'shop.tabCosmetics': 'Hiệu Ứng K.O. & Khung Truy Nã',
    'shop.tabWheel': 'Vòng Quay Miễn Phí',
    'shop.gateways': 'Cổng thanh toán chính thức:',
    'shop.vietqrScanTitle': 'QUÉT MÃ VIETQR NAPAS 24/7 · NGÂN HÀNG MB BANK',
    'shop.bankLabel': 'Ngân hàng thụ hưởng',
    'shop.holderLabel': 'Chủ tài khoản',
    'shop.accountLabel': 'Số tài khoản',
    'shop.amountLabel': 'Số tiền chính xác',
    'shop.memoLabel': 'Nội dung chuyển khoản',
    'shop.copyBtn': 'Sao chép',
    'shop.copiedBtn': 'Đã chép!',
    'shop.iHaveTransferred': 'Tôi Đã Chuyển Khoản · Xác Nhận Đơn',
    'shop.openPayPalTab': 'Mở Cổng Thanh Toán PayPal Quốc Tế',
    'shop.verifyPayPalBtn': 'Tôi Đã Thanh Toán Trên PayPal · Kiểm Tra Ngay',

    // Settings
    'settings.title': 'CÀI ĐẶT HỆ THỐNG',
    'settings.subtitle': 'Tùy chỉnh phím bấm, ngôn ngữ EN/VN, âm thanh, đồ họa và lối chơi',
    'settings.languageLabel': 'Ngôn Ngữ Giao Diện',
    'settings.tabControls': 'Điều Khiển & Phím',
    'settings.tabAudio': 'Âm Thanh',
    'settings.tabGraphics': 'Đồ Họa',
    'settings.tabGameplay': 'Lối Chơi & Ngôn Ngữ',
    'settings.qualLow': 'Thấp',
    'settings.qualMed': 'Trung',
    'settings.qualHigh': 'Cao',
    'settings.qualUltra': 'Cực',
    'settings.done': 'Xong',

    // Stage Names (11 Iconic One Piece & Crossover Arenas)
    'stages.onigashima': 'Đỉnh Đảo Quỷ Onigashima',
    'stages.marineford': 'Quảng Trường Marineford',
    'stages.shibuya_neo': 'Đô Thị Đêm Neo-Tokyo',
    'stages.dressrosa': 'Đấu Trường La Mã Corrida',
    'stages.grandline': 'Đảo Đá Grand Line',
    'stages.enies_lobby': 'Tháp Tư Pháp Enies Lobby',
    'stages.egghead_island': 'Đảo Tương Lai Egghead',
    'stages.elbaf_yggdrasil': 'Vương Quốc Chiến Binh Elbaf',
    'stages.skypiea_shandora': 'Đảo Trời Skypiea',
    'stages.impel_down': 'Đại Ngục Impel Down',
    'stages.whole_cake_mirror': 'Thế Giới Gương Whole Cake',
  },
  en: {
    // Navigation & Header
    'nav.lobby': '3D Main Lobby',
    'nav.lobbyShort': '3D Lobby',
    'nav.fighters': 'Fighters ({count})',
    'nav.fightersShort': 'Fighters',
    'nav.ranked': 'Ranked Arena',
    'nav.modes': 'Other Modes',
    'nav.shop': 'Shop & Top-Up',
    'nav.shopShort': 'Shop',
    'nav.events': 'Bounty Pass & Events',
    'nav.eventsShort': 'Events',
    'nav.settings': 'Settings',
    'nav.loginRegister': 'Sign In / Sign Up',
    'nav.loginShort': 'Sign In',
    'nav.accountBadge': 'Captain ID',
    'nav.wantedPng': 'Wanted PNG',
    'nav.captainDefault': 'Captain',
    'nav.gold': 'Berry',
    'nav.diamonds': 'Gems',

    // 3v3 level & awaken
    'moba.level': 'LV',
    'moba.maxLevel': 'MAX LEVEL',
    'moba.levelUp': 'LEVEL {level}!',
    'moba.awaken': 'AWAKEN',
    'moba.formLocked': 'FORM LOCKED · NEEDS LEVEL {level}',
    'moba.lockedShort': 'Lv {level}',
    'moba.formUnlocked': '{form} UNLOCKED!',
    'moba.unlockNow': 'UNLOCK EARLY',
    'moba.nextNeed': 'Early unlock: full bar + {gold} farmed gold + {items} items',
    'moba.farmProgress': 'Farm {gold}/{needGold} · Items {items}/{needItems}',
    'moba.allUnlocked': 'All forms unlocked',
    'moba.baseForm': 'Base',

    // Lobby 3D
    'lobby.tierForms': 'Tier {tier} · {count} Awakening Forms',
    'lobby.squadHeader': 'Active Squad ({format})',
    'lobby.changeFighter': 'Swap Hero →',
    'lobby.inspectHero': 'Inspect Forms & 18-Rune Astrolabe',
    'lobby.transform3d': '3D Awaken',
    'lobby.moveList': 'Move List',
    'lobby.model3d': '3D Studio',
    'lobby.saveWebm': 'Save WebM',
    'lobby.recordF9': 'Rec [F9]',
    'lobby.quests7d': 'Quests & 7-Day Login',
    'lobby.top100': 'Leaderboards',
    'lobby.showHud': 'Show HUD [H]',
    'lobby.zen3d': '3D View [H]',
    'lobby.stageStatus': '3D Arena · {stage} · {online} captains online ({ping}ms)',
    'lobby.changeMode': 'Switch Mode ({mode})',
    'lobby.modeAi': 'VS AI',
    'lobby.mode2p': '2P Local',
    'lobby.modeTraining': 'Training Lab',
    'lobby.startBattle': 'BATTLE NOW',
    'lobby.spaciousBadge': '2v2 / 5v5 Wide Arena x2.2',

    // Fighters Roster Screen
    'roster.title': 'Hero Roster',
    'roster.subtitle':
      'Select a squad slot below, then click any fighter portrait to deploy or unlock skills, 3D Arc Outfits, and Awakening tiers.',
    'roster.slotP1Lead': 'Captain',
    'roster.slotP1Sub1': 'Assist 1',
    'roster.slotP1Sub2': 'Assist 2',
    'roster.slotP1Solo': 'Your hero',
    'roster.slotP2': 'Opponent',
    'roster.allCount': 'All ({count})',
    'roster.tierLabel': 'Tier {tier}',
    'roster.uploadVrm': 'Load .VRM / .GLB',
    'roster.weeklyFree': 'Weekly Free',
    'roster.p1Main': 'P1 Lead',
    'roster.supportIdx': 'Assist {idx}',
    'roster.formsCrit': '{count} Forms · Crit {crit}%',
    'roster.leadP1': 'P1 LEAD FIGHTER',
    'roster.rivalP2': 'P2 / AI RIVAL',
    'roster.atkCrit': 'ATK {atk} · Crit {crit}%',
    'roster.runesCount': '{count}/18 Runes',
    'roster.formsTitle': 'Awakening & Transformation Tiers:',
    'roster.hotkey': 'Key [{key}]',
    'roster.openShowcase': 'Open Hero Studio · Forms, Outfits & Runes',
    'roster.skinSkillVault': 'Skins & Skills',
    'roster.launchNow': 'DEPLOY TO BATTLE',

    // Ranked Screen
    'ranked.seasonBadge': 'Season 1 · New World · 100% Fair Skill PvP',
    'ranked.title': 'Grand Line Ranked Arena',
    'ranked.subtitle':
      '6 Pirate Tiers × 6 Divisions (VI → I) · Independent ladders for 1v1 Duel, 2v2 Treasure Rush & 5v5 Rift · {online} captains online',
    'ranked.shieldTitle': 'Tier Floor Protection Shield',
    'ranked.shieldDesc': 'Losses will never demote you below your current major tier floor',
    'ranked.mode1v1': '1vs1 Ranked Duel',
    'ranked.mode1v1Desc': 'Pure 1v1 skill showdown · Climb from East Blue Rookie to Pirate King.',
    'ranked.mode2v2': '2vs2 Treasure Rush',
    'ranked.mode2v2Desc': 'Expanded Colosseum Arena · Capture 3 Treasure Chests A·B·C in 180s.',
    'ranked.mode3v3': 'Ranked 5v5 · Grand Line Rift',
    'ranked.mode3v3Desc':
      '3-lane MOBA Rift (Top · Mid · Bot) · 1-2-2-2-2-1 Ban/Pick · Jungle & Sea King · Destroy the Enemy Nexus.',
    'ranked.mode3v3Rift': 'Ranked 5v5 · Grand Line Rift',
    'ranked.mode3v3RiftDesc':
      '3-lane MOBA Rift (Top · Mid · Bot) · 1-2-2-2-2-1 Ban/Pick · Jungle & Sea King · Destroy the Enemy Nexus.',
    'ranked.queueFound': 'Found {found}/10 players',
    'ranked.readyCheckTitle': 'Match Found — Ready Check',
    'ranked.readyCheckAccept': 'Accept',
    'ranked.readyCheckDecline': 'Decline',
    'ranked.readyCheckProgress': '{accepted}/10 Captains Ready',
    'draft.banPickTitle': 'Tactical Ban & Pick Draft (1-2-2-2-2-1)',
    'draft.banPhase': 'Ban Phase',
    'draft.pickPhase': 'Pick Phase',
    'draft.lockIn': 'Lock In',
    'moba.minimapTitle': 'Tactical Minimap',
    'moba.pingAttack': 'Attack',
    'moba.pingRetreat': 'Retreat',
    'moba.pingGather': 'Gather',
    'moba.pingDanger': 'Danger',
    'moba.recall': 'Recall [B]',
    'moba.recallChanneling': 'Recalling to Base...',
    'moba.respawnIn': 'Respawning in {sec}s',
    'moba.kda': 'K / D / A',
    'moba.scoreboardTitle': 'Match Scoreboard [Tab]',
    'moba.surrenderBtn': 'Surrender (8:00+)',
    'moba.surrenderVote': 'Surrender Vote ({votes}/3)',
    'moba.shopTitle': '6-Slot Item Shop',
    'moba.shopSlots': 'Equipped Items (6 Slots)',
    'ranked.rpLabel': 'Ranked Points (RP)',
    'ranked.winLoss': 'Wins / Losses',
    'ranked.winRate': 'Win Rate',
    'ranked.streak': 'Win Streak',
    'ranked.findMatch': 'FIND RANKED MATCH ({badge})',
    'ranked.ladderMap': '6 Pirate Rank Tiers (Divisions VI → I)',
    'ranked.currentBadge': 'CURRENT',
    'ranked.loginHint': 'Sign in to your Pirate Account to save RP and compete in Ranked queues',

    // Other Modes Screen
    'modes.title': 'Other Modes · Practice, Local & Co-op Boss Raid',
    'modes.subtitle':
      'Play Offline VS AI / 2P Local / Training Lab instantly (no login required), Co-op Yonko Boss Raid, or 1-Click Private Friend Rooms.',
    'modes.team3v3': '3-Hero Tag',
    'modes.solo1v1': '1v1 Duel',
    'modes.weatherSunset': 'Sunset',
    'modes.weatherStorm': 'Thunderstorm',
    'modes.weatherMoon': 'Moonlight',
    'modes.qualLow': 'Low',
    'modes.qualMed': 'Medium',
    'modes.qualHigh': 'High',
    'modes.qualUltra': 'Ultra',
    'modes.bossTag': 'CO-OP PVE · WIDE WAR PLAZA · +25% MVP GOLD',
    'modes.bossTitle': '01. Yonko Kaido Raid Boss',
    'modes.bossDesc':
      'Team up across the expanded war plaza against 3-phase Raid Boss Kaido (Hybrid → Azure Dragon → Flame Dragon), dodge AoE telegraphs, and top the DPS chart.',
    'modes.bossCta': 'Challenge Yonko Boss',
    'modes.offlineTag': 'OFFLINE · INSTANT PLAY WITHOUT LOGIN',
    'modes.offlineTitle': '02. VS AI · 2P Shared Keyboard · Training Lab',
    'modes.offlineCta': 'Start Offline Battle',
    'modes.privateTag': 'INVITE FRIENDS · WIDE 1V1 / 2V2 / 5V5 ARENAS',
    'modes.privateTitle': '03. 1-Click Private Room (?room=)',
    'modes.privateDesc':
      'Create a private room link to share on Discord/Zalo for instant browser duels, or enter a room code below.',
    'modes.roomPlaceholder': 'Enter room code (e.g. AB12CD)',
    'modes.joinRoom': 'Join Room',
    'modes.createRoom': 'Create Room & Copy Invite Link',

    // Auth Modal
    'auth.wantedHeader': 'PIRATE FLEET REGISTRY · GRAND LINE',
    'auth.titleLogin': 'Captain Sign In',
    'auth.titleRegister': 'Register Pirate Account',
    'auth.titleAccount': 'Pirate Captain Dossier',
    'auth.browseFirstNote':
      'You can always explore the 3D Lobby, Hero Studio & Offline Modes freely first. Sign in when ready for Ranked PvP, PayPal / VietQR top-ups, and cloud sync!',
    'auth.guestPreserveBadge':
      '100% of your Guest Berry, Runes, Heroes & Outfits are preserved + Receive +150 Bonus Gems!',
    'auth.tabLogin': 'Sign In',
    'auth.tabRegister': 'Create Account (+150 Gems)',
    'auth.emailOrUser': 'Email or Captain Name',
    'auth.emailLabel': 'Email Address',
    'auth.usernameLabel': 'Captain Display Name',
    'auth.passwordLabel': 'Password (at least 6 characters)',
    'auth.confirmPasswordLabel': 'Confirm Password',
    'auth.submitLogin': 'SET SAIL & SIGN IN',
    'auth.submitRegister': 'REGISTER CAPTAIN & CLAIM +150 GEMS',
    'auth.orDivider': 'OR QUICK CONNECT',
    'auth.googleBtn': 'Continue with Google',
    'auth.continueGuest': 'Maybe later · Keep browsing Homepage (Guest)',
    'auth.logoutBtn': 'Sign Out to Guest Mode',
    'auth.loggedInAs': 'Verified Captain Session',
    'auth.errPasswordMismatch': 'Passwords do not match.',
    'auth.errPasswordShort': 'Password must be at least 6 characters.',
    'auth.successLogin': 'Welcome back to the Grand Line, Captain!',
    'auth.successRegister': 'Account created! Guest progress linked & bonus Gems credited!',

    // Payments (PayPal + VietQR MB Bank)
    'shop.navRoster': 'Heroes & Outfits',
    'shop.navShop': 'Top-Up · PayPal & VietQR',
    'shop.navPass': 'Bounty Pass',
    'shop.navQuests': 'Quests & 7-Day',
    'shop.navTop100': 'Leaderboards',
    'shop.tabTopup': 'Top-Up · PayPal & VietQR MB',
    'shop.tabRunes': 'Haki Runes ({count})',
    'shop.tabScrolls': 'Skill Scrolls ({count})',
    'shop.tabCosmetics': 'K.O. FX & Wanted Frames',
    'shop.tabWheel': 'Free Pirate Wheel',
    'shop.gateways': 'Official Payment Gateways:',
    'shop.vietqrScanTitle': 'SCAN VIETQR NAPAS 24/7 · MB BANK VIETNAM',
    'shop.bankLabel': 'Beneficiary Bank',
    'shop.holderLabel': 'Account Holder',
    'shop.accountLabel': 'Account Number',
    'shop.amountLabel': 'Exact Amount (VND)',
    'shop.memoLabel': 'Transfer Memo (Exact)',
    'shop.copyBtn': 'Copy',
    'shop.copiedBtn': 'Copied!',
    'shop.iHaveTransferred': 'I Have Transferred · Verify Order',
    'shop.openPayPalTab': 'Open Official PayPal Checkout Page',
    'shop.verifyPayPalBtn': 'I Completed PayPal Payment · Verify Now',

    // Settings
    'settings.title': 'SYSTEM SETTINGS',
    'settings.subtitle': 'Customize keybindings, EN/VN language, audio, graphics, and gameplay',
    'settings.languageLabel': 'Interface Language',
    'settings.tabControls': 'Controls & Keys',
    'settings.tabAudio': 'Audio Mixer',
    'settings.tabGraphics': 'Graphics & VFX',
    'settings.tabGameplay': 'Gameplay & Language',
    'settings.qualLow': 'Low',
    'settings.qualMed': 'Medium',
    'settings.qualHigh': 'High',
    'settings.qualUltra': 'Ultra',
    'settings.done': 'Done',

    // Stage Names (11 Iconic One Piece & Crossover Arenas)
    'stages.onigashima': 'Onigashima Skull Dome',
    'stages.marineford': 'Marineford War Plaza',
    'stages.shibuya_neo': 'Neo-Tokyo Night Nexus',
    'stages.dressrosa': 'Corrida Grand Colosseum',
    'stages.grandline': 'Grand Line Reef Island',
    'stages.enies_lobby': 'Enies Lobby Tower of Law',
    'stages.egghead_island': 'Egghead Future Island',
    'stages.elbaf_yggdrasil': 'Elbaf Warrior Kingdom',
    'stages.skypiea_shandora': 'Skypiea Golden Shandora',
    'stages.impel_down': 'Impel Down Crimson Hell',
    'stages.whole_cake_mirror': 'Whole Cake Mirror World',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.vi;

function loadInitialLanguage(): AppLanguage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'en' || saved === 'vi') return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'vi';
}

let currentLang: AppLanguage = loadInitialLanguage();
const langListeners = new Set<(lang: AppLanguage) => void>();

export function getAppLanguage(): AppLanguage {
  return currentLang;
}

export function setAppLanguage(lang: AppLanguage): void {
  if (lang !== 'vi' && lang !== 'en') return;
  currentLang = lang;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      window.localStorage.setItem(WEB_LANG_STORAGE_KEY, lang === 'vi' ? 'vn' : 'en');
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  } catch {
    // Ignore storage errors
  }
  for (const cb of langListeners) cb(currentLang);
  if (typeof window !== 'undefined') {
    window.dispatchEvent?.(new CustomEvent(WEB_LANG_EVENT_NAME, { detail: lang === 'vi' ? 'vn' : 'en' }));
  }
}

export function toggleAppLanguage(): AppLanguage {
  const next: AppLanguage = currentLang === 'vi' ? 'en' : 'vi';
  setAppLanguage(next);
  return next;
}

export function subscribeAppLanguage(cb: (lang: AppLanguage) => void): () => void {
  langListeners.add(cb);
  return () => {
    langListeners.delete(cb);
  };
}

export function translate(
  lang: AppLanguage,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[lang] ?? TRANSLATIONS.vi;
  let template: string = dict[key] ?? TRANSLATIONS.vi[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}

export * from './catalogLocalization';

export function useI18n() {
  const [lang, setLangState] = useState<AppLanguage>(() => getAppLanguage());

  useEffect(() => {
    return subscribeAppLanguage(setLangState);
  }, []);

  return {
    lang,
    isEn: lang === 'en',
    setLang: setAppLanguage,
    toggleLang: toggleAppLanguage,
    t: (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(lang, key, vars),
    stageLabel: (stage: StageId | string) => {
      const key = stage as ExtendedStageId;
      return STAGE_LABELS_I18N[lang]?.[key] ?? STAGE_LABELS_I18N.vi[key] ?? stage;
    },
  };
}
