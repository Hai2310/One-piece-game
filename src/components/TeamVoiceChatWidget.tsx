import { PlayerTag } from './TeamChat';
import React, { memo, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import {
  teamVoiceChat,
  useTeamVoiceChat,
  type TeamVoicePeerState,
} from '../network/TeamVoiceChatManager';

export interface TeamVoiceChatWidgetProps {
  variant?: 'lobby' | 'compact';
  roomCodeOverride?: string | null;
  language?: 'vi' | 'en';
  forceShow?: boolean;
  className?: string;
}

const VoiceWaveBars: React.FC<{ active: boolean; small?: boolean }> = ({
  active,
  small = false,
}) => (
  <span
    aria-hidden="true"
    className={`inline-flex items-end gap-[2px] shrink-0 ${small ? 'h-2.5' : 'h-3'}`}
  >
    <span
      className={`w-[2px] rounded-full transition-all duration-150 ${
        active ? 'h-full bg-emerald-300 animate-pulse' : 'h-1 bg-emerald-400/50'
      }`}
    />
    <span
      className={`w-[2px] rounded-full transition-all duration-150 ${
        active ? 'h-[70%] bg-emerald-400 animate-pulse' : 'h-1.5 bg-emerald-400/50'
      }`}
    />
    <span
      className={`w-[2px] rounded-full transition-all duration-150 ${
        active ? 'h-[90%] bg-emerald-200 animate-pulse' : 'h-1 bg-emerald-400/50'
      }`}
    />
  </span>
);

export const TeamVoiceChatWidget: React.FC<TeamVoiceChatWidgetProps> = memo(
  function TeamVoiceChatWidget({
    variant = 'lobby',
    roomCodeOverride,
    language,
    forceShow = false,
    className = '',
  }) {
    const snap = useTeamVoiceChat();
    const { isEn: i18nIsEn } = useI18n();
    const isEn = language ? language === 'en' : i18nIsEn;

    const [popoverOpen, setPopoverOpen] = useState(false);
    const compactRootRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (!popoverOpen) return;
      const handleOutsidePointer = (ev: MouseEvent) => {
        if (
          compactRootRef.current &&
          ev.target instanceof Node &&
          !compactRootRef.current.contains(ev.target)
        ) {
          setPopoverOpen(false);
        }
      };
      const handleKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          setPopoverOpen(false);
        }
      };
      window.addEventListener('mousedown', handleOutsidePointer);
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('mousedown', handleOutsidePointer);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [popoverOpen]);

    useEffect(() => {
      if (!snap.inCall) {
        setPopoverOpen(false);
      }
    }, [snap.inCall]);

    if (!forceShow && !snap.eligible && !snap.inCall) {
      return null;
    }

    const effectiveRoomCode = (roomCodeOverride ?? snap.roomCode ?? '').trim() || undefined;
    const toggleHotkey = snap.toggleMicHotkeyLabel || 'Alt+M';
    const pttKey = snap.pttKeyLabel || 'N';
    const peersInCall = snap.peers.filter((p: TeamVoicePeerState) => p.inCall);
    const activeInCallCount = (snap.inCall ? 1 : 0) + peersInCall.length;
    const speakingPeers = peersInCall.filter(
      (p: TeamVoicePeerState) => p.speaking && !p.muted && !p.locallyMuted
    );
    const isLocalActivelyTransmitting =
      snap.inCall &&
      !snap.micMuted &&
      (snap.localSpeaking || (snap.talkMode === 'push_to_talk' && snap.pttKeyHeld));
    const errorMessage = isEn
      ? snap.errorEn ?? snap.errorVi
      : snap.errorVi ?? snap.errorEn;

    const handleJoinClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      void teamVoiceChat.joinCall(effectiveRoomCode);
    };

    const handleLeaveClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      setPopoverOpen(false);
      teamVoiceChat.leaveCall();
    };

    const handleToggleMicClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      teamVoiceChat.toggleMic();
    };

    const handleToggleSpeakerClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      teamVoiceChat.toggleSpeakerDeafen();
    };

    // ==================== COMPACT FLOATING COMBAT HUD VARIANT ====================
    if (variant === 'compact') {
      return (
        <div
          ref={compactRootRef}
          data-testid="team-voice-widget-compact"
          className={`relative inline-flex flex-col items-start gap-1 select-none ${className}`}
        >
          {!snap.inCall ? (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-voice-join-btn"
              disabled={snap.connecting}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleJoinClick}
              title={
                isEn
                  ? 'Join live squad voice call (WebRTC microphone)'
                  : 'Bật Call Mic Đội đàm thoại trực tiếp cùng đồng đội'
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-[#070b16]/95 hover:border-emerald-300 hover:bg-[#0c1628]/95 disabled:opacity-65 px-2.5 py-1 text-[10.5px] font-impact uppercase tracking-wider text-emerald-200 shadow-[0_6px_18px_rgba(0,0,0,0.7)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>
                {snap.connecting
                  ? isEn
                    ? 'Connecting...'
                    : 'Đang nối...'
                  : isEn
                    ? 'Team Voice'
                    : 'Call Đội'}
              </span>
              {peersInCall.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/60 bg-emerald-500/20 px-1.5 py-[1px] font-mono-num text-[9px] font-extrabold text-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  <span>{peersInCall.length}</span>
                </span>
              )}
            </button>
          ) : (
            <div className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/65 bg-[#070b16]/95 px-2 py-1 shadow-[0_6px_20px_rgba(0,0,0,0.75)]">
              {/* 1-Click Mic Toggle with Animated Pulsing Emerald Ring */}
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-voice-mic-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleToggleMicClick}
                title={
                  isEn
                    ? `Toggle Microphone [${toggleHotkey}]`
                    : `Bật / Tắt Mic [${toggleHotkey}]`
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-impact uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                  snap.micMuted
                    ? 'border-rose-400/60 bg-rose-950/80 text-rose-200 hover:border-rose-300'
                    : isLocalActivelyTransmitting
                      ? 'border-emerald-300 bg-emerald-950/90 text-emerald-100 ring-2 ring-emerald-400/80 shadow-[0_0_12px_rgba(52,211,153,0.65)]'
                      : 'border-emerald-400/55 bg-[#0b1829] text-emerald-200 hover:border-emerald-300'
                }`}
              >
                {snap.micMuted ? (
                  <MicOff className="w-3 h-3 text-rose-300 shrink-0" />
                ) : (
                  <Mic className="w-3 h-3 text-emerald-300 shrink-0" />
                )}
                <span>
                  {isEn
                    ? `In Call · ${snap.micMuted ? 'Muted' : 'Mic On'} [${toggleHotkey}]`
                    : `Đang Call · ${snap.micMuted ? 'Tắt Mic' : 'Mic Bật'} [${toggleHotkey}]`}
                </span>
                {!snap.micMuted && snap.talkMode === 'push_to_talk' && (
                  <span
                    className={`rounded px-1 py-[1px] font-mono-num text-[8.5px] font-black leading-none ${
                      snap.pttKeyHeld
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-900 border border-emerald-400/40 text-amber-200'
                    }`}
                  >
                    {pttKey}
                  </span>
                )}
                {isLocalActivelyTransmitting && <VoiceWaveBars active small />}
              </button>

              {/* Speaking Teammate Name / Live Count Chip */}
              {speakingPeers.length > 0 ? (
                <span
                  data-testid="hud-voice-speaking-peer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/70 bg-emerald-950/85 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200 whitespace-nowrap"
                >
                  <VoiceWaveBars active small />
                  <PlayerTag name={speakingPeers[0].username} className="max-w-[108px]" />
                  {speakingPeers.length > 1 && (
                    <span className="font-mono-num text-[8.5px] text-emerald-300">
                      +{speakingPeers.length - 1}
                    </span>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700/85 bg-[#0b1222] px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold text-slate-300 whitespace-nowrap">
                  <Users className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                  <span>{activeInCallCount}</span>
                </span>
              )}

              {/* 1-Click Team Speaker Deafen Toggle */}
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-voice-speaker-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleToggleSpeakerClick}
                title={
                  snap.speakerDeafened
                    ? isEn
                      ? 'Unmute team speaker'
                      : 'Bật lại loa nghe đồng đội'
                    : isEn
                      ? 'Deafen team speaker'
                      : 'Tắt loa đàm thoại đội'
                }
                aria-label={isEn ? 'Toggle team voice speaker' : 'Bật tắt loa đàm thoại đội'}
                className={`p-1 rounded-lg border transition-colors cursor-pointer ${
                  snap.speakerDeafened
                    ? 'border-amber-400/70 bg-amber-950/80 text-amber-300'
                    : 'border-slate-700 bg-[#0b1326] hover:border-emerald-400/70 text-slate-200 hover:text-emerald-200'
                }`}
              >
                {snap.speakerDeafened ? (
                  <VolumeX className="w-3 h-3" />
                ) : (
                  <Volume2 className="w-3 h-3" />
                )}
              </button>

              {/* Expandable Tactical Popover Toggle (PTT [N] & Per-Teammate Mute) */}
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-voice-expand-btn"
                aria-expanded={popoverOpen}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setPopoverOpen((v) => !v);
                }}
                title={
                  isEn
                    ? 'Voice talk mode & teammate mute options'
                    : 'Chế độ nói PTT [N] & tắt tiếng từng đồng đội'
                }
                className="p-1 rounded-lg border border-slate-700 bg-[#0b1326] hover:border-amber-400/70 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
              >
                {popoverOpen ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            </div>
          )}

          {/* Compact Dismissible Error / Listen-Only Fallback Pill */}
          {errorMessage && (
            <div
              data-testid="voice-warning-banner"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-[#1a1306]/95 px-2.5 py-1 text-[10px] font-semibold text-amber-200 shadow-lg max-w-[300px]"
            >
              <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="truncate">{errorMessage}</span>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  teamVoiceChat.clearError();
                }}
                aria-label={isEn ? 'Dismiss voice warning' : 'Đóng cảnh báo mic'}
                className="p-0.5 rounded hover:bg-white/10 text-amber-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Expandable Tactical Voice Popover */}
          {snap.inCall && popoverOpen && (
            <div
              data-testid="hud-voice-popover"
              className="absolute top-full left-0 mt-1.5 z-40 w-[264px] rounded-xl border border-emerald-400/55 bg-[#070b16]/98 p-2.5 text-slate-100 shadow-[0_16px_40px_rgba(0,0,0,0.9)] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <span className="text-[10px] font-impact uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                  <Radio className="w-3 h-3 text-emerald-300" />
                  <span>{isEn ? 'TEAM VOICE COMMS' : 'ĐÀM THOẠI ĐỘI'}</span>
                </span>
                {effectiveRoomCode && (
                  <span className="font-mono-num text-[9.5px] font-bold text-amber-300">
                    #{effectiveRoomCode}
                  </span>
                )}
              </div>

              {/* Talk Mode Switch: Open Mic vs Hold [N] PTT */}
              <div className="space-y-1">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  {isEn ? 'Talk Mode:' : 'Chế Độ Phát Giọng:'}
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-[#050811] p-0.5">
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      teamVoiceChat.setTalkMode('open_mic');
                    }}
                    className={`rounded-md px-2 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                      snap.talkMode === 'open_mic'
                        ? 'bg-emerald-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isEn ? 'Open Mic' : 'Tự Do'}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      teamVoiceChat.setTalkMode('push_to_talk');
                    }}
                    className={`rounded-md px-2 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                      snap.talkMode === 'push_to_talk'
                        ? snap.pttKeyHeld
                          ? 'bg-emerald-300 text-slate-950 shadow-[0_0_10px_rgba(52,211,153,0.75)]'
                          : 'bg-amber-400 text-stone-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isEn ? `Hold [${pttKey}]` : `Giữ [${pttKey}] Nói`}
                  </button>
                </div>
              </div>

              {/* Per-Teammate Mute Rows */}
              <div className="space-y-1">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  {isEn
                    ? `Squadmates (${snap.peers.length})`
                    : `Đồng Đội (${snap.peers.length})`}
                </div>
                {snap.peers.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#0a1020] px-2.5 py-2 text-[10px] text-slate-400">
                    {isEn
                      ? 'Waiting for teammates to join voice...'
                      : 'Đang chờ đồng đội bật Mic vào Call...'}
                  </div>
                ) : (
                  <div className="space-y-1 max-h-[140px] overflow-y-auto pr-0.5">
                    {snap.peers.map((peer: TeamVoicePeerState) => {
                      const peerSpeaking =
                        peer.inCall && peer.speaking && !peer.muted && !peer.locallyMuted;
                      return (
                        <button
                          key={peer.uid}
                          type="button"
                          tabIndex={-1}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            teamVoiceChat.toggleLocalMutePeer(peer.uid);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left text-[10.5px] transition-colors cursor-pointer ${
                            peerSpeaking
                              ? 'border-emerald-400 bg-emerald-950/60 text-emerald-100'
                              : peer.locallyMuted
                                ? 'border-rose-400/40 bg-rose-950/35 text-slate-400'
                                : 'border-slate-800 bg-[#0b1326] hover:border-slate-600 text-slate-200'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                peerSpeaking
                                  ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                                  : peer.inCall && peer.connected
                                    ? 'bg-cyan-400'
                                    : peer.inCall
                                      ? 'bg-amber-400'
                                      : 'bg-slate-600'
                              }`}
                            />
                            <PlayerTag name={peer.username} className="font-bold" />
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0 text-[9.5px] font-bold">
                            {peer.locallyMuted ? (
                              <span className="inline-flex items-center gap-0.5 text-rose-300">
                                <VolumeX className="w-3 h-3" />
                                <span>{isEn ? 'Muted' : 'Đã tắt'}</span>
                              </span>
                            ) : peer.muted ? (
                              <MicOff className="w-3 h-3 text-slate-400" />
                            ) : peerSpeaking ? (
                              <VoiceWaveBars active small />
                            ) : (
                              <Volume2 className="w-3 h-3 text-emerald-300/80" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Leave Call CTA */}
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-voice-leave-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleLeaveClick}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-400/60 bg-rose-950/65 hover:bg-rose-900/80 px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-rose-200 transition-colors cursor-pointer"
              >
                <PhoneOff className="w-3 h-3 shrink-0" />
                <span>{isEn ? 'Leave Call' : 'Rời Call'}</span>
              </button>
            </div>
          )}
        </div>
      );
    }

    // ==================== LOBBY / DRAFT TACTICAL DEN DEN MUSHI VOICE BAR ====================
    const renderLobbyPeerChip = (peer: TeamVoicePeerState) => {
      const peerSpeaking =
        peer.inCall && peer.speaking && !peer.muted && !peer.locallyMuted;
      const statusText = peer.locallyMuted
        ? isEn
          ? 'Muted by you'
          : 'Đã tắt tiếng'
        : !peer.inCall
          ? isEn
            ? 'Not in Call'
            : 'Chưa vào Call'
          : !peer.connected
            ? isEn
              ? 'Linking...'
              : 'Đang nối...'
            : peer.muted
              ? isEn
                ? 'Mic Muted'
                : 'Tắt Mic'
              : peerSpeaking
                ? isEn
                  ? 'Speaking'
                  : 'Đang nói'
                : isEn
                  ? 'Connected'
                  : 'Đã kết nối';

      return (
        <button
          key={peer.uid}
          type="button"
          tabIndex={-1}
          data-testid={`voice-peer-chip-${peer.uid}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.currentTarget.blur();
            teamVoiceChat.toggleLocalMutePeer(peer.uid);
          }}
          title={
            peer.locallyMuted
              ? isEn
                ? `Click to unmute ${peer.username}`
                : `Bấm để bật lại tiếng của ${peer.username}`
              : isEn
                ? `Click to mute ${peer.username} for yourself`
                : `Bấm để tắt tiếng riêng ${peer.username}`
          }
          className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs transition-all cursor-pointer min-w-0 ${
            peerSpeaking
              ? 'border-emerald-400 bg-emerald-950/65 text-emerald-100 ring-1 ring-emerald-300/75 shadow-[0_0_14px_rgba(16,185,129,0.42)]'
              : peer.locallyMuted
                ? 'border-rose-400/45 bg-rose-950/35 text-slate-300'
                : peer.inCall
                  ? 'border-emerald-400/35 bg-[#0c1629] hover:border-emerald-300/70 text-slate-100'
                  : 'border-slate-800 bg-[#070c18] hover:border-slate-700 text-slate-400'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              peerSpeaking
                ? 'bg-emerald-400 animate-ping'
                : peer.inCall && peer.connected
                  ? 'bg-emerald-400'
                  : peer.inCall
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-slate-600'
            }`}
          />
          <PlayerTag name={peer.username} className="font-bold max-w-[128px]" />
          <span className="text-[10px] font-semibold text-slate-300/90 whitespace-nowrap">
            · {statusText}
          </span>
          {peer.locallyMuted ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-300 shrink-0" />
          ) : peer.muted ? (
            <MicOff className="w-3.5 h-3.5 text-rose-300/85 shrink-0" />
          ) : peerSpeaking ? (
            <VoiceWaveBars active />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-emerald-300/75 shrink-0" />
          )}
        </button>
      );
    };

    return (
      <div
        data-testid="team-voice-widget-lobby"
        className={`rounded-xl border border-emerald-400/35 bg-[#080d1a]/95 p-3 sm:p-3.5 text-slate-100 shadow-[0_10px_28px_rgba(0,0,0,0.65)] space-y-2.5 select-none ${className}`}
      >
        {/* Top Row: Tactical Voice Comms Header Badge + Primary Call Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`relative w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-all ${
                snap.inCall
                  ? isLocalActivelyTransmitting
                    ? 'border-emerald-300 bg-emerald-950/90 text-emerald-200 ring-2 ring-emerald-400/80 shadow-[0_0_16px_rgba(52,211,153,0.65)]'
                    : 'border-emerald-400/75 bg-emerald-950/55 text-emerald-300'
                  : 'border-emerald-400/35 bg-[#0c1528] text-emerald-300/85'
              }`}
            >
              <Radio className="w-4 h-4" />
              {snap.inCall && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#080d1a]" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                  {isEn ? 'TEAM VOICE CALL' : 'ĐÀM THOẠI ĐỘI (VOICE MIC)'}
                </span>
                <span
                  data-testid="voice-participant-count"
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-black ${
                    activeInCallCount > 0
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700 bg-[#0b1224] text-slate-300'
                  }`}
                >
                  <Users className="w-2.5 h-2.5 shrink-0" />
                  <span>
                    {isEn
                      ? `${activeInCallCount} in Call`
                      : `${activeInCallCount} đang trong Call`}
                  </span>
                </span>
                {effectiveRoomCode && (
                  <span className="rounded-md border border-amber-400/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                    #{effectiveRoomCode}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-300 truncate mt-0.5">
                {snap.inCall
                  ? snap.talkMode === 'push_to_talk'
                    ? isEn
                      ? `Push-to-Talk active: Hold [${pttKey}] to transmit · [${toggleHotkey}] mute toggle`
                      : `Đang bật Push-to-Talk: Giữ phím [${pttKey}] để nói · [${toggleHotkey}] bật/tắt Mic`
                    : isEn
                      ? `Live squad voice active · Press [${toggleHotkey}] anytime to mute/unmute`
                      : `Kênh thoại tổ đội đang mở · Nhấn [${toggleHotkey}] bất kỳ lúc nào để bật/tắt Mic`
                  : isEn
                    ? 'One-click WebRTC voice comms — coordinate picks, ship votes & combos live!'
                    : 'Kết nối Mic trực tiếp 1 chạm — bàn chọn tướng, bầu chiến hạm & phối hợp combo!'}
              </div>
            </div>
          </div>

          {/* Primary Call Action Cluster */}
          <div className="flex flex-wrap items-center gap-1.5 max-w-full shrink-0">
            {!snap.inCall ? (
              <button
                type="button"
                tabIndex={-1}
                data-testid="voice-join-call-btn"
                disabled={snap.connecting}
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleJoinClick}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 disabled:opacity-65 px-3.5 py-2 text-xs font-black text-slate-950 shadow-[0_6px_20px_rgba(16,185,129,0.38)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>
                  {snap.connecting
                    ? isEn
                      ? 'Connecting Voice...'
                      : 'Đang Kết Nối Mic...'
                    : isEn
                      ? 'Join Team Voice'
                      : 'Bật Call Mic Đội'}
                </span>
              </button>
            ) : (
              <>
                {/* Mic Toggle Button with Pulsing Emerald Ring when Local Speaking */}
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="voice-toggle-mic-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleToggleMicClick}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                    snap.micMuted
                      ? 'border-rose-400/65 bg-rose-950/75 hover:bg-rose-900/80 text-rose-200'
                      : isLocalActivelyTransmitting
                        ? 'border-emerald-300 bg-emerald-950/90 text-emerald-100 ring-2 ring-emerald-400/85 shadow-[0_0_16px_rgba(52,211,153,0.65)]'
                        : 'border-emerald-400/65 bg-emerald-950/55 hover:border-emerald-300 text-emerald-200'
                  }`}
                >
                  {snap.micMuted ? (
                    <MicOff className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                  ) : (
                    <Mic className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  )}
                  <span>
                    {snap.micMuted
                      ? isEn
                        ? `Mic Muted · ${toggleHotkey}`
                        : `Đã Tắt Mic · ${toggleHotkey}`
                      : isEn
                        ? `Mic On · ${toggleHotkey}`
                        : `Mic Bật · ${toggleHotkey}`}
                  </span>
                  {isLocalActivelyTransmitting && <VoiceWaveBars active />}
                </button>

                {/* Team Speaker Toggle */}
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="voice-toggle-speaker-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleToggleSpeakerClick}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    snap.speakerDeafened
                      ? 'border-amber-400/70 bg-amber-950/75 text-amber-200'
                      : 'border-slate-700 bg-[#0c1528] hover:border-cyan-400/65 text-slate-200'
                  }`}
                >
                  {snap.speakerDeafened ? (
                    <VolumeX className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  )}
                  <span>
                    {snap.speakerDeafened
                      ? isEn
                        ? 'Deafened'
                        : 'Tắt Loa'
                      : isEn
                        ? 'Team Audio'
                        : 'Loa Đội'}
                  </span>
                </button>

                {/* Talk Mode Switch: Open Mic ('Tự Do') vs Push-to-Talk ('Giữ [N] Nói') */}
                <div
                  data-testid="voice-talk-mode-switch"
                  className="inline-flex items-center rounded-xl border border-slate-700/90 bg-[#050914] p-0.5 text-[11px] font-bold"
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      teamVoiceChat.setTalkMode('open_mic');
                    }}
                    className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                      snap.talkMode === 'open_mic'
                        ? 'bg-emerald-400 text-slate-950 font-black'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isEn ? 'Open Mic' : 'Tự Do'}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      teamVoiceChat.setTalkMode('push_to_talk');
                    }}
                    className={`rounded-lg px-2.5 py-1 transition-all cursor-pointer whitespace-nowrap ${
                      snap.talkMode === 'push_to_talk'
                        ? snap.pttKeyHeld
                          ? 'bg-emerald-300 text-slate-950 font-black shadow-[0_0_12px_rgba(52,211,153,0.8)]'
                          : 'bg-amber-400 text-stone-950 font-black'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isEn ? `Hold [${pttKey}] Talk` : `Giữ [${pttKey}] Nói`}
                  </button>
                </div>

                {/* Leave Call Red-Outline Button */}
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="voice-leave-call-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleLeaveClick}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/60 bg-rose-950/55 hover:bg-rose-900/75 px-3 py-1.5 text-xs font-bold text-rose-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Leave Call' : 'Rời Call'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dismissible Friendly Warning Banner (e.g. Listen-Only Mode when no Microphone is detected) */}
        {errorMessage && (
          <div
            data-testid="voice-warning-banner"
            className="rounded-xl border border-amber-400/55 bg-amber-950/75 px-3 py-2 text-xs font-semibold text-amber-100 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="leading-snug">{errorMessage}</span>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                teamVoiceChat.clearError();
              }}
              aria-label={isEn ? 'Dismiss warning' : 'Đóng thông báo'}
              className="rounded-lg border border-amber-400/40 bg-black/30 hover:bg-black/50 px-2 py-0.5 text-[11px] font-bold text-amber-200 cursor-pointer shrink-0"
            >
              {isEn ? 'Dismiss' : 'Đóng'}
            </button>
          </div>
        )}

        {/* Teammate Voice Chips Row */}
        {(snap.inCall || snap.peers.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
            {snap.inCall && (
              <div
                data-testid="voice-local-self-chip"
                className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                  snap.micMuted
                    ? 'border-rose-400/45 bg-rose-950/35 text-rose-200'
                    : isLocalActivelyTransmitting
                      ? 'border-emerald-300 bg-emerald-950/75 text-emerald-100 ring-1 ring-emerald-400/80 shadow-[0_0_12px_rgba(52,211,153,0.4)]'
                      : 'border-amber-400/45 bg-[#0c1629] text-amber-200'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    snap.micMuted
                      ? 'bg-rose-400'
                      : isLocalActivelyTransmitting
                        ? 'bg-emerald-400 animate-ping'
                        : 'bg-emerald-400'
                  }`}
                />
                <span className="font-black">{isEn ? 'You' : 'Bạn'}</span>
                <span className="text-[10px] font-semibold text-slate-300">
                  ·{' '}
                  {snap.micMuted
                    ? isEn
                      ? 'Muted'
                      : 'Đang tắt Mic'
                    : snap.talkMode === 'push_to_talk'
                      ? snap.pttKeyHeld
                        ? isEn
                          ? 'Transmitting'
                          : 'Đang phát'
                        : isEn
                          ? `Hold [${pttKey}]`
                          : `Giữ [${pttKey}]`
                      : isLocalActivelyTransmitting
                        ? isEn
                          ? 'Speaking'
                          : 'Đang nói'
                        : isEn
                          ? 'Ready'
                          : 'Sẵn sàng'}
                </span>
                {isLocalActivelyTransmitting && <VoiceWaveBars active />}
              </div>
            )}

            {snap.peers.map(renderLobbyPeerChip)}

            {snap.inCall && snap.peers.length === 0 && (
              <span className="text-[11px] text-slate-400 italic">
                {isEn
                  ? 'Teammates joining this room can click Join Team Voice to talk with you.'
                  : 'Đồng đội trong phòng bấm Bật Call Mic Đội sẽ kết nối đàm thoại ngay với bạn.'}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }
);
