import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  type FighterId,
} from '../../shared/economyCatalog.ts';
import {
  calculateBountyRankTier,
  RANKED_FAIR_PLAY_CAPS,
} from '../../shared/combatConstants.ts';
import type {
  BossRaidNetState,
  ClientWsPacket,
  CombatActorNetState,
  OnlineQueueMode,
  PlayerPublicSummary,
  ServerWsPacket,
  TreasureRushNetState,
} from '../../shared/protocol.ts';
import { verifySessionToken } from './auth.ts';
import {
  isFighterPlayableByUser,
  settleMatchForPlayer,
  toPublicSummary,
} from './services.ts';
import { liveOpsStore } from './store.ts';

interface ConnectedClient {
  ws: WebSocket;
  uid: string | null;
  roomCode: string | null;
  queuedMode: OnlineQueueMode | null;
  queuedAtMs: number;
  fighterId: FighterId;
  squadIds: [FighterId, FighterId, FighterId];
  skinId: string;
}

interface RoomParticipant {
  uid: string;
  slot: 1 | 2 | 3 | 4;
  team: 1 | 2;
  isBot: boolean;
  client: ConnectedClient | null;
  profile: PlayerPublicSummary;
  fighterId: FighterId;
  squadIds: [FighterId, FighterId, FighterId];
  skinId: string;
  draftLocked: boolean;
  disconnectedAtMs: number | null;
  actor: CombatActorNetState;
}

interface ActiveRoom {
  roomCode: string;
  matchId: string;
  mode: OnlineQueueMode;
  isPrivate: boolean;
  phase: 'WAITING_PRIVATE' | 'DRAFT' | 'ACTIVE' | 'FINISHED';
  stageId: string;
  draftEndsAtMs: number;
  startedAtMs: number;
  serverTick: number;
  participants: RoomParticipant[];
  bossRaid?: BossRaidNetState;
  nextBossTelegraphAtMs?: number;
  treasureRush?: TreasureRushNetState;
}

const BOT_RIVAL_NAMES = [
  'KuroHige_VN',
  'SieuTanTinh_Ace',
  'KiemThanh_Wano',
  'HaiTac_MuRom99',
  'BinhMinh_Elbaf',
  'DoDoc_TanTheGioi',
  'TuHoang_SanDem',
  'ThuyenTruong_Law',
];

const STAGES = ['onigashima', 'marineford', 'grandline', 'dressrosa', 'shibuya_neo'];

function sendPacket(ws: WebSocket, packet: ServerWsPacket): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(packet));
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(5);
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function createSmartBotParticipant(
  slot: 1 | 2 | 3 | 4,
  team: 1 | 2,
  targetBounty: number
): RoomParticipant {
  const botPool: FighterId[] = [
    'kaido',
    'shanks_crimson',
    'zoro',
    'sanji',
    'law_surgeon',
    'kizaru_light',
    'akainu_magma',
    'loki_elbaf',
    'garp_fist',
    'roger_king',
  ];
  const fighterId = botPool[crypto.randomInt(0, botPool.length)];
  const secondId = botPool[(crypto.randomInt(0, botPool.length) + 2) % botPool.length];
  const thirdId = 'luffy';
  const skins = ['skin_default', 'skin_wano_crimson', 'skin_azure_cyber', 'skin_void_conqueror'];
  const skinId = skins[crypto.randomInt(0, skins.length)];
  const botBounty = Math.max(
    25_000_000,
    Math.round(targetBounty * (0.88 + crypto.randomInt(0, 26) / 100))
  );
  const uid = `bot_${crypto.randomUUID().slice(0, 8)}`;
  const username = BOT_RIVAL_NAMES[crypto.randomInt(0, BOT_RIVAL_NAMES.length)];

  const profile: PlayerPublicSummary = {
    uid,
    username,
    bountyElo: botBounty,
    rankTier: calculateBountyRankTier(botBounty),
    wins: 18 + crypto.randomInt(0, 65),
    matchesPlayed: 35 + crypto.randomInt(0, 90),
    winStreak: crypto.randomInt(0, 4),
    showcaseFighterId: fighterId,
    showcaseSkinId: skinId,
    posterFrameId: botBounty >= 800_000_000 ? 'frame_yonko_crimson' : 'frame_parchment',
    isVip: botBounty >= 1_200_000_000,
    isBot: true,
  };

  const spawnX = team === 1 ? -6 - (slot - 1) * 2 : 6 + (slot - 2) * 2;
  return {
    uid,
    slot,
    team,
    isBot: true,
    client: null,
    profile,
    fighterId,
    squadIds: [fighterId, secondId, thirdId],
    skinId,
    draftLocked: true,
    disconnectedAtMs: null,
    actor: {
      uid,
      slot,
      team,
      fighterId,
      skinId,
      x: spawnX,
      y: 0,
      z: 0,
      facingYaw: team === 1 ? Math.PI / 2 : -Math.PI / 2,
      hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
      maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
      rage: 100,
      skillEnergy: 100,
      formIndex: 0,
      state: 'idle',
      damageDealt: 0,
      maxCombo: 0,
    },
  };
}

