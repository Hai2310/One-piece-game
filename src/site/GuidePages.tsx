import { MOBA_ITEMS_CATALOG, MOBA_MAP_CONFIG, MOBA_SUMMONER_SPELLS, MOBA_SUMMONER_SPELL_MAP } from '../../shared/combatConstants';
import { DRAFT_LANES, type DraftLane } from '../../shared/draftLanes';
import type { FighterId } from '../../shared/economyCatalog';
import { LUCK, SPIN_WHEELS, TEN_SPINS_PAY, WHEEL_IDS, chanceText, luckChance, luckWithin, wheelSlices } from '../../shared/heroSpin';
import { LOSS_SHARDS_BY_MODE, RANKED_TIERS, SHARDS_PER_STAR, getRankedTierTitle } from '../../shared/rankedLadder';
import { COMEBACK, SEA_TRACK, currentSeaEvent, seaOffers } from '../../shared/seaEvents';
import { textOf, type PageSpec, type T } from './Layout';
import { PATHS, SITE_NAME, media, type Lang } from './data';
import { Face, FirstMonth, Hours, LastCall, MapChart, WeekPlan, mapFacts, num, percent, EventTicket } from './parts';
import { UPDATES } from './updates';

const LANE_HEROES: Record<DraftLane, readonly FighterId[]> = {
  top: ['franky_cyborg', 'smoker_white', 'jinbe_tide'],
  jungle: ['zoro_pre_ts', 'brook_soul', 'lucci_cp0'],
  mid: ['nami_storm', 'enel_god', 'aokiji_frost'],
  bot: ['usopp_snipe', 'ace_flame', 'kizaru_light'],
  roam: ['robin_bloom', 'marco_phoenix', 'magellan_venom'],
};
const KEYS = (t: T): [string[], string][] => [
  [['W', 'A', 'S', 'D'], t('Di chuyển', 'Move')],
  [[t('Chuột trái', 'Left mouse')], t('Đánh thường', 'Attack')],
  [[t('Chuột phải', 'Right mouse')], t('Đòn nặng', 'Heavy attack')],
  [['Q', 'E'], t('Hai chiêu chính. Bấm lại để ra đòn nối tiếp', 'Your two skills. Press again for the follow-up')],
  [['R'], t('Chiêu cuối. Chuột chọn chỗ đánh', 'Ultimate, aimed with the mouse')],
  [['1', '–', '5'], t('Đổi dạng biến hình', 'Change form')],
  [['U'], t('Thức tỉnh khi đầy nộ', 'Awaken at full rage')],
  [['Shift'], t('Lướt', 'Dash')],
  [['Space'], t('Nhảy', 'Jump')],
  [['C'], t('Đỡ đòn', 'Guard')],
  [['F'], t('Phép bổ trợ', 'Spell')],
  [['B'], t('Về nhà', 'Return to base')],
  [['P'], t('Mua trang bị', 'Item shop')],
  [['T'], t('Gọi đòn kết hợp', 'Call the joint ultimate')],
  [['Tab'], t('Bảng điểm', 'Scoreboard')],
];

