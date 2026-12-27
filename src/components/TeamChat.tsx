import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { splitBotName } from '../../shared/botChat';
import { teamChat } from '../game/teamChat';
import './teamChat.css';

/** A name with the public BOT tag drawn as a small chip in front of it. */
export const PlayerTag: React.FC<{ name: string; bot?: boolean; className?: string }> = ({ name, bot, className }) => {
  const p = splitBotName(name);
  return (
    <span className={`inline-flex min-w-0 max-w-full items-center gap-1 ${className ?? ''}`}>
      {(p.bot || bot) && <span className="tc-bot">BOT</span>}
      <span className="min-w-0 truncate">{p.name}</span>
    </span>
  );
};

const QUICK: readonly (readonly [vi: string, en: string])[] = [
  ['Gom lại đánh boss', 'Group for the boss'],
  ['Cẩn thận bụi', 'Watch the bushes'],
  ['Đẩy đường giữa', 'Push mid'],
  ['Mình về mua đồ', 'Going back to shop'],
];
/** A line stays this long on screen while the box is closed (matches the CSS fade). */
const LINE_MS = 9_000;

interface TeamChatProps {
  localUid: string;
  en: boolean;
  onSend: (text: string) => void;
  /** Hidden while a full-screen panel is open. */
  covered?: boolean;
}

export const TeamChat: React.FC<TeamChatProps> = React.memo(({ localUid, en, onSend, covered = false }) => {
  const messages = useSyncExternalStore(teamChat.subscribe, teamChat.get);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [seen, setSeen] = useState(0);
  const [, wake] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' || e.repeat || covered) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(true);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [covered]);

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (open) {
      setSeen(messages.length);
      list.current?.scrollTo({ top: list.current.scrollHeight });
      return;
    }
    // One more render once the newest line has faded, so it leaves the page as well.
    const last = messages[messages.length - 1];
    if (!last) return;
    const id = window.setTimeout(() => wake((n) => n + 1), Math.max(0, last.createdAtMs + LINE_MS + 100 - Date.now()));
    return () => window.clearTimeout(id);
  }, [messages, open]);

  const send = (line: string) => {
    const clean = line.trim();
    if (clean) onSend(clean);
    setText('');
    setOpen(false);
    input.current?.blur();
  };
  const now = Date.now();
  const shown = open ? messages : messages.filter((m) => now - m.createdAtMs < LINE_MS).slice(-4);
  const unread = !open && messages.length > seen && messages[messages.length - 1]?.senderUid !== localUid;

  return (
    <div className="tc" data-open={open} data-testid="moba-team-chat" hidden={covered}>
      <div ref={list} className="tc-lines" aria-live="polite">
        {open && messages.length === 0 && <p className="tc-empty">{en ? 'Only your team can read this.' : 'Chỉ đội của bạn đọc được.'}</p>}
        {shown.map((m) => (
          <p key={m.id} className="tc-line" data-mine={m.senderUid === localUid} data-testid="moba-team-chat-line">
            <PlayerTag name={m.senderName} className="tc-name" />
            <span className="tc-text">{en && m.textEn ? m.textEn : m.text}</span>
          </p>
        ))}
      </div>
      {open ? (
        <form
          className="tc-form"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <div className="tc-quick">
            {QUICK.map(([vi, english]) => (
              <button key={english} type="button" onClick={() => send(en ? english : vi)}>{en ? english : vi}</button>
            ))}
          </div>
          <div className="tc-row">
            <input
              ref={input}
              value={text}
              maxLength={100}
              data-testid="moba-team-chat-input"
              aria-label={en ? 'Message to your team' : 'Tin nhắn cho đội'}
              placeholder={en ? 'Message your team...' : 'Nhắn cho đội...'}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') setOpen(false);
              }}
            />
            <button type="submit" aria-label={en ? 'Send' : 'Gửi'}><Send /></button>
            <button type="button" aria-label={en ? 'Close chat' : 'Đóng khung chat'} onClick={() => setOpen(false)}><X /></button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          tabIndex={-1}
          className="tc-open"
          data-unread={unread}
          data-testid="moba-team-chat-open"
          onClick={(e) => {
            e.currentTarget.blur();
            setOpen(true);
          }}
        >
          <MessageCircle />
          <span>{en ? 'Team chat' : 'Chat đội'}</span>
          <kbd>Enter</kbd>
        </button>
      )}
    </div>
  );
});
TeamChat.displayName = 'TeamChat';
