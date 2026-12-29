// ============================================================
// 出牌状态机：墩 / 回合 / 顺时针轮转
// 当前版本暂不实现「出牌合法性」与「大小判定」，任何牌都可出。
// ============================================================

import {
  type Card,
  type Hands,
  type PlayerPosition,
  PlayerPosition as Pos,
  nextPlayer,
} from "./types.ts";

/** 一次出牌 */
export interface Play {
  player: PlayerPosition;
  card: Card;
}

/** 一墩（本墩最多 4 张，每人一张） */
export interface Trick {
  /** 墩号（从 1 开始） */
  number: number;
  /** 本墩已出的牌（按出牌先后） */
  plays: Play[];
  /** 本墩先出牌的人 */
  leadPlayer: PlayerPosition;
  /** 本墩赢家（4 张出齐后确定） */
  winner: PlayerPosition | null;
}

/** 出牌状态 */
export interface PlayState {
  /** 各家剩余手牌 */
  hands: Hands;
  /** 当前墩 */
  trick: Trick;
  /** 已完成的墩 */
  tricks: Trick[];
  /** 轮到谁出牌 */
  turn: PlayerPosition;
  /** 整局是否结束 */
  over: boolean;
}

/** 一局共 13 墩 */
export const TRICK_COUNT = 13;

/** 新开一局：南家先出（红心大战首墩由持 2♣ 的玩家出，此处暂由南家开墩） */
export function createPlayState(hands: Hands): PlayState {
  return {
    hands,
    trick: {
      number: 1,
      plays: [],
      leadPlayer: Pos.South,
      winner: null,
    },
    tricks: [],
    turn: Pos.South,
    over: false,
  };
}

/** 某家是否已经出完手牌 */
export function isHandEmpty(hands: Hands, player: PlayerPosition): boolean {
  return hands[player].length === 0;
}

/**
 * 本墩赢家 —— 暂用「点数最大者」占位。
 *
 * TODO(hearts): 正式规则应按「必须跟花色、同花色比点数」判定；
 * 当前阶段刻意不做大小判定，这里只保证一墩能收尾、下一墩有人先出。
 */
export function trickWinner(plays: Play[]): PlayerPosition {
  let best = plays[0];
  for (const play of plays) {
    if (play.card.rank > best.card.rank) best = play;
  }
  return best.player;
}

/**
 * 打出一张牌：更新手牌 → 记入本墩 → 推进回合。
 * 4 张出齐则收墩，赢家成为下一墩的先手。
 */
export function playCard(state: PlayState, player: PlayerPosition, card: Card): PlayState {
  const hands: Hands = {
    ...state.hands,
    [player]: state.hands[player].filter(c => c.id !== card.id),
  };
  const plays = [...state.trick.plays, { player, card }];

  if (plays.length < 4) {
    return {
      ...state,
      hands,
      trick: { ...state.trick, plays },
      turn: nextPlayer(player),
    };
  }

  // 本墩结束
  const winner = trickWinner(plays);
  const completed: Trick = { ...state.trick, plays, winner };
  const tricks = [...state.tricks, completed];
  // 整局结束：保留最后一墩的画面（不再新建第 14 墩）
  if (tricks.length >= TRICK_COUNT) {
    return {
      hands,
      tricks,
      trick: completed,
      turn: winner,
      over: true,
    };
  }
  const nextTrick: Trick = {
    number: completed.number + 1,
    plays: [],
    leadPlayer: winner,
    winner: null,
  };
  return {
    hands,
    tricks,
    trick: nextTrick,
    turn: winner,
    over: false,
  };
}

/** 当前墩已出的牌数 */
export function playedCount(state: PlayState): number {
  return state.trick.plays.length;
}

/** 各家剩余张数 */
export function remainingCounts(state: PlayState): Record<PlayerPosition, number> {
  return {
    [Pos.South]: state.hands[Pos.South].length,
    [Pos.West]: state.hands[Pos.West].length,
    [Pos.North]: state.hands[Pos.North].length,
    [Pos.East]: state.hands[Pos.East].length,
  };
}
