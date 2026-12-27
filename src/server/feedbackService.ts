import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Ratings and suggestions from the website. The team reads all of them; only approved ones are shown, word for word. */
export const FEEDBACK_TOPICS = ['match', 'hero', 'effects', 'interface', 'lag', 'shop', 'other'] as const;
export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number];
export type FeedbackStatus = 'new' | 'shown' | 'hidden';

export interface FeedbackRecord {
  id: string;
  at: string;
  /** 1 to 5. */
  stars: number;
  topic: FeedbackTopic;
  text: string;
  /** The name to show under it, if the writer gave one. */
  name: string;
  /** For an answer. Never shown on the website. */
  contact: string;
  lang: 'vi' | 'en';
  uid: string | null;
  ipHash: string;
  status: FeedbackStatus;
}

const DIR = path.resolve(process.env.GRANDLINE_DATA_DIR || path.join(process.cwd(), '.data'));
const FILE = path.join(DIR, 'feedback.json');
const MAX_RECORDS = 5_000;
/** An average of a handful of votes says nothing, so none is shown before this many. */
export const MIN_RATINGS_FOR_AVERAGE = 10;

let records: FeedbackRecord[] | null = null;
let writing: Promise<void> = Promise.resolve();

function all(): FeedbackRecord[] {
  if (!records) {
    try {
      records = JSON.parse(fs.readFileSync(FILE, 'utf8')) as FeedbackRecord[];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      records = [];
    }
  }
  return records;
}

function save(): Promise<void> {
  const text = JSON.stringify(all());
  writing = writing.catch(() => {}).then(async () => {
    await fs.promises.mkdir(DIR, { recursive: true });
    await fs.promises.writeFile(`${FILE}.tmp`, text, 'utf8');
    await fs.promises.rename(`${FILE}.tmp`, FILE);
  });
  return writing;
}

/** One line of text without control characters. */
const line = (raw: unknown, max: number) =>
  typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, max) : '';
const lines = (raw: unknown, max: number) =>
  typeof raw === 'string' ? raw.split(/\r?\n/).map((l) => line(l, max)).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '';

export async function addFeedback(body: unknown, from: { uid: string | null; ipHash: string }): Promise<void> {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const stars = Number(b.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error('Bạn chưa chọn số sao.');
  const text = lines(b.text, 1_200);
  if (text.length < 10) throw new Error('Viết giúp mình ít nhất 10 ký tự nhé.');
  const list = all();
  const recent = list.filter((r) => r.ipHash === from.ipHash && Date.parse(r.at) > Date.now() - 86_400_000);
  if (recent.length >= 5) throw new Error('Hôm nay bạn đã gửi 5 góp ý. Mai gửi tiếp nhé.');
  if (recent.some((r) => r.text === text)) throw new Error('Góp ý này đã được gửi rồi.');
  list.push({
    id: crypto.randomUUID().slice(0, 13),
    at: new Date().toISOString(),
    stars,
    topic: FEEDBACK_TOPICS.find((t) => t === b.topic) ?? 'other',
    text,
    name: line(b.name, 24),
    contact: line(b.contact, 80),
    lang: b.lang === 'en' ? 'en' : 'vi',
    uid: from.uid,
    ipHash: from.ipHash,
    status: 'new',
  });
  // The oldest hidden ones make room first.
  while (list.length > MAX_RECORDS) list.splice(Math.max(0, list.findIndex((r) => r.status === 'hidden')), 1);
  await save();
}

export interface PublicReview { stars: number; text: string; name: string; at: string; lang: 'vi' | 'en' }

/** The average counts every rating that came in, not only the ones on show. */
export function publicReviews(): { reviews: PublicReview[]; count: number; average: number | null } {
  const list = all();
  return {
    reviews: list.filter((r) => r.status === 'shown').slice(-12).reverse()
      .map(({ stars, text, name, at, lang }) => ({ stars, text, name, at, lang })),
    count: list.length,
    average: list.length >= MIN_RATINGS_FOR_AVERAGE ? Math.round((list.reduce((n, r) => n + r.stars, 0) / list.length) * 10) / 10 : null,
  };
}

export type AdminFeedback = Omit<FeedbackRecord, 'ipHash'>;
export const listFeedback = (): AdminFeedback[] => [...all()].reverse().map(({ ipHash: _hidden, ...rest }) => rest);

export async function setFeedbackStatus(id: string, status: unknown): Promise<void> {
  const record = all().find((r) => r.id === id);
  if (!record) throw new Error('Không tìm thấy góp ý này.');
  if (status !== 'new' && status !== 'shown' && status !== 'hidden') throw new Error('Trạng thái không hợp lệ.');
  record.status = status;
  await save();
}
