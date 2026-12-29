// ============================================================
// AI 出牌策略
// 只从合法牌（legalCards）中挑选，暂做最简单的事：出点数最小的一张。
// ============================================================

import { type Card } from "./types.ts";

/**
 * AI 选牌：从当前合法牌中出点数最小的一张（同点数随机取一张）。
 * TODO(hearts): 后续按局面挑牌（如避免吃红心 / 贴红心）。
 */
export function aiChooseCard(legal: Card[]): Card {
  if (legal.length === 0) {
    throw new Error("aiChooseCard: 无合法牌可出");
  }
  const minRank = legal.reduce((min, card) => Math.min(min, card.rank), legal[0].rank);
  const candidates = legal.filter(card => card.rank === minRank);
  return candidates[Math.floor(Math.random() * candidates.length)];
}
