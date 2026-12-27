// Công khai là bot: mọi tên đều mang tiền tố [BOT] để người chơi không nhầm với người thật.

interface BotPersona {
  name: string;
  /** Câu mở đầu khi đề xuất tàu. */
  propose: string;
  greet: string;
  thanks: string;
  gg: string;
  chatter: readonly string[];
}

const PERSONAS: Record<string, BotPersona> = {
  luffy: {
    name: 'Luffy',
    propose: 'Đi chiếc này đi, nhìn ngầu lắm!',
    greet: 'Yo! Đánh xong đi ăn thịt nhé!',
    thanks: 'Shishishi! Không có gì!',
    gg: 'Vui quá! Làm ván nữa đi!',
    chatter: ['Ta sẽ làm Vua Hải Tặc!', 'Cứ xông lên thôi!', 'Ai có thịt không?'],
  },
  zoro: {
    name: 'Zoro',
    propose: 'Chiếc này được. Đừng để tôi cầm lái.',
    greet: 'Ừ. Đừng vướng chân tôi.',
    thanks: 'Chuyện nhỏ.',
    gg: 'Tạm được. Tôi đi tập kiếm đây.',
    chatter: ['Tôi không lạc đường. Đường tự đổi.', 'Chém là xong.', 'Cứ để tên mạnh nhất cho tôi.'],
  },
  sanji: {
    name: 'Sanji',
    propose: 'Chiếc này có bếp ổn, chọn nó đi.',
    greet: 'Chào! Đánh xong tôi nấu cho một bữa.',
    thanks: 'Có gì đâu, bạn đồng hành mà.',
    gg: 'Đẹp đấy. Vào bếp thôi.',
    chatter: ['Đầu bếp không dùng tay để đánh.', 'Nhớ ăn uống trước khi chiến.', 'Để tôi lo cánh sau.'],
  },
  law_surgeon: {
    name: 'Law',
    propose: 'Tôi đề xuất chiếc này. Hợp chiến thuật.',
    greet: 'Chào. Làm theo kế hoạch.',
    thanks: 'Không cần cảm ơn.',
    gg: 'Ca mổ kết thúc.',
    chatter: ['Giữ vị trí, đừng lao một mình.', 'Room.', 'Kế hoạch lúc nào cũng quan trọng.'],
  },
  kaido: {
    name: 'Kaido',
    propose: 'Lấy chiếc to nhất, mạnh nhất!',
    greet: 'Worororo! Đứa nào muốn đấu?',
    thanks: 'Hừ. Đừng làm ta chán.',
    gg: 'Worororo! Trận khá đấy.',
    chatter: ['Rượu đâu?', 'Kẻ mạnh mới đáng nói chuyện.', 'Ra đòn hết sức đi!'],
  },
  shanks_crimson: {
    name: 'Shanks',
    propose: 'Chiếc này ổn đấy, đi thôi.',
    greet: 'Chào cậu. Cứ bình tĩnh mà đánh.',
    thanks: 'Bạn bè cả mà.',
    gg: 'Trận hay. Mở tiệc thôi!',
    chatter: ['Đừng đụng vào bạn của tôi.', 'Haki giữ vững nhé.', 'Thời đại mới đang tới.'],
  },
  kizaru_light: {
    name: 'Kizaru',
    propose: 'Chiếc này~ đi cho nhanh nhỉ~',
    greet: 'Ồ~ chào nhé~',
    thanks: 'Đáng sợ ghê~',
    gg: 'Xong rồi à~ nhanh quá~',
    chatter: ['Tốc độ ánh sáng đấy~', 'Phiền phức thật đấy~', 'Để xem nào~'],
  },
  akainu_magma: {
    name: 'Akainu',
    propose: 'Chiếc này. Không bàn thêm.',
    greet: 'Tập trung. Không được lơ là.',
    thanks: 'Làm nhiệm vụ thôi.',
    gg: 'Công lý đã thực thi.',
    chatter: ['Công lý tuyệt đối.', 'Không khoan nhượng.', 'Giữ đội hình.'],
  },
  loki_elbaf: {
    name: 'Loki',
    propose: 'Con tàu này xứng với hoàng tử Elbaf.',
    greet: 'Người tí hon, theo kịp ta nhé!',
    thanks: 'Biết ơn là phải.',
    gg: 'Elbaf sẽ nhớ trận này.',
    chatter: ['Ragnir đang đói.', 'Chiến đi!', 'Kẻ nhỏ bé cũng có gan đấy.'],
  },
  garp_fist: {
    name: 'Garp',
    propose: 'Lấy chiếc này, ông đảm bảo!',
    greet: 'Bwahaha! Cố lên mấy đứa!',
    thanks: 'Bwahaha, có gì đâu!',
    gg: 'Bwahaha! Đi ăn bánh gạo thôi!',
    chatter: ['Nắm đấm tình thương đây!', 'Trẻ bây giờ yếu quá.', 'Ông còn sung lắm.'],
  },
  roger_king: {
    name: 'Roger',
    propose: 'Ra khơi bằng chiếc này!',
    greet: 'Chào! Phiêu lưu thôi!',
    thanks: 'Wahaha, đồng đội mà!',
    gg: 'Wahaha! Chuyến đi tuyệt vời!',
    chatter: ['Kho báu đang chờ.', 'Đừng quay lưng trước kẻ địch.', 'Cứ vui là được!'],
  },
};

/** Tướng bot được phép chọn: chỉ những tướng có cá tính riêng. */
export const BOT_FIGHTER_IDS: ReadonlySet<string> = new Set(Object.keys(PERSONAS));

function getPersona(fighterId: string): BotPersona {
  return PERSONAS[fighterId] ?? PERSONAS.luffy;
}

export function getBotDisplayName(fighterId: string): string {
  return `[BOT] ${getPersona(fighterId).name}`;
}

export function getBotShipProposal(fighterId: string, shipName: string): string {
  return `${getPersona(fighterId).propose} (${shipName})`;
}

/** Câu bot đáp lại tin nhắn của người chơi cùng đội. */
export function getBotReply(fighterId: string, humanText: string, turn: number): string {
  const persona = getPersona(fighterId);
  // Tách thành từ để "hi" không khớp nhầm trong "nhiều"; \b không dùng được với chữ có dấu.
  const words = new Set(humanText.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  const has = (...keys: string[]) => keys.some((key) => words.has(key));
  if (has('hi', 'hello', 'chào', 'yo', 'alo')) return persona.greet;
  if (has('cảm', 'thanks', 'thank', 'tks')) return persona.thanks;
  if (has('gg', 'wp', 'bye')) return persona.gg;
  return persona.chatter[turn % persona.chatter.length];
}
