// ============================================================
// 计分 —— penalty point（罚分）
//
// 规则：
//   - 每张红心计 1 分，黑桃 Q 计 13 分，其余牌不计分（全场共 26 分）；
//   - 赢下一墩的人获得该墩的全部 penalty point；
//   - 特例：若某人赢下黑桃 Q 与全部 13 张红心，其得 0 分，其余三家各得 26 分；
//   - 可选规则 Jack of Diamonds：方块 J 计 -10 分（不算 penalty card，首墩可出）。
//
// 本模块只结算「一局之内」的 penalty point，不做跨局累计。
// ============================================================

import {
  type Card,
  type PlayerPosition,
  PlayerPosition as Pos,
  Rank,
  Suit,
  CLOCKWISE_ORDER,
} from "./types.ts";
import { type PlayState, type Trick } from "./play.ts";

/** 每张红心的 penalty point */
export const HEART_PENALTY = 1;

/** 黑桃 Q 的 penalty point */
export const SPADE_QUEEN_PENALTY = 13;

/** 方块 J（Jack of Diamonds）的得分：负 10 分（可选规则，开启后生效） */
export const DIAMOND_JACK_PENALTY = -10;

/** 一副牌中 penalty point 的总和（13 张红心 + 黑桃 Q） */
export const TOTAL_PENALTY = 26;

/** 可选计分规则 */
export interface ScoringRules {
  /** Jack of Diamonds：方块 J 计 -10 分（不算 penalty card，首墩可出） */
  jackOfDiamonds: boolean;
}

/** 默认计分规则（所有可选规则关闭） */
export const DEFAULT_SCORING_RULES: ScoringRules = {
  jackOfDiamonds: false,
};

/** 一副牌中的红心张数 */
export const HEART_COUNT = 13;

/** 终局线默认值（penalty point） */
export const DEFAULT_TARGET_PENALTY = 100;

/** 终局线的快捷选项 */
export const TARGET_PENALTY_PRESETS: readonly number[] = [100, 150];

/** 终局线下限（自定义输入时的最小值，不设上限） */
export const MIN_TARGET_PENALTY = 50;

/** 各家的 penalty point */
export type PenaltyPoints = Record<PlayerPosition, number>;

/** 一次计分的结果 */
export interface PenaltySummary {
  /** 各家本局的 penalty point */
  points: PenaltyPoints;
  /** 是否触发「黑桃 Q + 全部红心」特例 */
  sweep: boolean;
  /** 触发特例的那一家（sweep 为 true 时有效） */
  sweepPlayer: PlayerPosition | null;
}

/** 是否为黑桃 Q */
export function isSpadeQueen(card: Card): boolean {
  return card.suit === Suit.Spade && card.rank === Rank.Queen;
}

/** 是否为方块 J（Jack of Diamonds） */
export function isDiamondJack(card: Card): boolean {
  return card.suit === Suit.Diamond && card.rank === Rank.Jack;
}

/**
 * 单张牌的得分（penalty point）。
 * 开启 Jack of Diamonds 后方块 J 为 -10 分（它不算 penalty card，可在首墩打出）。
 */
export function cardPenalty(
  card: Card,
  rules: ScoringRules = DEFAULT_SCORING_RULES,
): number {
  if (card.suit === Suit.Heart) return HEART_PENALTY;
  if (isSpadeQueen(card)) return SPADE_QUEEN_PENALTY;
  if (rules.jackOfDiamonds && isDiamondJack(card)) return DIAMOND_JACK_PENALTY;
  return 0;
}

/** 一墩的得分合计 */
export function trickPenalty(
  trick: Trick,
  rules: ScoringRules = DEFAULT_SCORING_RULES,
): number {
  return trick.plays.reduce((sum, play) => sum + cardPenalty(play.card, rules), 0);
}

/** 一副牌里的分牌总数（13 张红心 + 黑桃 Q；开启 Jack of Diamonds 时再加方块 J） */
export function totalScoringCardCount(
  rules: ScoringRules = DEFAULT_SCORING_RULES,
): number {
  return HEART_COUNT + 1 + (rules.jackOfDiamonds ? 1 : 0);
}

/**
 * 所有分牌是否都已打出，并且已收入「已完成的墩」。
 * 为 true 时剩下的牌全是 0 分，可以提前结束本局而不影响得分。
 * 分牌 = 红心、黑桃 Q，以及（开启 Jack of Diamonds 时的）方块 J。
 */
export function allScoringCardsPlayed(
  state: PlayState,
  rules: ScoringRules = DEFAULT_SCORING_RULES,
): boolean {
  if (state.over) return false;
  let played = 0;
  for (const trick of state.tricks) {
    for (const play of trick.plays) {
      if (cardPenalty(play.card, rules) !== 0) played += 1;
    }
  }
  return played >= totalScoringCardCount(rules);
}

