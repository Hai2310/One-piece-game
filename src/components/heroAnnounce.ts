// Per-hero styling + original battle lines for the MOBA announcer banner.
// Every line is original writing (no anime/manga quotes, no lyrics) and is
// name-free, so it is safe in both the canon and the original-hero edition.
import type { FighterId } from '../../shared/economyCatalog';
import type { MobaEventNetPayload } from '../../shared/protocol';
import { isOriginalHeroEdition, sanitizeOriginalIpText } from '../../shared/originalHeroEdition';

export type HeroMotif =
  | 'rubber' | 'drum' | 'blades' | 'kick' | 'storm' | 'sniper' | 'mask' | 'antler' | 'flower'
  | 'cyborg' | 'music' | 'love' | 'water' | 'smoke' | 'room' | 'phoenix' | 'strings'
  | 'thunder' | 'venom' | 'flame' | 'light' | 'magma' | 'ice' | 'mochi' | 'gravity'
  | 'dragon' | 'soul' | 'claw' | 'rune' | 'halo' | 'haki' | 'fist' | 'quake' | 'dark'
  | 'king';

/** [vi, en] */
type Line = readonly [string, string];

interface Persona {
  motif: HeroMotif;
  /** CSS particle glyph floated by the banner sparks. */
  spark: string;
  kill: readonly Line[];
  tower: Line;
  beast: Line;
}

export interface HeroAnnounceStyle extends Persona {
  primary: string;
  accent: string;
  glow: string;
}

