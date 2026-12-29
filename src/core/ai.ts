// ============================================================
// AI 策略
// 出牌：只从合法牌（legalCards）中挑选，暂做最简单的事：出点数最小的一张。
// 传牌：挑出最该传走（最危险）的 3 张牌。
// ============================================================

import { PASS_COUNT } from "./pass.ts";
import { type Card, Rank, Suit } from "./types.ts";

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

/**
 * 一张牌「该传走」的程度：越高越危险，越应该传出去。
 * 黑桃 Q 最该传走；红心是罚分牌；高点数牌容易赢墩吃罚分。
 */
function passDanger(card: Card): number {
  let score = card.rank;
  if (card.suit === Suit.Heart) score += 4;
  if (card.suit === Suit.Spade) {
    score += 2;
    if (card.rank === Rank.Queen) score += 100;
  }
  return score;
}

/**
 * AI 选传牌：从自己的手牌里挑出最危险（passDanger 最高）的 PASS_COUNT 张。
 * 注意：选牌只基于自己刚发到的手牌，不会把别人传来的牌再传出去。
 */
export function aiChoosePass(hand: Card[]): Card[] {
  if (hand.length < PASS_COUNT) {
    throw new Error("aiChoosePass: 手牌不足，无法传牌");
  }
  return [...hand]
    .sort((a, b) => passDanger(b) - passDanger(a))
    .slice(0, PASS_COUNT);
}
