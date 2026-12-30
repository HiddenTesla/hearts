// ============================================================
// 出牌状态机：墩 / 回合 / 顺时针轮转
// 规则：首墩由持 2♣ 者领出且必须出 2♣；有领出花色必须跟出，无则可出任意牌；
// 首墩不可出红桃或黑桃 Q；heartbreak 前不可领出红桃（均以「别无选择」除外）；
// 本墩赢家为领出花色中点数最大者，并成为下一墩领出者。
// ============================================================

import {
  type Card,
  type Hands,
  type PlayerPosition,
  PlayerPosition as Pos,
  Rank,
  Suit,
  CLOCKWISE_ORDER,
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

/** 是否为草花 2（首墩指定要出的牌） */
function isClubTwo(card: Card): boolean {
  return card.suit === Suit.Club && card.rank === Rank.Two;
}

/** 是否为黑桃 Q（首墩禁出） */
function isSpadeQueen(card: Card): boolean {
  return card.suit === Suit.Spade && card.rank === Rank.Queen;
}

/** 本局是否已发生 heartbreak（有人领出或垫过红桃） */
export function isHeartBroken(state: PlayState): boolean {
  const played = [
    ...state.tricks.flatMap(trick => trick.plays),
    ...state.trick.plays,
  ];
  return played.some(play => play.card.suit === Suit.Heart);
}

/** 找出手持草花 2 的玩家；找不到时退回南家（正常一副 52 张牌必然能找到） */
function findClubTwoHolder(hands: Hands): PlayerPosition {
  for (const player of CLOCKWISE_ORDER) {
    if (hands[player].some(isClubTwo)) return player;
  }
  return Pos.South;
}

/** 新开一局：首墩由持有草花 2 的玩家领出 */
export function createPlayState(hands: Hands): PlayState {
  const leader = findClubTwoHolder(hands);
  return {
    hands,
    trick: {
      number: 1,
      plays: [],
      leadPlayer: leader,
      winner: null,
    },
    tricks: [],
    turn: leader,
    over: false,
  };
}

/** 某家是否已经出完手牌 */
export function isHandEmpty(hands: Hands, player: PlayerPosition): boolean {
  return hands[player].length === 0;
}

/**
 * 本墩赢家：与领出者同花色（含领出者自己）的牌中点数最大者。
 * plays 按出牌顺序排列，plays[0] 即领出牌。
 */
export function trickWinner(plays: Play[]): PlayerPosition {
  if (plays.length === 0) {
    throw new Error("trickWinner: 本墩尚无出牌");
  }
  const leadSuit = plays[0].card.suit;
  let best = plays[0];
  for (const play of plays) {
    if (play.card.suit !== leadSuit) continue;
    if (play.card.rank > best.card.rank) best = play;
  }
  return best.player;
}

/**
 * 某家当前可出的牌：
 * - 首墩领出：只能出草花 2；
 * - 其他领出：任意一张；
 * - 跟出：手中若有领出花色，必须出该花色；若没有，可出任意一张；
 * - 首墩不可出红桃或黑桃 Q，除非别无选择；
 * - heartbreak 未发生前不可领出红桃，除非别无选择。
 */
export function legalCards(state: PlayState, player: PlayerPosition): Card[] {
  const hand = state.hands[player];
  if (hand.length === 0) return [];

  const isLead = state.trick.plays.length === 0;
  let candidates: Card[];
  if (isLead) {
    if (state.trick.number === 1) {
      const clubTwo = hand.find(isClubTwo);
      candidates = clubTwo ? [clubTwo] : hand;
    } else {
      candidates = hand;
    }
  } else {
    const leadSuit = state.trick.plays[0].card.suit;
    const sameSuit = hand.filter(card => card.suit === leadSuit);
    candidates = sameSuit.length > 0 ? sameSuit : hand;
  }

  // 首墩不可出红桃或黑桃 Q（别无选择时可出）
  if (state.trick.number === 1) {
    const safe = candidates.filter(
      card => card.suit !== Suit.Heart && !isSpadeQueen(card),
    );
    if (safe.length > 0) candidates = safe;
  }

  // heartbreak 未发生时不可领出红桃（别无选择时可领出）
  if (isLead && !isHeartBroken(state)) {
    const noHearts = candidates.filter(card => card.suit !== Suit.Heart);
    if (noHearts.length > 0) candidates = noHearts;
  }

  return candidates;
}

/** 某张牌是否是某家当前可合法打出的牌 */
export function isLegalPlay(state: PlayState, player: PlayerPosition, card: Card): boolean {
  return legalCards(state, player).some(c => c.id === card.id);
}

/** 本墩是否已出满 4 张（出齐后需先播放收墩动画，再调 collectTrick） */
export function isTrickComplete(state: PlayState): boolean {
  return state.trick.plays.length >= 4;
}

/**
 * 收墩：把已出齐的本墩收入 tricks，并开下一墩（第 13 墩收完后整局结束）。
 * 赢家成为下一墩的领出者。
 */
export function collectTrick(state: PlayState): PlayState {
  if (!isTrickComplete(state)) {
    throw new Error("collectTrick: 本墩尚未出齐");
  }
  const completed = state.trick;
  const winner = completed.winner ?? state.turn;
  const tricks = [...state.tricks, completed];
  // 整局结束：保留最后一墩的画面（不再新建第 14 墩）
  if (tricks.length >= TRICK_COUNT) {
    return {
      ...state,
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
    ...state,
    tricks,
    trick: nextTrick,
    turn: winner,
    over: false,
  };
}

/**
 * 打出一张牌：更新手牌 → 记入本墩 → 推进回合。
 * 第 4 张出完后停在本墩出齐的状态（winner 已定），等待收墩动画后再由 collectTrick 开下一墩。
 */
export function playCard(state: PlayState, player: PlayerPosition, card: Card): PlayState {
  if (isTrickComplete(state)) {
    throw new Error("playCard: 本墩已出齐，请先收墩");
  }
  if (player !== state.turn) {
    throw new Error("playCard: 尚未轮到该玩家出牌");
  }
  if (!isLegalPlay(state, player, card)) {
    throw new Error("playCard: 该牌不符合当前出牌规则");
  }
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

  // 本墩出齐：确定赢家，保持 4 张牌仍在桌面上（待收墩）
  const winner = trickWinner(plays);
  return {
    ...state,
    hands,
    trick: { ...state.trick, plays, winner },
    turn: winner,
  };
}

/**
 * 提前结束本局：用于「所有分牌都已打出」的情形。
 * 此时剩余手牌与当前墩都没有分牌（全部 0 分），直接清空手牌并标记 over，
 * 已收入的墩不变，所以得分不变。
 */
export function endRoundEarly(state: PlayState): PlayState {
  const hands: Hands = {
    [Pos.East]: [],
    [Pos.South]: [],
    [Pos.West]: [],
    [Pos.North]: [],
  };
  return {
    ...state,
    hands,
    trick: { ...state.trick, plays: [], winner: null },
    over: true,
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