const P: Record<string, Persona> = {
  rubber: { motif: 'rubber', spark: '✦', kill: [
    ['Ăn mừng thôi! Ai mang thịt tới đây!', 'Victory feast! Somebody bring the meat!'],
    ['Giãn ra, bật lại — đơn giản vậy thôi!', 'Stretch, snap, done. Easy!'],
    ['Đứng dậy đi, tớ còn chưa nóng người!', "Get up! I'm just warming up!"],
  ], tower: ['Cái trụ này cản đường phiêu lưu của tớ!', 'That tower was blocking my adventure!'],
    beast: ['Con này to thật... nướng được không nhỉ?', 'Big catch! Think it grills well?'] },
  drum: { motif: 'drum', spark: '☁', kill: [
    ['Trận chiến này vui quá đi mất!', 'This fight is way too much fun!'],
    ['Nghe không? Nhịp trống tự do đó!', 'Hear that? The drums of freedom!'],
    ['Cười lên nào, chiến trường là sân chơi!', 'Laugh it up — the battlefield is a playground!'],
  ], tower: ['Bùm! Trụ thành đồ chơi cao su rồi!', "Boing! Your tower's a toy now!"],
    beast: ['Quái vật biển à? Chơi tiếp nào!', "A sea monster? Let's play!"] },
  blades: { motif: 'blades', spark: '⟋', kill: [
    ['Lưỡi kiếm của ta không lạc đường.', 'My blade never loses its way.'],
    ['Một nhát. Không cần nhát thứ hai.', 'One cut. No need for a second.'],
    ['Nằm đó đi. Ta còn phải luyện kiếm.', 'Stay down. I have training to do.'],
  ], tower: ['Đá hay thép, kiếm đều chém được.', 'Stone or steel — a blade cuts both.'],
    beast: ['Đủ to để thử độ sắc.', 'Big enough to test my edge.'] },
  kick: { motif: 'kick', spark: '✹', kill: [
    ['Món chính dọn ra: cú đá nướng lửa!', 'Main course served: flame-grilled kick!'],
    ['Đôi chân này để nấu ăn và chiến đấu.', 'These legs are for cooking and fighting.'],
    ['Bếp trưởng không nhận lại món trả về.', 'The chef accepts no returns.'],
  ], tower: ['Trụ này còn sống, cần nướng thêm.', 'That tower was undercooked.'],
    beast: ['Hải sản tươi cho bữa tối nay!', "Fresh seafood for tonight's menu!"] },
  storm: { motif: 'storm', spark: '϶', kill: [
    ['Dự báo hôm nay: sét đánh trúng ngươi!', "Today's forecast: lightning, on you!"],
    ['Tiền thưởng của ngươi giờ là của ta!', 'Your bounty belongs to me now!'],
    ['Đọc gió sai một lần là trả giá.', 'Misread the wind once, pay for it.'],
  ], tower: ['Trụ đổ rồi — nhớ ghi nợ cho ta nhé!', "Tower down. I'll send you the bill!"],
    beast: ['Biển lặng rồi, giờ chia chiến lợi phẩm!', 'Calm seas. Now split the loot!'] },
  sniper: { motif: 'sniper', spark: '◎', kill: [
    ['Trúng từ tận tám ngàn... à, tám mét!', 'Hit from eight thousand... okay, eight meters!'],
    ['Đúng như kế hoạch của thuyền trưởng tài ba!', "All part of the great captain's plan!"],
    ['Hồng tâm! Ghi vào truyền thuyết đi!', 'Bullseye! Write that in the legends!'],
  ], tower: ['Một phát ná, trụ sụp. Tin chưa?', 'One shot, one tower. Believe me now?'],
    beast: ['Ta... ta không sợ chút nào đâu nhé!', "I-I wasn't scared at all, okay?!"] },
  mask: { motif: 'mask', spark: '★', kill: [
    ['Anh hùng đeo mặt nạ lại ra tay!', 'The masked hero strikes again!'],
    ['Từ hòn đảo xa xôi, phát bắn công lý!', 'From a faraway isle — a shot of justice!'],
    ['Đừng hỏi danh tính, hãy nhớ phát bắn này!', 'Forget my name. Remember this shot!'],
  ], tower: ['Mặt nạ vô danh, chiến công vang dội!', 'Nameless mask, legendary feat!'],
    beast: ['Thủy quái run sợ trước anh hùng!', 'Even sea beasts fear the masked hero!'] },
  antler: { motif: 'antler', spark: '✚', kill: [
    ['Bác sĩ kê đơn: nghỉ ngơi dài hạn!', "Doctor's orders: a long, long rest!"],
    ['Đừng lo, lát nữa ta băng bó cho!', "Don't worry, I'll patch you up later!"],
    ['Sừng nhỏ, cú húc to!', 'Small antlers, big impact!'],
  ], tower: ['Húc đổ trụ, xong ca trực!', 'Tower down. Shift complete!'],
    beast: ['Con này mang về nghiên cứu làm thuốc!', "I'm studying this one for medicine!"] },
  monster: { motif: 'antler', spark: '✚', kill: [
    ['Quái thú bên trong đã thức giấc!', 'The beast inside is awake!'],
    ['Thân hình khổng lồ, trái tim bác sĩ!', 'Giant body, doctor’s heart!'],
    ['Gầm lên! Ai dám làm hại đồng đội ta?', 'ROAR! Who dared hurt my crew?'],
  ], tower: ['Một cú húc khổng lồ, trụ nát bấy!', 'One giant charge, one crushed tower!'],
    beast: ['Quái vật đấu quái vật — ta thắng!', 'Monster versus monster — I win!'] },
  flower: { motif: 'flower', spark: '❀', kill: [
    ['Một bông hoa nở, một kẻ thù ngã.', 'One bloom, one fallen foe.'],
    ['Lịch sử sẽ ghi lại thất bại này.', 'History will record this defeat.'],
    ['Bình tĩnh, ta chỉ mượn vài cánh tay thôi.', 'Relax. I only borrowed a few hands.'],
  ], tower: ['Thêm một phế tích cho bộ sưu tập.', 'A new ruin for my collection.'],
    beast: ['Một sinh vật cổ xưa... thật thú vị.', 'An ancient creature. Fascinating.'] },
  cyborg: { motif: 'cyborg', spark: '⚙', kill: [
    ['SIÊÊU! Cỗ máy đang vào phong độ!', 'SUPER! This machine is on fire!'],
    ['Nạp cola đầy bình — khai hỏa!', 'Cola tank full — open fire!'],
    ['Thân bằng thép, tim bằng lửa!', 'Body of steel, heart of fire!'],
  ], tower: ['Phá dỡ xong, giờ xây cái xịn hơn!', 'Demolished! Time to build better!'],
    beast: ['Đem về làm động cơ thuyền được đấy!', "That'll make a fine ship engine!"] },
  music: { motif: 'music', spark: '♪', kill: [
    ['Bản nhạc cuối, dành riêng cho ngươi.', 'A final song, played just for you.'],
    ['Trận này làm ta lạnh tới tận xương!', 'That chilled me right to the bone!'],
    ['Một lưỡi kiếm mảnh, một nốt nhạc lạnh.', 'A thin blade, a cold note.'],
  ], tower: ['Một khúc cầu hồn cho tòa trụ.', 'A requiem for a fallen tower.'],
    beast: ['Quái vật biển cũng mê nhạc!', 'Even sea monsters love a good tune!'] },
  love: { motif: 'love', spark: '♥', kill: [
    ['Quỳ xuống trước vẻ đẹp tuyệt đối!', 'Kneel before perfect beauty!'],
    ['Dám nhìn thẳng ta? Hóa đá đi!', 'You dared to stare? Turn to stone!'],
    ['Nữ hoàng không bao giờ cúi đầu.', 'An empress never bows.'],
  ], tower: ['Trụ cũng phải ngã vì nhan sắc này.', 'Even towers fall for this beauty.'],
    beast: ['Thú cưng mới của nữ hoàng.', 'A new pet for the empress.'] },
  water: { motif: 'water', spark: '◌', kill: [
    ['Biển cả đứng về phía ta.', 'The sea itself fights beside me.'],
    ['Cú đấm mang sức nặng đại dương.', 'A punch with the weight of the ocean.'],
    ['Nghĩa khí không bao giờ chìm.', 'Honor never sinks.'],
  ], tower: ['Sóng dữ cuốn trụ ra khơi.', 'The tide carried that tower away.'],
    beast: ['Hỡi sinh vật biển, nghỉ ngơi đi.', 'Rest now, child of the deep.'] },
  smoke: { motif: 'smoke', spark: '≈', kill: [
    ['Công lý dày đặc như khói.', 'Justice, thick as smoke.'],
    ['Bắt giữ. Không thương lượng.', 'Arrested. No negotiation.'],
    ['Khói tan, tội phạm cũng gục.', 'Smoke clears, the outlaw falls.'],
  ], tower: ['Pháo đài này đã bị tịch thu.', 'This fortress is confiscated.'],
    beast: ['Hải quân đã dọn sạch vùng biển.', 'Marines have cleared these waters.'] },
  room: { motif: 'room', spark: '◇', kill: [
    ['Phòng mổ đã mở. Ca này kết thúc.', 'Operating room open. Case closed.'],
    ['Chẩn đoán: thua cuộc.', 'Diagnosis: defeated.'],
    ['Tháo rời rồi. Lắp lại... để sau.', 'Taken apart. Reassembly... later.'],
  ], tower: ['Cắt trụ thành từng lát gọn gàng.', 'Sliced that tower into neat pieces.'],
    beast: ['Mẫu vật giải phẫu cỡ lớn.', 'A large specimen for dissection.'] },
  phoenix: { motif: 'phoenix', spark: '❖', kill: [
    ['Lửa xanh thiêu đốt, lửa xanh chữa lành.', 'Blue flame burns, blue flame heals.'],
    ['Tro tàn của ngươi, đôi cánh của ta.', 'Your ashes, my wings.'],
    ['Ta tái sinh. Ngươi thì không.', "I rise again. You won't."],
  ], tower: ['Cánh lửa quét sạch tòa thành.', 'Wings of fire swept the tower away.'],
    beast: ['Phượng hoàng trên thủy quái.', 'Phoenix over sea beast.'] },
  strings: { motif: 'strings', spark: '╱', kill: [
    ['Ngươi vốn chỉ là con rối của ta.', 'You were always my puppet.'],
    ['Lồng chim đã khép lại.', 'The cage has closed.'],
    ['Mọi sợi chỉ trên sân khấu này đều của ta.', 'I pull every string on this stage.'],
  ], tower: ['Cắt dây, trụ sụp như đồ chơi.', 'Cut the strings, the tower collapses.'],
    beast: ['Thêm một con rối khổng lồ.', 'A giant new puppet for my show.'] },
  thunder: { motif: 'thunder', spark: 'ϟ', kill: [
    ['Thiên phán: ngươi có tội.', 'Divine verdict: guilty.'],
    ['Sấm sét không chừa một ai.', 'Thunder spares no one.'],
    ['Quỳ xuống trước thiên đình!', 'Kneel before the heavens!'],
  ], tower: ['Một tia sét, một đống tro.', 'One bolt, one pile of rubble.'],
    beast: ['Đất và biển đều thuộc về ta.', 'Land and sea alike belong to me.'] },
  venom: { motif: 'venom', spark: '●', kill: [
    ['Độc dược hôm nay khá đậm đà.', "Today's poison is extra strong."],
    ['Nhà ngục này không có lối ra.', 'No one escapes this prison.'],
    ['Một giọt là đủ.', 'One drop is enough.'],
  ], tower: ['Độc ăn mòn cả tường đá.', 'Venom ate right through the stone.'],
    beast: ['Thủy quái cũng không kháng nổi độc.', 'Not even a sea beast resists this.'] },
  flame: { motif: 'flame', spark: '✺', kill: [
    ['Ngọn lửa này không bao giờ tắt!', 'This fire never goes out!'],
    ['Cháy lên nào — đến lượt ta!', 'Burn bright — my turn!'],
    ['Đừng đùa với lửa nếu sợ bỏng.', "Don't play with fire if you fear burns."],
  ], tower: ['Thiêu rụi tận nền móng!', 'Burned down to the foundation!'],
    beast: ['Hải sản nướng lửa hồng!', 'Flame-roasted seafood!'] },
  light: { motif: 'light', spark: '✧', kill: [
    ['Ồ~ nhanh quá nhỉ~ Không kịp thấy đâu~', 'Ooh~ too fast for you to see~'],
    ['Tốc độ ánh sáng, khỏi né~', "Light speed. Don't bother dodging~"],
    ['Hơi chói mắt phải không~', 'A little too bright, isn’t it~'],
  ], tower: ['Trụ bốc hơi trong chớp mắt~', 'Tower gone in a flash~'],
    beast: ['Ánh sáng chạm tới cả đáy biển~', 'Light reaches even the deep~'] },
  magma: { motif: 'magma', spark: '●', kill: [
    ['Công lý tuyệt đối thiêu chảy tất cả.', 'Absolute justice melts all.'],
    ['Kẻ ngoài vòng pháp luật không còn chỗ đứng.', 'No ground left for outlaws.'],
    ['Dung nham không biết tha thứ.', 'Magma does not forgive.'],
  ], tower: ['Thành trì đã tan chảy.', 'The fortress has melted.'],
    beast: ['Biển sôi, thủy quái chìm.', 'The sea boils, the beast sinks.'] },
  ice: { motif: 'ice', spark: '❄', kill: [
    ['Lạnh nhỉ... ngủ ngon nhé.', 'Bit chilly. Sleep tight.'],
    ['Đóng băng. Xong việc, ngủ tiếp.', 'Frozen. Done. Back to my nap.'],
    ['Kỷ băng hà vừa ghé ngang.', 'An ice age just dropped by.'],
  ], tower: ['Trụ vỡ như pha lê.', 'Shattered like crystal.'],
    beast: ['Biển đóng băng, quái vật đứng im.', 'Frozen sea, frozen beast.'] },
  mochi: { motif: 'mochi', spark: '○', kill: [
    ['Ta đã thấy trước kết cục này.', 'I saw this ending coming.'],
    ['Dẻo, dai, và không lối thoát.', 'Sticky, stretchy, inescapable.'],
    ['Tương lai đã định: ngươi thua.', 'The future is set. You lose.'],
  ], tower: ['Trụ chìm trong biển bánh dẻo.', 'Buried under a sea of mochi.'],
    beast: ['Thủy quái mắc kẹt — đúng như dự đoán.', 'Stuck fast. Just as foreseen.'] },
  gravity: { motif: 'gravity', spark: '◉', kill: [
    ['Mắt ta nhắm, nhưng lòng ta thấy rõ.', 'My eyes are closed; my heart sees clearly.'],
    ['Trọng lực kéo ngươi xuống đất.', 'Gravity pulls you to the ground.'],
    ['Để thiên thạch thay lời phán xử.', 'Let the meteor be the verdict.'],
  ], tower: ['Một thiên thạch là đủ.', 'One meteor was enough.'],
    beast: ['Biển sâu cũng phải cúi đầu.', 'Even the deep must bow.'] },
  dragon: { motif: 'dragon', spark: '✶', kill: [
    ['Ta là thiên tai, ngươi chỉ là cát bụi.', 'I am the calamity. You are dust.'],
    ['Cho ta một trận chiến ra hồn đi!', 'Give me a fight worth having!'],
    ['Rượu ngon hơn sau mỗi chiến thắng.', 'Sake tastes better after a win.'],
  ], tower: ['Rồng không cần đi qua cổng thành.', "Dragons don't need gates."],
    beast: ['Biển này chỉ có một quái vật.', 'Only one monster rules these seas.'] },
  soul: { motif: 'soul', spark: '☀', kill: [
    ['Linh hồn ngươi giờ thuộc về ta!', 'Your soul belongs to me now!'],
    ['Mang bánh ngọt tới đây, mau lên!', 'Bring me sweets, right now!'],
    ['Ai dám từ chối mẫu hậu?', 'Who dares refuse the queen mother?'],
  ], tower: ['Trụ này sẽ thành lâu đài kẹo.', 'This tower becomes a candy castle.'],
    beast: ['Món tráng miệng hải sản khổng lồ!', 'A giant seafood dessert!'] },
  claw: { motif: 'claw', spark: '⟍', kill: [
    ['Thợ săn không để lại dấu vết.', 'A hunter leaves no trace.'],
    ['Móng vuốt của chính quyền.', 'The claws of the state.'],
    ['Mục tiêu đã bị loại bỏ.', 'Target eliminated.'],
  ], tower: ['Nhiệm vụ hoàn thành: phá công sự.', 'Mission complete: fortification down.'],
    beast: ['Con mồi lớn vẫn chỉ là con mồi.', 'Big prey is still prey.'] },
  rune: { motif: 'rune', spark: 'ᛟ', kill: [
    ['Đất người khổng lồ rung chuyển!', 'The land of giants trembles!'],
    ['Xích đã đứt — ta được tự do!', 'The chains are broken. I am free!'],
    ['Sấm của người khổng lồ giáng xuống!', "A giant's thunder, falling!"],
  ], tower: ['Trụ bé nhỏ dưới bước chân khổng lồ.', 'Tiny tower, giant footstep.'],
    beast: ['Quái vật biển? Bữa sáng của khổng lồ!', "Sea monster? A giant's breakfast!"] },
  halo: { motif: 'halo', spark: '✺', kill: [
    ['Sóng vàng trấn áp mọi tà khí.', 'A golden wave subdues all.'],
    ['Hòa bình cần một bàn tay nặng.', 'Peace needs a heavy hand.'],
    ['Mưu lược thắng sức mạnh.', 'Strategy over strength.'],
  ], tower: ['Pháo đài cúi đầu trước sóng vàng.', 'The fortress bowed to the golden wave.'],
    beast: ['Biển đã yên trở lại.', 'The sea is calm once more.'] },
  haki: { motif: 'haki', spark: 'ϟ', kill: [
    ['Ta chỉ muốn uống rượu yên bình thôi.', 'I just wanted a quiet drink.'],
    ['Một ánh nhìn là đủ.', 'One look was enough.'],
    ['Đừng bao giờ thử thách hải tặc thật sự.', 'Never test a real pirate.'],
  ], tower: ['Trụ cũng biết khi nào nên ngã.', 'Even towers know when to fall.'],
    beast: ['Thủy quái tự lùi lại rồi.', 'The beast backed down on its own.'] },
  silver: { motif: 'haki', spark: '✦', kill: [
    ['Già rồi, nhưng tay chưa run.', 'Old, but my hand is steady.'],
    ['Bài học cuối cùng của hôm nay.', "Today's final lesson."],
    ['Lưỡi kiếm khoác ý chí, khó đỡ lắm.', 'A blade clad in will is hard to stop.'],
  ], tower: ['Phó thuyền trưởng mở đường.', 'The first mate clears the path.'],
    beast: ['Biển này ta quen, quái vật cũng vậy.', 'I know these seas, and their beasts.'] },
  fist: { motif: 'fist', spark: '✸', kill: [
    ['Một cú đấm cho tỉnh ngủ!', 'One punch to wake you up!'],
    ['Hahaha! Còn non lắm, nhóc!', 'Hahaha! Still too green, kid!'],
    ['Cần gì đại bác? Ta có tay đây!', "Who needs cannons? I've got hands!"],
  ], tower: ['Đấm sập! Tới giờ ăn vặt.', 'Punched flat! Snack time.'],
    beast: ['Thủy quái? Một đấm là xong.', 'Sea monster? One punch.'] },
  quake: { motif: 'quake', spark: '✕', kill: [
    ['Thế giới rung chuyển theo nắm tay ta.', 'The world shakes at my fist.'],
    ['Đụng tới gia đình ta là đụng tới biển cả.', 'Touch my family, face the sea.'],
    ['Thời đại này vẫn còn là của ta.', 'This era is still mine.'],
  ], tower: ['Một cơn chấn động, một đống gạch vụn.', 'One tremor, one ruin.'],
    beast: ['Đại dương nứt làm đôi.', 'The ocean splits in two.'] },
  dark: { motif: 'dark', spark: '◆', kill: [
    ['Bóng tối nuốt trọn tất cả!', 'Darkness swallows everything!'],
    ['Giấc mơ của ta không có giới hạn!', 'My dreams have no limits!'],
    ['Sức mạnh của ngươi giờ là của ta.', 'Your power is mine now.'],
  ], tower: ['Trụ rơi vào hư không.', 'The tower fell into the void.'],
    beast: ['Vực tối đón thêm một con mồi.', 'The abyss takes another.'] },
  king: { motif: 'king', spark: '♛', kill: [
    ['Đuổi theo ta nếu ngươi dám!', 'Chase me, if you dare!'],
    ['Ngai vàng biển cả không dành cho kẻ yếu.', "The sea's throne is no place for the weak."],
    ['Hahaha! Đúng là một trận đáng nhớ!', "Hahaha! Now that's a fight to remember!"],
  ], tower: ['Con đường tới vùng biển cuối đã mở.', 'The road to the final sea is open.'],
    beast: ['Vua của biển không sợ thủy quái.', 'A true king of the sea fears no beast.'] },
};