export function attachRealtimeHub(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const clients = new Set<ConnectedClient>();
  const rooms = new Map<string, ActiveRoom>();

  const broadcastToRoom = (room: ActiveRoom, packet: ServerWsPacket) => {
    for (const p of room.participants) {
      if (p.client) {
        sendPacket(p.client.ws, packet);
      }
    }
  };

  const createHumanParticipant = (
    client: ConnectedClient,
    slot: 1 | 2 | 3 | 4,
    team: 1 | 2
  ): RoomParticipant | null => {
    if (!client.uid) return null;
    const user = liveOpsStore.getSnapshot().users[client.uid];
    if (!user) return null;

    const validFighter = isFighterPlayableByUser(user, client.fighterId)
      ? client.fighterId
      : 'luffy';
    const profile = toPublicSummary(user);
    const spawnX = team === 1 ? -6 : 6;

    return {
      uid: user.uid,
      slot,
      team,
      isBot: false,
      client,
      profile,
      fighterId: validFighter,
      squadIds: client.squadIds,
      skinId: client.skinId || 'skin_default',
      draftLocked: false,
      disconnectedAtMs: null,
      actor: {
        uid: user.uid,
        slot,
        team,
        fighterId: validFighter,
        skinId: client.skinId || 'skin_default',
        x: spawnX,
        y: 0,
        z: 0,
        facingYaw: team === 1 ? Math.PI / 2 : -Math.PI / 2,
        hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
        maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
        rage: 100,
        skillEnergy: 100,
        formIndex: 0,
        state: 'idle',
        damageDealt: 0,
        maxCombo: 0,
      },
    };
  };

  const initializeModeSubState = (room: ActiveRoom) => {
    if (room.mode === 'COOP_BOSS_RAID') {
      const raidBosses: Array<{ id: FighterId; name: string }> = [
        { id: 'kaido', name: 'RAID BOSS: TỨ HOÀNG KAIDO (BÁCH THÚ)' },
        { id: 'loki_elbaf', name: 'RAID BOSS: HOÀNG TỬ LOKI ELBAF' },
        { id: 'bigmom_soul', name: 'RAID BOSS: NỮ HOÀNG LINH HỒN LINLIN' },
      ];
      const pick = raidBosses[crypto.randomInt(0, raidBosses.length)];
      room.bossRaid = {
        bossFighterId: pick.id,
        bossName: pick.name,
        phase: 1,
        hp: 16_000,
        maxHp: 16_000,
        x: 7,
        z: 0,
        actionLabel: 'Pha 1: Uy Áp Haki Bá Vương',
        telegraphs: [],
        dpsBoard: room.participants.map((p) => ({
          uid: p.uid,
          username: p.profile.username,
          damage: 0,
        })),
      };
      room.nextBossTelegraphAtMs = Date.now() + 4_500;
    } else if (room.mode === 'TREASURE_RUSH_2V2') {
      room.treasureRush = {
        timeRemainingSec: RANKED_FAIR_PLAY_CAPS.treasureRushDurationSeconds,
        team1Points: 0,
        team2Points: 0,
        dominationTeam: 0,
        dominationTimerSec: 0,
        zones: [
          {
            zoneId: 'A',
            label: 'Rương Tây Hải (A)',
            x: -16.5,
            z: -5.5,
            radius: 5.2,
            ownerTeam: 0,
            capturingTeam: 0,
            captureProgress: 0,
          },
          {
            zoneId: 'B',
            label: 'Đại Kho Báu Trung Tâm (B)',
            x: 0,
            z: 0,
            radius: 6.0,
            ownerTeam: 0,
            capturingTeam: 0,
            captureProgress: 0,
          },
          {
            zoneId: 'C',
            label: 'Rương Đông Hải (C)',
            x: 16.5,
            z: 5.5,
            radius: 5.2,
            ownerTeam: 0,
            capturingTeam: 0,
            captureProgress: 0,
          },
        ],
      };
    }
  };

  const emitDraftState = (room: ActiveRoom) => {
    const rem = Math.max(0, Math.ceil((room.draftEndsAtMs - Date.now()) / 1000));
    broadcastToRoom(room, {
      type: 'draft_state',
      roomCode: room.roomCode,
      mode: room.mode,
      secondsRemaining: rem,
      stageId: room.stageId,
      players: room.participants.map((p) => ({
        slot: p.slot,
        team: p.team,
        profile: p.profile,
        fighterId: p.fighterId,
        squadIds: p.squadIds,
        skinId: p.skinId,
        locked: p.draftLocked,
      })),
    });
  };

  const launchRoomMatch = (room: ActiveRoom) => {
    if (room.phase !== 'DRAFT') return;
    room.phase = 'ACTIVE';
    room.startedAtMs = Date.now();
    initializeModeSubState(room);

    const isBotMatch = room.participants.every((p, idx) => idx === 0 || p.isBot);
    broadcastToRoom(room, {
      type: 'match_start',
      roomCode: room.roomCode,
      mode: room.mode,
      stageId: room.stageId,
      isBotMatch,
      players: room.participants.map((p) => ({
        slot: p.slot,
        team: p.team,
        profile: p.profile,
        fighterId: p.fighterId,
        squadIds: p.squadIds,
        skinId: p.skinId,
      })),
    });
  };

  const concludeRoomMatch = async (room: ActiveRoom, winningTeam: 1 | 2) => {
    if (room.phase === 'FINISHED') return;
    room.phase = 'FINISHED';

    let mvpUid: string | undefined;
    if (room.bossRaid && room.bossRaid.dpsBoard.length > 0) {
      const sorted = [...room.bossRaid.dpsBoard].sort((a, b) => b.damage - a.damage);
      mvpUid = sorted[0]?.uid;
    }

    for (const p of room.participants) {
      if (p.isBot || !p.client) continue;
      const didWin =
        room.mode === 'COOP_BOSS_RAID' ? winningTeam === 1 : p.team === winningTeam;
      const rival =
        room.participants.find((other) => other.team !== p.team) ?? room.participants[0];

      const settlement = await settleMatchForPlayer({
        matchId: room.matchId,
        roomCode: room.roomCode,
        uid: p.uid,
        mode: room.mode,
        didWin,
        opponentBounty: rival?.profile.bountyElo ?? p.profile.bountyElo,
        damageDealt: p.actor.damageDealt,
        maxCombo: p.actor.maxCombo,
        isMvp: mvpUid === p.uid && didWin,
      });

      if (settlement && p.client) {
        sendPacket(p.client.ws, {
          type: 'match_settled',
          settlement,
        });
      }
      if (p.client) {
        p.client.roomCode = null;
      }
    }

    rooms.delete(room.roomCode);
  };

  const startDraftRoom = (
    mode: OnlineQueueMode,
    participants: RoomParticipant[],
    customCode?: string
  ) => {
    const roomCode = customCode ?? generateRoomCode();
    const room: ActiveRoom = {
      roomCode,
      matchId: `m_${crypto.randomUUID().slice(0, 12)}`,
      mode,
      isPrivate: Boolean(customCode),
      phase: 'DRAFT',
      stageId: STAGES[crypto.randomInt(0, STAGES.length)],
      draftEndsAtMs: Date.now() + RANKED_FAIR_PLAY_CAPS.draftDurationSeconds * 1000,
      startedAtMs: 0,
      serverTick: 0,
      participants,
    };
    for (const p of participants) {
      if (p.client) {
        p.client.queuedMode = null;
        p.client.roomCode = roomCode;
      }
    }
    rooms.set(roomCode, room);
    emitDraftState(room);
  };

  // Matchmaker & Authoritative Room Simulation Loop (20Hz = 50ms)
  let tickCount = 0;
  const simInterval = setInterval(() => {
    tickCount++;
    const nowMs = Date.now();
    const dt = 0.05;

    // 1. Matchmaking Queue (every 1s = 20 ticks)
    if (tickCount % 20 === 0) {
      const modes: OnlineQueueMode[] = [
        'RANKED_1V1',
        'RANKED_TAG_3V3',
        'COOP_BOSS_RAID',
        'TREASURE_RUSH_2V2',
      ];
      for (const mode of modes) {
        const waiting = Array.from(clients).filter(
          (c) => c.queuedMode === mode && c.uid && !c.roomCode
        );
        if (waiting.length === 0) continue;

        // Pair 2 live human tabs immediately when available!
        while (waiting.length >= 2) {
          const c1 = waiting.shift()!;
          const c2 = waiting.shift()!;
          const p1 = createHumanParticipant(c1, 1, 1);
          const p2 = createHumanParticipant(
            c2,
            2,
            mode === 'COOP_BOSS_RAID' ? 1 : 2
          );
          if (p1 && p2) {
            const roster: RoomParticipant[] = [p1, p2];
            if (mode === 'COOP_BOSS_RAID') {
              roster.push(createSmartBotParticipant(3, 1, p1.profile.bountyElo));
            } else if (mode === 'TREASURE_RUSH_2V2') {
              roster.push(
                createSmartBotParticipant(3, 1, p1.profile.bountyElo),
                createSmartBotParticipant(4, 2, p2.profile.bountyElo)
              );
            }
            startDraftRoom(mode, roster);
          }
        }

        // Remaining solo player: emit queue status OR trigger 8-second Smart Yuka Bot Backfill!
        for (const solo of waiting) {
          const elapsedSec = Math.floor((nowMs - solo.queuedAtMs) / 1000);
          if (elapsedSec >= RANKED_FAIR_PLAY_CAPS.botBackfillSeconds) {
            const p1 = createHumanParticipant(solo, 1, 1);
            if (p1) {
              const roster: RoomParticipant[] = [p1];
              if (mode === 'COOP_BOSS_RAID') {
                roster.push(
                  createSmartBotParticipant(2, 1, p1.profile.bountyElo),
                  createSmartBotParticipant(3, 1, p1.profile.bountyElo)
                );
              } else if (mode === 'TREASURE_RUSH_2V2') {
                roster.push(
                  createSmartBotParticipant(2, 2, p1.profile.bountyElo),
                  createSmartBotParticipant(3, 1, p1.profile.bountyElo),
                  createSmartBotParticipant(4, 2, p1.profile.bountyElo)
                );
              } else {
                roster.push(createSmartBotParticipant(2, 2, p1.profile.bountyElo));
              }
              startDraftRoom(mode, roster);
            }
          } else {
            sendPacket(solo.ws, {
              type: 'queue_status',
              mode,
              elapsedSec,
              estimatedBotBackfillSec: Math.max(
                0,
                RANKED_FAIR_PLAY_CAPS.botBackfillSeconds - elapsedSec
              ),
            });
          }
        }
      }
    }

    // 2. Active Rooms Tick
    for (const room of rooms.values()) {
      if (room.phase === 'DRAFT') {
        if (tickCount % 20 === 0) {
          emitDraftState(room);
        }
        const allLocked = room.participants.every((p) => p.draftLocked);
        if (allLocked || nowMs >= room.draftEndsAtMs) {
          launchRoomMatch(room);
        }
        continue;
      }

      if (room.phase !== 'ACTIVE') continue;
      room.serverTick++;

      // Anti-Ragequit check (15s disconnected in live PvP -> forfeit)
      for (const p of room.participants) {
        if (
          !p.isBot &&
          p.disconnectedAtMs &&
          nowMs - p.disconnectedAtMs >= RANKED_FAIR_PLAY_CAPS.ragequitForfeitSeconds * 1000
        ) {
          const otherTeam: 1 | 2 = p.team === 1 ? 2 : 1;
          void concludeRoomMatch(room, otherTeam);
          break;
        }
      }
      if (room.phase !== 'ACTIVE') continue;

      // Mode-specific authoritative mechanics:
      // A) 3P Co-op Yonko Boss Raid
      if (room.mode === 'COOP_BOSS_RAID' && room.bossRaid) {
        const raid = room.bossRaid;
        const hpRatio = raid.hp / raid.maxHp;
        if (hpRatio <= 0.3 && raid.phase < 3) {
          raid.phase = 3;
          raid.actionLabel = 'Pha 3 CUỒNG NỘ: Hỏa Long Đại Cự · Mưa Thiên Thạch AoE!';
        } else if (hpRatio <= 0.65 && raid.phase < 2) {
          raid.phase = 2;
          raid.actionLabel = 'Pha 2: Hóa Thanh Long Khổng Lồ · Càn Quét Bolo Breath!';
        }

        // Ally bots contribute realistic Co-op DPS so solo/duo raiders feel real 3-player raid synergy!
        for (const p of room.participants) {
          if (p.isBot && raid.hp > 0) {
            const botDps = (85 + raid.phase * 25) * dt;
            raid.hp = Math.max(0, raid.hp - botDps);
            const entry = raid.dpsBoard.find((d) => d.uid === p.uid);
            if (entry) entry.damage = Math.round(entry.damage + botDps);
          }
        }

        // Spawn red AoE telegraph warning circles on the arena floor
        if (room.nextBossTelegraphAtMs && nowMs >= room.nextBossTelegraphAtMs) {
          const targetP = room.participants[crypto.randomInt(0, room.participants.length)];
          const count = raid.phase === 3 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            raid.telegraphs.push({
              id: `aoe_${room.serverTick}_${i}`,
              x: (targetP?.actor.x ?? 0) + (i === 0 ? 0 : (crypto.randomInt(0, 2) === 0 ? -6 : 6)),
              z: (targetP?.actor.z ?? 0) + (crypto.randomInt(-3, 4)),
              radius: raid.phase === 3 ? 6.2 : 4.8,
              remainingSec: 2.4,
              maxSec: 2.4,
              label: raid.phase === 3 ? 'HỎA LONG XUNG KÍCH!' : 'LÔI MINH ĐỊA CHẤN!',
            });
          }
          room.nextBossTelegraphAtMs = nowMs + (raid.phase === 3 ? 3_800 : 5_200);
        }

        for (let i = raid.telegraphs.length - 1; i >= 0; i--) {
          raid.telegraphs[i].remainingSec -= dt;
          if (raid.telegraphs[i].remainingSec <= 0) {
            raid.telegraphs.splice(i, 1);
          }
        }

        if (raid.hp <= 0) {
          void concludeRoomMatch(room, 1);
          continue;
        }
      }

      // B) 2v2 Treasure Chest Rush (3 Zones, 180s timer, 4s capture, 20s 3/3 domination)
      if (room.mode === 'TREASURE_RUSH_2V2' && room.treasureRush) {
        const tr = room.treasureRush;
        tr.timeRemainingSec = Math.max(0, tr.timeRemainingSec - dt);

        // Bot teammates/enemies patrol between Chests A, B, C dynamically
        for (const p of room.participants) {
          if (!p.isBot) continue;
          const targetZone = tr.zones[(p.slot + Math.floor(nowMs / 7000)) % tr.zones.length];
          const dx = targetZone.x - p.actor.x;
          const dz = targetZone.z - p.actor.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.8) {
            p.actor.x += (dx / dist) * 7.5 * dt;
            p.actor.z += (dz / dist) * 7.5 * dt;
          }
        }

        let t1Owned = 0;
        let t2Owned = 0;
        for (const z of tr.zones) {
          let t1In = 0;
          let t2In = 0;
          for (const p of room.participants) {
            if (p.actor.hp <= 0) continue;
            const d = Math.hypot(p.actor.x - z.x, p.actor.z - z.z);
            if (d <= z.radius) {
              if (p.team === 1) t1In++;
              else t2In++;
            }
          }

          if (t1In > 0 && t2In === 0 && z.ownerTeam !== 1) {
            z.capturingTeam = 1;
            z.captureProgress = Math.min(
              1,
              z.captureProgress + dt / RANKED_FAIR_PLAY_CAPS.treasureCaptureHoldSeconds
            );
            if (z.captureProgress >= 1) {
              z.ownerTeam = 1;
              z.captureProgress = 0;
              z.capturingTeam = 0;
            }
          } else if (t2In > 0 && t1In === 0 && z.ownerTeam !== 2) {
            z.capturingTeam = 2;
            z.captureProgress = Math.min(
              1,
              z.captureProgress + dt / RANKED_FAIR_PLAY_CAPS.treasureCaptureHoldSeconds
            );
            if (z.captureProgress >= 1) {
              z.ownerTeam = 2;
              z.captureProgress = 0;
              z.capturingTeam = 0;
            }
          } else if (t1In === 0 && t2In === 0) {
            z.captureProgress = Math.max(0, z.captureProgress - dt * 0.35);
            if (z.captureProgress === 0) z.capturingTeam = 0;
          }

          if (z.ownerTeam === 1) {
            t1Owned++;
            tr.team1Points += dt * 4.5;
          } else if (z.ownerTeam === 2) {
            t2Owned++;
            tr.team2Points += dt * 4.5;
          }
        }

        if (t1Owned === 3) {
          tr.dominationTeam = 1;
          tr.dominationTimerSec += dt;
        } else if (t2Owned === 3) {
          tr.dominationTeam = 2;
          tr.dominationTimerSec += dt;
        } else {
          tr.dominationTeam = 0;
          tr.dominationTimerSec = 0;
        }

        if (tr.dominationTimerSec >= RANKED_FAIR_PLAY_CAPS.treasureTripleDominationWinSeconds) {
          void concludeRoomMatch(room, tr.dominationTeam === 2 ? 2 : 1);
          continue;
        }
        if (tr.timeRemainingSec <= 0) {
          void concludeRoomMatch(room, tr.team1Points >= tr.team2Points ? 1 : 2);
          continue;
        }
      }

      // Broadcast 20Hz authoritative room snapshot (every 2 ticks = 10Hz for Raid/Rush/PvP bandwidth efficiency, or every tick on 2-player PvP)
      if (room.serverTick % 2 === 0) {
        broadcastToRoom(room, {
          type: 'room_snapshot',
          roomCode: room.roomCode,
          mode: room.mode,
          serverTick: room.serverTick,
          actors: room.participants.map((p) => p.actor),
          bossRaid: room.bossRaid,
          treasureRush: room.treasureRush
            ? {
                ...room.treasureRush,
                team1Points: Math.round(room.treasureRush.team1Points),
                team2Points: Math.round(room.treasureRush.team2Points),
              }
            : undefined,
        });
      }
    }
  }, 50);

  wss.on('close', () => {
    clearInterval(simInterval);
  });

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      uid: null,
      roomCode: null,
      queuedMode: null,
      queuedAtMs: 0,
      fighterId: 'luffy',
      squadIds: ['luffy', 'zoro', 'sanji'],
      skinId: 'skin_default',
    };
    clients.add(client);

    ws.on('message', (raw) => {
      let msg: ClientWsPacket;
      try {
        msg = JSON.parse(String(raw)) as ClientWsPacket;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        sendPacket(ws, {
          type: 'pong',
          clientTime: msg.clientTime,
          serverTime: Date.now(),
        });
        return;
      }

      if (msg.type === 'auth') {
        const session = verifySessionToken(msg.token);
        if (!session || !liveOpsStore.getSnapshot().users[session.uid]) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Xác thực kết nối Realtime thất bại.',
          });
          return;
        }
        client.uid = session.uid;

        // Reconnect check if player was in an active room
        for (const room of rooms.values()) {
          const found = room.participants.find((p) => p.uid === session.uid);
          if (found) {
            found.client = client;
            found.disconnectedAtMs = null;
            client.roomCode = room.roomCode;
          }
        }

        sendPacket(ws, {
          type: 'auth_ok',
          uid: session.uid,
          onlinePlayers: Math.max(12, clients.size + 14),
        });
        return;
      }

      if (!client.uid) return;

      if (msg.type === 'queue_join') {
        client.fighterId = ALL_FIGHTER_IDS.includes(msg.fighterId) ? msg.fighterId : 'luffy';
        client.squadIds = msg.squadIds;
        client.skinId = msg.skinId || 'skin_default';
        client.queuedMode = msg.mode;
        client.queuedAtMs = Date.now();
        sendPacket(ws, {
          type: 'queue_status',
          mode: msg.mode,
          elapsedSec: 0,
          estimatedBotBackfillSec: RANKED_FAIR_PLAY_CAPS.botBackfillSeconds,
        });
        return;
      }

      if (msg.type === 'queue_cancel') {
        client.queuedMode = null;
        return;
      }

      if (msg.type === 'room_create_private') {
        client.fighterId = ALL_FIGHTER_IDS.includes(msg.fighterId) ? msg.fighterId : 'luffy';
        client.squadIds = msg.squadIds;
        client.skinId = msg.skinId || 'skin_default';
        client.queuedMode = null;

        let code = generateRoomCode();
        while (rooms.has(code)) code = generateRoomCode();

        const hostPart = createHumanParticipant(client, 1, 1);
        if (!hostPart) return;

        const room: ActiveRoom = {
          roomCode: code,
          matchId: `m_${crypto.randomUUID().slice(0, 12)}`,
          mode: msg.mode,
          isPrivate: true,
          phase: 'WAITING_PRIVATE',
          stageId: 'onigashima',
          draftEndsAtMs: 0,
          startedAtMs: 0,
          serverTick: 0,
          participants: [hostPart],
        };
        client.roomCode = code;
        rooms.set(code, room);

        sendPacket(ws, {
          type: 'private_room_ready',
          roomCode: code,
          mode: msg.mode,
          host: hostPart.profile,
        });
        return;
      }

      if (msg.type === 'room_join_private') {
        const cleanCode = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(cleanCode);
        if (!room || room.phase !== 'WAITING_PRIVATE') {
          sendPacket(ws, {
            type: 'error_notice',
            message: `Phòng ${cleanCode} không tồn tại hoặc trận đấu đã bắt đầu.`,
          });
          return;
        }

        client.fighterId = ALL_FIGHTER_IDS.includes(msg.fighterId) ? msg.fighterId : 'luffy';
        client.squadIds = msg.squadIds;
        client.skinId = msg.skinId || 'skin_default';

        if (room.participants.some((p) => p.uid === client.uid)) {
          // Same user clicked own link or wants instant start vs Bot in Private Room: backfill rival!
          const rival = createSmartBotParticipant(2, 2, room.participants[0].profile.bountyElo);
          room.participants.push(rival);
        } else {
          const guest = createHumanParticipant(
            client,
            2,
            room.mode === 'COOP_BOSS_RAID' ? 1 : 2
          );
          if (!guest) return;
          client.roomCode = room.roomCode;
          room.participants.push(guest);
        }

        room.phase = 'DRAFT';
        room.draftEndsAtMs = Date.now() + RANKED_FAIR_PLAY_CAPS.draftDurationSeconds * 1000;
        emitDraftState(room);
        return;
      }

      if (msg.type === 'room_leave') {
        if (client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (room && room.phase === 'WAITING_PRIVATE') {
            rooms.delete(room.roomCode);
          }
          client.roomCode = null;
        }
        client.queuedMode = null;
        return;
      }

      if (msg.type === 'draft_select' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'DRAFT') return;
        const p = room.participants.find((item) => item.uid === client.uid);
        const user = liveOpsStore.getSnapshot().users[client.uid];
        if (!p || !user) return;

        if (ALL_FIGHTER_IDS.includes(msg.fighterId) && isFighterPlayableByUser(user, msg.fighterId)) {
          p.fighterId = msg.fighterId;
          p.actor.fighterId = msg.fighterId;
        }
        if (msg.squadIds && msg.squadIds.length === 3) {
          p.squadIds = msg.squadIds;
        }
        if (msg.skinId && user.ownedSkins.includes(msg.skinId)) {
          p.skinId = msg.skinId;
          p.actor.skinId = msg.skinId;
        }
        if (msg.stageId && STAGES.includes(msg.stageId)) {
          room.stageId = msg.stageId;
        }
        p.draftLocked = Boolean(msg.locked);
        emitDraftState(room);

        if (room.participants.every((item) => item.draftLocked)) {
          launchRoomMatch(room);
        }
        return;
      }

      if (msg.type === 'combat_input' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'ACTIVE') return;
        const p = room.participants.find((item) => item.uid === client.uid);
        if (!p) return;

        // Clamp arena coordinates anti-cheat (-45..45)
        p.actor.x = Math.max(-45, Math.min(45, Number(msg.x) || 0));
        p.actor.y = Math.max(-5, Math.min(30, Number(msg.y) || 0));
        p.actor.z = Math.max(-45, Math.min(45, Number(msg.z) || 0));
        p.actor.facingYaw = Number(msg.facingYaw) || 0;
        p.actor.state = String(msg.state || 'idle').slice(0, 24);
        p.actor.formIndex = Math.max(0, Math.min(5, Math.trunc(Number(msg.formIndex) || 0)));
        p.actor.skillEnergy = Math.max(0, Math.min(100, Number(msg.skillEnergy) || 0));
        p.actor.rage = Math.max(0, Math.min(300, Number(msg.rage) || 0));

        if (msg.attackEvent) {
          const clampedDmg = Math.max(0, Math.min(680, Number(msg.attackEvent.damage) || 0));
          p.actor.damageDealt += clampedDmg;
          p.actor.maxCombo = Math.max(
            p.actor.maxCombo,
            Math.min(250, Math.trunc(Number(msg.attackEvent.comboCount) || 0))
          );

          if (room.mode === 'COOP_BOSS_RAID' && room.bossRaid && clampedDmg > 0) {
            room.bossRaid.hp = Math.max(0, room.bossRaid.hp - clampedDmg);
            const dpsRow = room.bossRaid.dpsBoard.find((d) => d.uid === p.uid);
            if (dpsRow) dpsRow.damage = Math.round(dpsRow.damage + clampedDmg);
          } else if (clampedDmg > 0) {
            const enemy = room.participants.find((other) => other.team !== p.team);
            if (enemy) {
              enemy.actor.hp = Math.max(0, enemy.actor.hp - clampedDmg);
              if (
                enemy.actor.hp <= 0 &&
                (room.mode === 'RANKED_1V1' || room.mode === 'RANKED_TAG_3V3') &&
                !enemy.isBot
              ) {
                void concludeRoomMatch(room, p.team);
              }
            }
          }
        }
        return;
      }

      if (msg.type === 'match_report_complete' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'ACTIVE') return;
        const p = room.participants.find((item) => item.uid === client.uid);
        if (!p) return;

        p.actor.damageDealt = Math.max(
          p.actor.damageDealt,
          Math.min(50_000, Math.max(0, Math.round(Number(msg.p1Damage) || 0)))
        );
        p.actor.maxCombo = Math.max(
          p.actor.maxCombo,
          Math.min(250, Math.max(0, Math.round(Number(msg.p1MaxCombo) || 0)))
        );

        const winningTeam: 1 | 2 = msg.winnerSlot === 1 ? 1 : 2;
        void concludeRoomMatch(room, winningTeam);
      }
    });

    ws.on('close', () => {
      clients.delete(client);
      if (client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (room) {
          if (room.phase === 'WAITING_PRIVATE') {
            rooms.delete(room.roomCode);
          } else {
            const p = room.participants.find((item) => item.uid === client.uid);
            if (p) {
              p.client = null;
              p.disconnectedAtMs = Date.now();
            }
          }
        }
      }
    });
  });

  return wss;
}