export function guidePage(lang: Lang): PageSpec {
  const t = textOf(lang);
  const outer = MOBA_MAP_CONFIG.towers.outer;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const times = [
    ['0:00', t('Bạn có 500 vàng. Bấm P mua món đầu tiên rồi ra đường.', 'You start with 500 gold. Press P, buy your first item and walk to your lane.')],
    ['0:30', t('12 bãi quái rừng mở. Người đi rừng bắt đầu từ Gấu hoặc Cá Voi.', '12 jungle camps open. The jungler starts at the Bear or the Whale.')],
    ['2:00', t('Hải Vương trồi lên ở nhánh sông phía dưới.', 'The Sea King surfaces in the lower river.')],
    ['8:00', t('Kraken xuất hiện ở nhánh sông phía trên. Từ lúc này được bầu đầu hàng.', 'The Kraken appears in the upper river. Teams may now vote to surrender.')],
    ['10:00', t('Hai quái biển tiến hóa, trụ bắt đầu mòn dần.', 'Both sea monsters evolve and towers slowly wear down.')],
    ['16:00', t('Chỉ còn Kraken cuối. Đội thắng nó thường khép trận.', 'Only the last Kraken is left. Whoever beats it usually ends the match.')],
  ];
  return {
    lang, path: PATHS.guide, nav: 'guide', crumbName: t('Hướng dẫn 5v5', '5v5 guide'),
    title: t(`Hướng dẫn chơi 5v5: vị trí, phím, mốc giờ | ${SITE_NAME}`, `5v5 guide: lanes, keys and timings | ${SITE_NAME}`),
    description: t(
      'Cách chơi 5v5 One Piece trong Grand Battle Grounds: bản đồ ba đường, năm vị trí, phím bấm, mốc giờ Kraken và Hải Vương, phép bổ trợ, trang bị và cách lên hạng.',
      'How to play the One Piece 5v5 in Grand Battle Grounds: the three-lane map, five positions, keys, Kraken and Sea King timings, spells, items and ranks.',
    ),
    children: (
      <>
        <section className="wrap page-head">
          <h1>{t('Hướng dẫn chơi 5v5', 'How to play the 5v5')}</h1>
          <p className="lead">{t('Mười người, hai nhà chính, khoảng 20 đến 30 phút một trận. Đọc hết trang này mất năm phút.', 'Ten players, two main bases, about 20 to 30 minutes a match. This page takes five minutes to read.')}</p>
        </section>

        <section className="wrap field-in guide-map">
          <MapChart t={t} />
          <ol className="pins">{mapFacts(t).map((f) => <li key={f.h}><h3>{f.h}</h3><p>{f.p}</p></li>)}</ol>
        </section>

        <section className="wrap">
          <h2>{t('Chọn một trong năm vị trí', 'Pick one of five positions')}</h2>
          <ul className="lanes">
            {DRAFT_LANES.map((l) => (
              <li key={l.id} style={{ ['--c' as string]: l.accent }}>
                <h3>{t(l.vi, l.en)}</h3>
                <p>{t(l.jobVi, l.jobEn)}</p>
                <p className="lanes-spell">{t('Phép hợp', 'Good spell')}: <b>{t(MOBA_SUMMONER_SPELL_MAP[l.spell].nameVi, MOBA_SUMMONER_SPELL_MAP[l.spell].nameEn)}</b></p>
                <div className="faces">{LANE_HEROES[l.id].map((id) => <Face key={id} id={id} lang={lang} />)}</div>
              </li>
            ))}
          </ul>
        </section>

        <section className="wrap">
          <h2>{t('Màn hình trong trận', 'What you see in a match')}</h2>
          <figure className="match">
            <img src={media('match.webp')} width="1280" height="720" loading="lazy" decoding="async" alt={t('Màn hình một trận 5v5: bản đồ nhỏ ở góc trái, tỉ số ở giữa phía trên, bảng hai đội bên phải, hàng chiêu phía dưới', 'A running 5v5 match: small map at the left, score at the top, both teams at the right, skills at the bottom')} />
            <figcaption><ul className="notes">
              <li><b>{t('Góc trên trái', 'Top left')}</b>{t('Bản đồ nhỏ và bốn lệnh gọi đội. Ô bên dưới gợi ý món đồ nên mua tiếp.', 'The small map and four team calls. The box below suggests your next item.')}</li>
              <li><b>{t('Phía trên', 'Top')}</b>{t('Số mạng, số trụ còn lại của hai đội và đồng hồ trận.', 'Kills, towers left on each side and the match clock.')}</li>
              <li><b>{t('Bên phải', 'Right')}</b>{t('Mười người chơi, máu, vàng và chiêu cuối đã sẵn sàng hay chưa.', 'All ten players with health, gold and whether an ultimate is ready.')}</li>
              <li><b>{t('Phía dưới', 'Bottom')}</b>{t('Tám chiêu, phép bổ trợ, cấp và nộ của bạn.', 'Your eight moves, your spell, level and rage.')}</li>
            </ul></figcaption>
          </figure>
        </section>

        <section className="wrap two-col">
          <div>
            <h2>{t('Phím bấm', 'Keys')}</h2>
            <table className="keys"><tbody>
              {KEYS(t).map(([keys, does]) => <tr key={does}><th scope="row">{keys.map((k) => (k === '–' ? <i key={k}>–</i> : <kbd key={k}>{k}</kbd>))}</th><td>{does}</td></tr>)}
            </tbody></table>
          </div>
          <div>
            <h2>{t('Mốc giờ của trận', 'The match clock')}</h2>
            <ol className="clock">{times.map(([at, what]) => <li key={at}><b>{at}</b><p>{what}</p></li>)}</ol>
          </div>
        </section>

        <section className="wrap">
          <h2>{t('Bốn điều giúp trận đầu dễ hơn', 'Four things that make the first match easier')}</h2>
          <ol className="tips">
            <li><h3>{t('Để lính vào trụ trước', 'Let minions reach the tower first')}</h3><p>{t(`Trụ ngoài bắn ${outer.baseDamage} máu một phát, xa ${outer.range} m, và mỗi phát liên tiếp mạnh thêm ${pct(outer.consecutiveBonusPct)}. Lính đứng chắn thì trụ bắn lính.`, `An outer tower hits for ${outer.baseDamage} from ${outer.range} m, and every shot in a row adds ${pct(outer.consecutiveBonusPct)}. With minions in front, it shoots them.`)}</p></li>
            <li><h3>{t('Đánh trúng vùng vàng', 'Hit with the golden zone')}</h3><p>{t('Mỗi chiêu R có một phần tô vàng gây thêm sát thương lên tướng. Có tướng ở cuối tầm, có tướng ở tâm, xem trong trang từng tướng.', 'Every R has a golden part that hurts heroes more. For some it lies at the far end, for others in the centre; each hero page tells you where.')}</p></li>
            <li><h3>{t('Bấm R lần nữa', 'Press R again')}</h3><p>{t('Hầu như chiêu cuối nào cũng có phần hai. Thấy biểu tượng R² sáng lên thì bấm tiếp để truy kích hoặc kích nổ.', 'Almost every ultimate has a second part. When R² lights up, press again to chase or detonate.')}</p></li>
            <li><h3>{t('Tụ lại khi đánh Kraken', 'Gather for the Kraken')}</h3><p>{t('Kraken hất tung cả nhóm. Đi ít nhất ba người, có một tướng đỡ đòn đứng trước.', 'The Kraken throws whole groups into the air. Bring at least three, with a tank in front.')}</p></li>
          </ol>
        </section>

        <section className="wrap two-col">
          <div>
            <h2>{t('Sáu phép bổ trợ', 'Six spells')}</h2>
            <ul className="spells">
              {MOBA_SUMMONER_SPELLS.map((s) => (
                <li key={s.id}><img src={`/assets/spells/${s.id}.webp`} width="56" height="56" alt="" loading="lazy" decoding="async" /><div><h3>{t(s.nameVi, s.nameEn)} <i>{s.cooldownSec}s</i></h3><p>{t(s.descVi, s.descEn)}</p></div></li>
              ))}
            </ul>
          </div>
          <div>
            <h2>{t('Sao và hạng', 'Stars and ranks')}</h2>
            <p>{t(
              `Thắng một trận 5v5 xếp hạng được một sao. Thua mất ${LOSS_SHARDS_BY_MODE.RANKED_3V3} mảnh, mà ${SHARDS_PER_STAR} mảnh mới bằng một sao. Mỗi tháng có một rương theo hạng cao nhất bạn đạt được.`,
              `A ranked 5v5 win is worth one star. A loss takes ${LOSS_SHARDS_BY_MODE.RANKED_3V3} shards, and it takes ${SHARDS_PER_STAR} shards to make a star. Every month there is a chest for the best rank you reached.`,
            )}</p>
            <table className="ranks">
              <thead><tr><th>{t('Hạng', 'Rank')}</th><th>{t('Rương tháng', 'Monthly chest')}</th></tr></thead>
              <tbody>{RANKED_TIERS.map((r) => <tr key={r.id}><th scope="row"><i style={{ background: r.accentHex }} />{getRankedTierTitle(r.id, lang)}</th><td>{num(r.seasonRewardGold, lang)} {t('vàng', 'gold')} + {r.seasonRewardDiamonds} {t('KC', 'diamonds')}</td></tr>)}</tbody>
            </table>
            <h2>{t('Trang bị', 'Items')}</h2>
            <p>{t(
              `Bấm P khi đứng ở nhà để mua. Có ${MOBA_ITEMS_CATALOG.length} món, tối đa sáu món một tướng, và game gợi ý sẵn bộ đồ hợp vai trò. Người đi rừng mua thêm một trong ba món chuyên săn quái.`,
              `Press P at your base to buy. There are ${MOBA_ITEMS_CATALOG.length} items, six to a hero, and the game suggests a set that fits your role. Junglers add one of three hunting tools.`,
            )}</p>
            <div className="items">
              {MOBA_ITEMS_CATALOG.filter((i) => i.cost > 2_600).slice(0, 10).map((i) => <img key={i.id} src={`/assets/moba_items/${i.id}.webp`} width="64" height="64" alt={t(i.nameVi, i.nameEn)} title={t(i.nameVi, i.nameEn)} loading="lazy" decoding="async" />)}
            </div>
          </div>
        </section>
        <LastCall t={t} h={t('Đọc xong rồi, vào thử thôi', 'Enough reading, try it')} />
      </>
    ),
  };
}

