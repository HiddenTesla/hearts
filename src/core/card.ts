// ============================================================
// 手牌分组展示
// ============================================================

import { type Card, type Suit, SUIT_DISPLAY_ORDER } from "./types.ts";

/** 一个花色分组的牌 */
export interface CardGroup {
  suit: Suit;
  cards: Card[];
}

/**
 * 按花色分组（红心 → 黑桃 → 梅花 → 方块，点数升序），只返回非空组。
 * 南家手牌与翻开后的北 / 西 / 东家手牌共用同一份分组规则。
 */
export function groupCardsBySuit(cards: Card[]): CardGroup[] {
  return SUIT_DISPLAY_ORDER
    .map(suit => ({
      suit,
      cards: cards
        .filter(card => card.suit === suit)
        .sort((a, b) => a.rank - b.rank),
    }))
    .filter(group => group.cards.length > 0);
}
