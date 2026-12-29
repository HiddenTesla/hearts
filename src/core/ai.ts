// ============================================================
// AI 出牌策略
// 当前阶段大小判定尚未实现，AI 只做最简单的事：出最小的一张牌。
// ============================================================

import { type Card } from "./types.ts";

/**
 * AI 选牌：出点数最小的一张（同点数随机取一张）。
 * TODO(hearts): 等「必须跟花色 / 大小判定」上线后，再按局面挑牌。
 */
export function aiChooseCard(hand: Card[]): Card {
  if (hand.length === 0) {
    throw new Error("aiChooseCard: 手牌为空");
  }
  const minRank = hand.reduce((min, card) => Math.min(min, card.rank), hand[0].rank);
  const candidates = hand.filter(card => card.rank === minRank);
  return candidates[Math.floor(Math.random() * candidates.length)];
}