const S = (persona: keyof typeof P, primary: string, accent: string, glow: string): HeroAnnounceStyle =>
  ({ ...P[persona], primary, accent, glow });

export const HERO_ANNOUNCE: Readonly<Record<FighterId, HeroAnnounceStyle>> = {
  luffy:             S('rubber',  '#d7262e', '#ffd34d', '#ff5a3c'),
  luffy_post_ts:     S('drum',    '#f4f1ff', '#ffe066', '#c9b8ff'),
  zoro:              S('blades',  '#1e8f4e', '#e9f7d0', '#56f08f'),
  zoro_pre_ts:       S('blades',  '#2f9c5c', '#fff1c4', '#7dffb0'),
  sanji:             S('kick',    '#1b2b5c', '#ffb02e', '#ff7a1a'),
  sanji_pre_ts:      S('kick',    '#203a74', '#ffd16b', '#ff9a3c'),
  nami_pre_ts:       S('storm',   '#f07b1d', '#8fd8ff', '#ffb45c'),
  nami_storm:        S('storm',   '#e8681a', '#7fe3ff', '#59c6ff'),
  usopp_sogeking:    S('mask',    '#c9413a', '#fff3c1', '#ffd166'),
  usopp_snipe:       S('sniper',  '#7a5a2a', '#ffe08a', '#ffb347'),
  chopper_pre_ts:    S('antler',  '#ff7fb2', '#5aa7ff', '#ff9ccc'),
  chopper_monster:   S('monster', '#a8503a', '#ffb8d6', '#ff6f9c'),
  robin_pre_ts:      S('flower',  '#6a3fa0', '#ffc6e6', '#d58cff'),
  robin_bloom:       S('flower',  '#5a2f8f', '#ff9fd2', '#c070ff'),
  franky_pre_ts:     S('cyborg',  '#1f7fd1', '#ffe24d', '#4ad7ff'),
  franky_cyborg:     S('cyborg',  '#1a6ac0', '#ff5a7a', '#53e1ff'),
  brook_pre_ts:      S('music',   '#2a2340', '#e7e2ff', '#9ab8ff'),
  brook_soul:        S('music',   '#1c1a33', '#bff1ff', '#7fe0ff'),
  jinbe_tide:        S('water',   '#0e5fa8', '#bdf3ff', '#2fd2ff'),
  boa_empress:       S('love',    '#c2185b', '#ffd1e8', '#ff5aa8'),
  smoker_white:      S('smoke',   '#9aa6b3', '#ffffff', '#d9e6f2'),
  law_surgeon:       S('room',    '#14425e', '#ffe45c', '#5fd0ff'),
  ace_flame:         S('flame',   '#e2481b', '#ffd15c', '#ff6a1a'),
  enel_god:          S('thunder', '#3a5bd6', '#fff36b', '#9fd8ff'),
  magellan_venom:    S('venom',   '#5d2a8a', '#b6ff5c', '#a85cff'),
  marco_phoenix:     S('phoenix', '#1a8fd6', '#ffe27a', '#4ff0ff'),
  doflamingo_string: S('strings', '#d0347a', '#ffe3ef', '#ff6fb5'),
  kizaru_light:      S('light',   '#d9a300', '#fffbe0', '#fff176'),
  akainu_magma:      S('magma',   '#a3140f', '#ff9a2e', '#ff4a1a'),
  aokiji_frost:      S('ice',     '#2f7fbf', '#e8fbff', '#8fe6ff'),
  katakuri_mochi:    S('mochi',   '#7a2b3f', '#ffe9f0', '#ff8fa8'),
  fujitora_gravity:  S('gravity', '#4b2d7f', '#ff9de0', '#b07dff'),
  kaido:             S('dragon',  '#3d4fb8', '#ffd36b', '#7a9cff'),
  bigmom_soul:       S('soul',    '#d2386f', '#ffe36b', '#ff86b4'),
  lucci_cp0:         S('claw',    '#2a2a2e', '#ffcf5a', '#ffa83a'),
  loki_elbaf:        S('rune',    '#5b3b1d', '#9ff3ff', '#57d8ff'),
  sengoku_buddha:    S('halo',    '#c8901c', '#fff4c8', '#ffd35a'),
  shanks_crimson:    S('haki',    '#a8121e', '#1a0b10', '#ff3a4a'),
  garp_fist:         S('fist',    '#2b5fb0', '#ffe9a8', '#77b8ff'),
  whitebeard_quake:  S('quake',   '#e8e6dc', '#ffcf3a', '#d6f2ff'),
  blackbeard_dark:   S('dark',    '#1a0f26', '#a066ff', '#7a3cff'),
  rayleigh_dark:     S('silver',  '#6f7c8a', '#e9f3ff', '#c7dcff'),
  roger_king:        S('king',    '#8a1b1b', '#ffd24a', '#ffb02e'),
};

