// ============================================================
// 牌组、洗牌、发牌（一副 52 张，无大小王）
// ============================================================

import {
  type Card,
  type Hands,
  CLOCKWISE_ORDER,
  PlayerPosition,
  Rank,
  Suit,
} from "./types.ts";

const SUITS: Suit[] = [Suit.Spade, Suit.Heart, Suit.Club, Suit.Diamond];

const RANKS: Rank[] = [
  Rank.Two,
  Rank.Three,
  Rank.Four,
  Rank.Five,
  Rank.Six,
  Rank.Seven,
  Rank.Eight,
  Rank.Nine,
  Rank.Ten,
  Rank.Jack,
  Rank.Queen,
  Rank.King,
  Rank.Ace,
];

/** 生成一副 52 张牌（4 花色 × 13 点数，无大小王） */
export function createDeck(): Card[] {
  const cards: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      cards.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  return cards;
}

/** Fisher-Yates 洗牌（就地打乱并返回同一数组） */
export function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/** 空手牌 */
export function emptyHands(): Hands {
  return {
    [PlayerPosition.East]: [],
    [PlayerPosition.South]: [],
    [PlayerPosition.West]: [],
    [PlayerPosition.North]: [],
  };
}

/**
 * 发牌：顺时针轮转发牌，每人 13 张。
 * 发牌过程不做动画，直接发完。
 */
export function deal(): Hands {
  const deck = shuffle(createDeck());
  const hands = emptyHands();
  deck.forEach((card, index) => {
    const player = CLOCKWISE_ORDER[index % CLOCKWISE_ORDER.length];
    hands[player].push(card);
  });
  return hands;
}

/** 按花色 + 点数排序手牌（红心 → 黑桃 → 梅花 → 方块，点数升序） */
export function sortHand(cards: Card[]): Card[] {
  const order: Suit[] = [Suit.Heart, Suit.Spade, Suit.Club, Suit.Diamond];
  return [...cards].sort((a, b) => {
    const suitDiff = order.indexOf(a.suit) - order.indexOf(b.suit);
    if (suitDiff !== 0) return suitDiff;
    return a.rank - b.rank;
  });
}