/** 全 0 的 penalty point 表 */
export function emptyPenaltyPoints(): PenaltyPoints {
  return {
    [Pos.South]: 0,
    [Pos.West]: 0,
    [Pos.North]: 0,
    [Pos.East]: 0,
  };
}

/**
 * 按已完成的墩结算 penalty point。
 *
 * 每个赢家拿走本墩的全部 penalty point；随后检查特例：
 * 若黑桃 Q 的赢家同时收齐了全部 13 张红心（`heartsWon === 13`），
 * 则该家得 0 分、其余三家各得 26 分。
 * 开启 Jack of Diamonds 时方块 J 另计 -10 分（独立于上述特例，特例重建分数后照样计入）。
 *
 * @param tricks 已收走的墩（顺序任意）
 */
export function computePenaltyPoints(
  tricks: Trick[],
  rules: ScoringRules = DEFAULT_SCORING_RULES,
): PenaltySummary {
  const points = emptyPenaltyPoints();
  /** 各家收到的红心张数 */
  const heartsWon = emptyPenaltyPoints();
  /** 黑桃 Q 的赢家 */
  let spadeQueenWinner: PlayerPosition | null = null;
  /** 方块 J 的赢家（开启 Jack of Diamonds 时有效） */
  let diamondJackWinner: PlayerPosition | null = null;

  // 先只算红心与黑桃 Q（方块 J 的负分在特例重建分数后单独计入）
  for (const trick of tricks) {
    const winner = trick.winner;
    if (!winner) continue;
    for (const play of trick.plays) {
      if (play.card.suit === Suit.Heart) {
        points[winner] += HEART_PENALTY;
        heartsWon[winner] += 1;
      }
      if (isSpadeQueen(play.card)) {
        points[winner] += SPADE_QUEEN_PENALTY;
        spadeQueenWinner = winner;
      }
      if (rules.jackOfDiamonds && isDiamondJack(play.card)) {
        diamondJackWinner = winner;
      }
    }
  }

  // 特例：赢下黑桃 Q 且收齐全部红心 → 0 分，其余三家各 26 分
  const sweepPlayer = spadeQueenWinner !== null && heartsWon[spadeQueenWinner] === HEART_COUNT
    ? spadeQueenWinner
    : null;

  if (sweepPlayer !== null) {
    for (const player of CLOCKWISE_ORDER) {
      points[player] = player === sweepPlayer ? 0 : TOTAL_PENALTY;
    }
  }

  // 方块 J：-10 分（赢家获得；即使触发了「全收」特例也照样计）
  if (rules.jackOfDiamonds && diamondJackWinner !== null) {
    points[diamondJackWinner] += DIAMOND_JACK_PENALTY;
  }

  return {
    points,
    sweep: sweepPlayer !== null,
    sweepPlayer,
  };
}

/** 一局的计分记录（一行「计分版」） */
export interface RoundRecord {
  /** 局号（从 1 开始） */
  round: number;
  /** 各家本局的 penalty point */
  points: PenaltyPoints;
  /** 是否触发「黑桃 Q + 全部红心」特例 */
  sweep: boolean;
  /** 触发特例的那一家（未触发时为 null） */
  sweepPlayer: PlayerPosition | null;
}

/** penalty point 表里的最高值（全 0 时为 0） */
export function maxPenalty(points: PenaltyPoints): number {
  return Math.max(...CLOCKWISE_ORDER.map(player => points[player]));
}

/** penalty point 表里的最低值（用于标出累计领先的一家） */
export function minPenalty(points: PenaltyPoints): number {
  return Math.min(...CLOCKWISE_ORDER.map(player => points[player]));
}

/** 是否已有牌手的累计 penalty point 达到终局线 */
export function reachedTarget(points: PenaltyPoints, target: number): boolean {
  return maxPenalty(points) >= target;
}

/** 累计 penalty point 最低的一家（并列时返回多家）——整场的赢家 */
export function lowestPenaltyPlayers(points: PenaltyPoints): PlayerPosition[] {
  const lowest = minPenalty(points);
  return CLOCKWISE_ORDER.filter(player => points[player] === lowest);
}

/** 把多局的 penalty point 累加起来（累计得分） */
export function sumPenaltyPoints(rounds: RoundRecord[]): PenaltyPoints {
  const totals = emptyPenaltyPoints();
  for (const record of rounds) {
    for (const player of CLOCKWISE_ORDER) {
      totals[player] += record.points[player];
    }
  }
  return totals;
}

/**
 * 逐局累计：第 i 项 = 打完第 i + 1 局后各家的累计 penalty point。
 * 用于计分版里「每局结束时的累计得分」。
 */
export function runningPenaltyPoints(rounds: RoundRecord[]): PenaltyPoints[] {
  const totals = emptyPenaltyPoints();
  return rounds.map(record => {
    for (const player of CLOCKWISE_ORDER) {
      totals[player] += record.points[player];
    }
    return { ...totals };
  });
}