export function getHeroAnnounce(id?: FighterId | null): HeroAnnounceStyle | null {
  return (id && HERO_ANNOUNCE[id]) || null;
}

/** Deterministic, stable pick from the event id so every client shows the same line. */
export function hashEventId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function pickHeroLine(style: HeroAnnounceStyle, ev: MobaEventNetPayload, en: boolean): string {
  const lines: readonly Line[] = ev.kind === 'hero_kill' ? style.kill
    : ev.kind === 'tower_destroyed' ? [style.tower]
    : ev.kind === 'monster_slain' ? [style.beast] : [];
  if (!lines.length) return '';
  const text = lines[hashEventId(ev.id) % lines.length][en ? 1 : 0];
  return isOriginalHeroEdition() ? sanitizeOriginalIpText(text, en ? 'en' : 'vi') : text;
}

/** Escalation tier 1..5 for a hero kill (5 = five-kill rampage). */
export function killTier(ev: MobaEventNetPayload): number {
  const multi = Math.min(5, Math.max(1, ev.multiKill || 1));
  const streak = ev.killStreak ?? 0;
  const streakTier = streak >= 8 ? 4 : streak >= 5 ? 3 : streak >= 3 ? 2 : 1;
  return Math.max(multi >= 2 ? multi : 1, ev.teamWipe ? 5 : 1, streakTier, ev.isFirstBlood || ev.isShutdown ? 2 : 1);
}

