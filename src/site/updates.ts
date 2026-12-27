import type { Lang } from './data';

/** What changed in the game, newest first. Only things players can see, and only once they are live. */
export interface Update {
  date: string;
  title: Record<Lang, string>;
  points: Record<Lang, readonly string[]>;
}

export const UPDATES: readonly Update[] = [
  {
    date: '2026-12-27',
    title: { vi: 'Vòng quay tướng, sự kiện theo tuần và màn kết trận mới', en: 'Hero wheels, weekly events and a new end of match' },
    points: {
      vi: [
        'Năm vòng quay tướng: một vòng kim cương chỉ có tướng S và SS, bốn vòng quay bằng vàng. Tỉ lệ ghi ngay cạnh vòng quay, quay nhiều thì cơ hội tăng dần.',
        'Sự kiện đổi vào mỗi sáng thứ Hai: ba tướng sao chơi miễn phí cả tuần, Vỏ Sao đổi lấy vàng, kim cương và vé quay.',
        'Giờ Vàng 19:00 đến 22:00 và Cuối Tuần Kho Báu.',
        'Xong trận đầu được chọn Nami, Usopp hoặc Franky.',
        'Rương hạng: một rương theo hạng cao nhất trong tháng, bảy rương theo mốc sao.',
        'Màn thắng và thua chiếu lần lượt: kết quả, sao hạng, người hay nhất trận, rồi bảng sát thương của cả hai đội.',
        'Phòng chọn tướng 5v5 mới: ai cũng chọn đường của mình, oẳn tù tì để giành lượt chọn trước, tướng đang chọn đứng giữa hai đội.',
        'Rớt mạng hay lỡ đóng trang giữa trận thì mở lại là về đúng trận.',
        'Tướng đỡ đòn có bộ đồ riêng và chiêu khiêu khích, giúp giữ địch cho đồng đội.',
        'Shanks: chim ưng đỏ bay theo chiêu cuối. Zoro: các nhát chém lớn hơn.',
        'Chiêu Q và E ra theo hướng tướng đang chạy.',
      ],
      en: [
        'Five hero wheels: a diamond wheel with S and SS heroes only, and four that take gold. The odds stand next to the wheel, and your luck grows with every spin.',
        'A new event every Monday: three star heroes are free all week, and Star Shells buy gold, diamonds and spin tickets.',
        'Golden hours from 19:00 to 22:00 Vietnam time, and the Treasure Weekend.',
        'Pick Nami, Usopp or Franky after your first match.',
        'Rank chests: one a month for your best rank, seven more along the star road.',
        'Victory and defeat now play in order: the result, your rank stars, the best player, then the damage table of both teams.',
        'A new 5v5 draft: everybody calls a lane, rock paper scissors decides who picks first, and the chosen hero stands between the teams.',
        'Lose the connection or close the page in a match, open it again and you are back in.',
        'Tanks have their own items and a taunt that holds enemies for the team.',
        'Shanks: a red hawk flies with his ultimate. Zoro: wider slashes.',
        'Q and E now go where your hero is running.',
      ],
    },
  },
  {
    date: '2026-12-27',
    title: { vi: 'Đòn kết hợp ba tướng và giọng nói cho từng tướng', en: 'Joint ultimates and a voice for every hero' },
    points: {
      vi: [
        'Ba tướng từ cấp 10, đủ nộ, đứng gần nhau và cùng bấm T: ba chiêu ba màu nhập lại thành một đòn.',
        `Bộ giọng mới cho cả 43 tướng, mỗi chiêu một câu.`,
        'Chiêu cuối R rộng hơn. Chiêu vẽ trúng ai là người đó mất máu ngay.',
      ],
      en: [
        'Three heroes from level 10 with full rage stand close and all press T: three moves in three colours merge into one blow.',
        'New voices for all 43 heroes, with a line for every move.',
        'Wider R ultimates. Whoever a move is drawn on takes the damage at once.',
      ],
    },
  },
  {
    date: '2026-12-26',
    title: { vi: 'Q và E bấm tiếp thành chuỗi', en: 'Q and E chain into more' },
    points: {
      vi: [
        'Trong 5v5, bấm lại Q hoặc E để ra đòn nối tiếp: lướt, giật về chỗ cũ, đỡ đòn, chém xuyên qua địch. Mỗi tướng một kiểu.',
        'Vẽ lại toàn bộ hiệu ứng Q, E, R của 43 tướng.',
        'Người hạ gục nhiều và ăn lính nhiều mạnh lên rõ hơn trong trận.',
      ],
      en: [
        'In the 5v5, press Q or E again for a follow-up: a dash, a snap back, a parry, a cut straight through the enemy. Every hero has their own.',
        'All Q, E and R effects of the 43 heroes were drawn again.',
        'Players with more takedowns and more farm grow stronger during the match.',
      ],
    },
  },
  {
    date: '2026-12-25',
    title: { vi: 'Bản đồ 5v5 lớn hơn, có 36 bụi cỏ', en: 'A bigger 5v5 map with 36 bushes' },
    points: {
      vi: [
        'Mỗi đường thêm một trụ, mỗi đội có mười trụ.',
        '36 bụi cỏ để nấp. Đứng yên trong bụi thì nhìn xa hơn.',
        'Mỗi chiêu R có phần hai: bấm lại để truy kích, kích nổ hoặc chém thêm.',
        'Kraken và Hải Vương tiến hóa theo thời gian trận, đội hạ được Kraken có lính Kraken đẩy đường.',
      ],
      en: [
        'One more tower on every lane, ten for each team.',
        '36 bushes to hide in. Wait in one and you see further.',
        'Every R has a second part: press again to chase, detonate or strike once more.',
        'The Kraken and the Sea King evolve during the match, and the team that beats the Kraken gets kraken minions.',
      ],
    },
  },
];
