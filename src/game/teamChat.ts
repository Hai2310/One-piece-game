/** Team chat of the running 5v5: a tiny store the HUD subscribes to on its own, apart from the 20 Hz HUD state. */
import { BotChatter, createBotChat, type BotTalker } from '../../shared/botChat';
import type { MobaChatMessage, MobaEventNetPayload, MobaPingType } from '../../shared/protocol';

const KEEP = 40;
let messages: readonly MobaChatMessage[] = [];
const listeners = new Set<() => void>();
const publish = (next: readonly MobaChatMessage[]): void => {
  messages = next;
  listeners.forEach((l) => l());
};

export const teamChat = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: (): readonly MobaChatMessage[] => messages,
  push(message: MobaChatMessage): void {
    if (messages.some((m) => m.id === message.id)) return;
    publish([...messages.slice(1 - KEEP), message]);
  },
  clear(): void {
    if (messages.length) publish([]);
  },
};

/** The same bot talk for the offline 5v5, where no server speaks for the team mates. */
export class LocalTeamChat {
  private readonly chatter = new BotChatter();
  private readonly memory = createBotChat(Date.now());
  private seq = 0;
  private nextLookMs = 0;

  constructor(
    private readonly me: { uid: string; username: string },
    private readonly team: 1 | 2,
    private readonly mates: readonly (BotTalker & { username: string })[]
  ) {
    teamChat.clear();
    this.chatter.matchStart(this.memory, mates, Date.now());
  }

  private post(who: { uid: string; username: string }, text: string, textEn?: string): void {
    teamChat.push({ id: `local_${++this.seq}`, senderUid: who.uid, senderName: who.username, team: this.team, text, textEn, createdAtMs: Date.now() });
  }

  say(raw: string): void {
    const text = raw.replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!text) return;
    this.post(this.me, text);
    this.chatter.answer(this.memory, this.mates, text, Date.now());
  }

  event(ev: MobaEventNetPayload): void {
    const boss = ev.detailKey === 'kraken' || ev.detailKey === 'sea_king';
    this.chatter.matchEvent(this.memory, this.mates, { ...ev, mine: ev.team === this.team, boss }, Date.now());
  }

  ping(type: MobaPingType): void {
    this.chatter.ping(this.memory, this.mates, type, Date.now());
  }

  update(nowMs: number): void {
    if (nowMs < this.nextLookMs) return;
    this.nextLookMs = nowMs + 400;
    for (const line of this.chatter.due(this.memory, nowMs)) {
      const who = this.mates.find((m) => m.uid === line.uid);
      if (who) this.post(who, line.text, line.textEn);
    }
  }
}