/** Kill streak ladder (kills without dying). */
export function streakHeadline(streak: number, en: boolean): string | null {
  if (streak >= 9) return en ? 'Legendary!' : 'Huyền Thoại!';
  if (streak === 8) return en ? 'Godlike!' : 'Thần Thánh!';
  if (streak === 7) return en ? 'Dominating!' : 'Thống Trị!';
  if (streak === 6) return en ? 'Mega Kill!' : 'Mega Kill!';
  if (streak === 5) return en ? 'Unstoppable!' : 'Không Thể Cản Phá!';
  if (streak === 4) return en ? 'Rampage!' : 'Cuồng Sát!';
  if (streak === 3) return en ? 'Killing Spree!' : 'Chuỗi Hạ Gục!';
  return null;
}

/** Headline for special kills. Priority: Penta > Ace (team wipe) > Quadra > Triple > Double > First Blood > Shutdown > streak. Null → caller's default. */
export function tierHeadline(ev: MobaEventNetPayload, en: boolean): string | null {
  const multi = Math.min(5, Math.max(1, ev.multiKill || 1));
  if (multi >= 5) return 'Penta Kill!';
  if (ev.teamWipe) return en ? 'Ace! Team Wiped!' : 'Quét Sạch!';
  if (multi === 4) return 'Quadra Kill!';
  if (multi === 3) return 'Triple Kill!';
  if (multi === 2) return 'Double Kill!';
  if (ev.isFirstBlood) return en ? 'First Blood!' : 'Chiến Công Đầu!';
  if (ev.isShutdown) return en ? 'Shutdown!' : 'Chặn Đứng Chuỗi!';
  return streakHeadline(ev.killStreak ?? 0, en);
}