export function eventsPage(lang: Lang, now: number): PageSpec {
  const t = textOf(lang);
  const event = currentSeaEvent(now);
  const reward = (r: { gold?: number; diamonds?: number; passXp?: number; tickets?: number; cosmetic?: string }) => [
    r.gold && `${num(r.gold, lang)} ${t('vàng', 'gold')}`, r.diamonds && `${r.diamonds} ${t('kim cương', 'diamonds')}`,
    r.passXp && `${r.passXp} ${t('XP sổ hải trình', 'pass XP')}`, r.tickets && t('1 vé quay tướng S', '1 S hero spin ticket'), r.cosmetic && t('vật kỷ niệm của tuần', 'the keepsake of the week'),
  ].filter(Boolean).join(' + ');
  const share = (wheel: (typeof SPIN_WHEELS)['KC'], pick: (s: ReturnType<typeof wheelSlices>[number]) => boolean) =>
    chanceText(wheelSlices(wheel, [], 0, now).filter(pick).reduce((n, s) => n + s.chance, 0));
  return {
    lang, path: PATHS.events, nav: 'events', crumbName: t('Sự kiện', 'Events'),
    title: t(`Sự kiện tuần, vòng quay tướng, quà | ${SITE_NAME}`, `Weekly events, hero wheels, gifts | ${SITE_NAME}`),
    description: t(
      `Tuần này: ${event.theme.nameVi}. Lịch sự kiện sáu tuần, tướng chơi miễn phí, Giờ Vàng, tỉ lệ từng vòng quay tướng và quà tháng đầu.`,
      `This week: ${event.theme.nameEn}. Six weeks of events, free heroes, golden hours, the odds of every hero wheel and the gifts of your first month.`,
    ),
    children: (
      <>
        <section className="wrap page-head with-ticket">
          <div>
            <h1>{t('Sự kiện và quà', 'Events and gifts')}</h1>
            <p className="lead">{t('Sáng thứ Hai nào cũng có chủ đề mới, đổi lúc 07:00 giờ Việt Nam. Sáu chủ đề xoay vòng.', 'A new theme every Monday at 07:00 Vietnam time. Six themes take turns.')}</p>
          </div>
          <EventTicket now={now} lang={lang} t={t} />
        </section>
        <section className="wrap">
          <h2>{t('Sáu tuần tới', 'The next six weeks')}</h2>
          <WeekPlan now={now} lang={lang} t={t} weeks={6} />
          <Hours now={now} lang={lang} t={t} />
        </section>
        <section className="wrap two-col">
          <div>
            <h2>{t('Gom Vỏ Sao trong tuần', 'Star Shells of the week')}</h2>
            <p>{t('Đánh xong trận nào cũng có Vỏ Sao, đúng chủ đề thì gấp đôi. Chạm mốc là nhận quà, ai cũng có.', 'Every finished match gives Star Shells, twice as many when it fits the theme. Each mark has a gift for everybody.')}</p>
            <table className="ranks"><tbody>{SEA_TRACK.map((s) => <tr key={s.at}><th scope="row">{num(s.at, lang)} {t('vỏ', 'shells')}</th><td>{reward(s)}</td></tr>)}</tbody></table>
          </div>
          <div>
            <h2>{t('Quầy đổi Vỏ Sao', 'The shell shop')}</h2>
            <p>{t('Vỏ kiếm được giữ sang tuần sau. Mỗi món đổi được vài lần một tuần.', 'Shells you keep carry over to the next week. Each offer has a weekly limit.')}</p>
            <table className="ranks"><tbody>{seaOffers(event).map((o) => <tr key={o.id}><th scope="row">{reward(o).replace(/^./, (c) => c.toUpperCase())}</th><td>{num(o.shells, lang)} {t('vỏ', 'shells')}, {t(`${o.limit} lần`, o.limit > 1 ? `${o.limit} times` : 'once')}</td></tr>)}</tbody></table>
          </div>
        </section>
        <section className="wrap">
          <h2>{t('Tỉ lệ của năm vòng quay tướng', 'The odds of the five hero wheels')}</h2>
          <p className="lead">{t(`Quay mười lượt một lần thì trả tiền ${TEN_SPINS_PAY} lượt. Bảng tính cho người chưa có tướng nào trong vòng; số chính xác của bạn hiện ngay cạnh vòng quay.`, `Ten spins at once cost ${TEN_SPINS_PAY}. The table is for a player who owns none of the heroes on the wheel; your own numbers stand next to the wheel in the game.`)}</p>
          <div className="scroll">
            <table className="ranks wheels">
              <thead><tr><th>{t('Vòng', 'Wheel')}</th><th>{t('Một lượt', 'One spin')}</th><th>{t('Trúng một tướng', 'Any hero')}</th><th>{t('Chắc chắn có tướng', 'A hero for certain')}</th></tr></thead>
              <tbody>
                {WHEEL_IDS.map((id) => {
                  const w = SPIN_WHEELS[id];
                  return (
                    <tr key={id}>
                      <th scope="row">{id === 'KC' ? t('Kim cương (S, SS)', 'Diamond (S, SS)') : `${t('Vàng', 'Gold')} ${id}`}</th>
                      <td>{num(w.price, lang)} {w.pays === 'gold' ? t('vàng', 'gold') : t('KC', 'diamonds')}</td>
                      <td>{percent(share(w, (s) => Boolean(s.heroId)), lang)}</td>
                      <td>{id === 'KC' ? t(`lượt ${LUCK.sure}: một tướng SS`, `spin ${LUCK.sure}: an SS hero`) : t(`đủ ${w.points} điểm (mỗi lượt một điểm): tự chọn tướng ${id}`, `${w.points} points, one a spin: pick any ${id} hero`)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <h3 className="sub-h">{t('Vòng kim cương: quay nhiều, cơ hội tăng', 'The diamond wheel: your luck grows')}</h3>
          <div className="scroll">
            <table className="ranks wheels">
              <thead><tr><th>{t('Lượt thứ', 'Spin')}</th>{[1, 26, 30, 40, 50, 60].map((n) => <th key={n}>{n}</th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">{t('Tỉ lệ của riêng lượt đó', 'Chance of that spin alone')}</th>{[1, 26, 30, 40, 50, 60].map((n) => <td key={n}>{percent(chanceText(luckChance(n)), lang)}</td>)}</tr>
                <tr><th scope="row">{t('Đã có tướng tới lượt đó', 'A hero by then')}</th>{[1, 26, 30, 40, 50, 60].map((n) => <td key={n}>{(luckWithin(0, n) * 100).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 })}%</td>)}</tr>
              </tbody>
            </table>
          </div>
        </section>
        <section className="wrap">
          <h2>{t('Tháng đầu của thuyền trưởng mới', 'The first month of a new captain')}</h2>
          <FirstMonth lang={lang} t={t} />
          <p className="after">{t(
            `Vắng ${COMEBACK.awayDays} ngày rồi quay lại? Bạn được ${num(COMEBACK.gold, lang)} vàng, ${COMEBACK.diamonds} kim cương và gấp đôi Vỏ Sao trong ${COMEBACK.windDays} ngày.`,
            `Back after ${COMEBACK.awayDays} days or more? You get ${num(COMEBACK.gold, lang)} gold, ${COMEBACK.diamonds} diamonds and double Star Shells for ${COMEBACK.windDays} days.`,
          )}</p>
        </section>
        <LastCall t={t} h={t('Vào nhận quà tuần này', 'Collect this week’s gifts')} p={t('Đăng ký mất một phút, tặng 150 kim cương.', 'Signing up takes a minute and gives 150 diamonds.')} />
      </>
    ),
  };
}

export function newsPage(lang: Lang): PageSpec {
  const t = textOf(lang);
  return {
    lang, path: PATHS.news, nav: 'news', crumbName: t('Cập nhật', 'Updates'),
    title: t(`Cập nhật mới nhất của game | ${SITE_NAME}`, `Latest game updates | ${SITE_NAME}`),
    description: t('Những thay đổi mới của Grand Battle Grounds: tướng, chiêu thức, bản đồ 5v5, sự kiện và giao diện, ghi theo ngày.', 'What changed in Grand Battle Grounds: heroes, moves, the 5v5 map, events and interface, day by day.'),
    children: (
      <>
        <section className="wrap page-head">
          <h1>{t('Có gì mới', 'What is new')}</h1>
          <p className="lead">{t('Game được sửa gần như mỗi ngày. Góp ý của người chơi giúp chọn việc làm tiếp theo.', 'The game changes almost every day. What players write helps pick what comes next.')}</p>
        </section>
        <section className="wrap news">
          {UPDATES.map((u) => (
            <article key={u.title.en}>
              <time dateTime={u.date}>{new Date(`${u.date}T00:00:00Z`).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })}</time>
              <div><h2>{u.title[lang]}</h2><ul>{u.points[lang].map((p) => <li key={p}>{p}</li>)}</ul></div>
            </article>
          ))}
        </section>
        <LastCall t={t} h={t('Thấy gì chưa ổn thì viết cho mình', 'Tell us what still feels off')} p={t('Mẫu góp ý nằm ở trang chủ, viết một phút là xong.', 'The feedback form is on the home page and takes a minute.')} />
      </>
    ),
  };
}
