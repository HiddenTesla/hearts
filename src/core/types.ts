// ============================================================
// 红心大战（Hearts）—— 全局类型定义
// 一副牌、无大小王；本方玩家固定为南家。
// ============================================================

// ---- 花色 ----
export enum Suit {
  Spade = "S",   // ♠ 黑桃
  Heart = "H",   // ♥ 红心
  Club = "C",    // ♣ 梅花
  Diamond = "D", // ♦ 方块
}

export const SUIT_SYMBOL: Record<Suit, string> = {
  [Suit.Spade]: "♠",
  [Suit.Heart]: "♥",
  [Suit.Club]: "♣",
  [Suit.Diamond]: "♦",
};

export const SUIT_NAME_ZH: Record<Suit, string> = {
  [Suit.Spade]: "黑桃",
  [Suit.Heart]: "红心",
  [Suit.Club]: "梅花",
  [Suit.Diamond]: "方块",
};

/** 手牌分组展示顺序：红心 → 黑桃 → 梅花 → 方块 */
export const SUIT_DISPLAY_ORDER: readonly Suit[] = [
  Suit.Heart,
  Suit.Spade,
  Suit.Club,
  Suit.Diamond,
];

// ---- 点数 ----
export enum Rank {
  Two = 2,
  Three = 3,
  Four = 4,
  Five = 5,
  Six = 6,
  Seven = 7,
  Eight = 8,
  Nine = 9,
  Ten = 10,
  Jack = 11,
  Queen = 12,
  King = 13,
  Ace = 14,
}

export const RANK_NAME: Record<Rank, string> = {
  [Rank.Two]: "2",
  [Rank.Three]: "3",
  [Rank.Four]: "4",
  [Rank.Five]: "5",
  [Rank.Six]: "6",
  [Rank.Seven]: "7",
  [Rank.Eight]: "8",
  [Rank.Nine]: "9",
  [Rank.Ten]: "10",
  [Rank.Jack]: "J",
  [Rank.Queen]: "Q",
  [Rank.King]: "K",
  [Rank.Ace]: "A",
};

// ---- 卡牌 ----
/** 每张牌的唯一 ID（同一副牌内花色 + 点数唯一） */
export type CardId = string;

export interface Card {
  id: CardId;
  suit: Suit;
  rank: Rank;
}

// ---- 玩家方位 ----
export enum PlayerPosition {
  East = "E",
  South = "S",
  West = "W",
  North = "N",
}

export const POSITION_NAME_ZH: Record<PlayerPosition, string> = {
  [PlayerPosition.East]: "东",
  [PlayerPosition.South]: "南",
  [PlayerPosition.West]: "西",
  [PlayerPosition.North]: "北",
};

/** 顺时针顺序：南 → 西 → 北 → 东 → 南 */
export const CLOCKWISE_ORDER: readonly PlayerPosition[] = [
  PlayerPosition.South,
  PlayerPosition.West,
  PlayerPosition.North,
  PlayerPosition.East,
];

/** 本方玩家固定为南家 */
export const HUMAN: PlayerPosition = PlayerPosition.South;

/** 返回顺时针的下一个方位 */
export function nextPlayer(pos: PlayerPosition): PlayerPosition {
  const index = CLOCKWISE_ORDER.indexOf(pos);
  if (index < 0) return CLOCKWISE_ORDER[0];
  return CLOCKWISE_ORDER[(index + 1) % CLOCKWISE_ORDER.length];
}

/** 各家手牌 */
export type Hands = Record<PlayerPosition, Card[]>;
