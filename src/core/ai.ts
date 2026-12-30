// ============================================================
// AI 策略
// 出牌：基于局面信息的启发式策略（只用自己的手牌、本墩与已出的牌，
//       以及由「没跟出领出花色」推断出的各家缺门，不偷看对手手牌）。
//       能跟花色必须跟；带罚分风险时尽量避墩，干净的一墩可低成本赢下拿回领出权；
//       缺门时优先垫掉黑桃 Q / 红心；领出偏小牌，不轻易领出黑桃 Q。
// 传牌：挑出最该传走（最危险）的 3 张牌。
// ============================================================

import { createDeck } from "./deck.ts";
import { PASS_COUNT } from "./pass.ts";
import { type Play, type PlayState, legalCards } from "./play.ts";
import {
  DEFAULT_SCORING_RULES,
  type ScoringRules,
  cardPenalty,
  isDiamondJack,
  isSpadeQueen,
} from "./score.ts";
import {
  type Card,
  type CardId,
  type PlayerPosition,
  PlayerPosition as Pos,
  CLOCKWISE_ORDER,
  Rank,
  Suit,
  nextPlayer,
} from "./types.ts";

/** 出牌决策需要的局面信息（全部来自公开信息 + 自己的手牌） */
interface AiContext {
  state: PlayState;
  /** AI 自己是哪一家 */
  player: PlayerPosition;
  /** AI 自己的手牌 */
  hand: Card[];
  /** 本局已出过的牌（已完成的墩 + 本墩已出的牌） */
  playedIds: Set<CardId>;
  /** 从「没跟出领出花色」推断出的各家缺门 */
  voids: Record<PlayerPosition, Set<Suit>>;
  /** 还没出现、也不在自己手里的牌（只可能在另外三家手里） */
  unseen: Card[];
  /** 黑桃 Q 是否已经打出 */
  spadeQueenPlayed: boolean;
  /** 已经打出的红心张数 */
  heartsPlayed: number;
  /** 当前的计分规则（影响方块 J 的估值） */
  rules: ScoringRules;
}

function buildContext(
  state: PlayState,
  player: PlayerPosition,
  rules: ScoringRules,
): AiContext {
  const hand = state.hands[player];
  const playedIds = new Set<CardId>();
  const voids: Record<PlayerPosition, Set<Suit>> = {
    [Pos.East]: new Set(),
    [Pos.South]: new Set(),
    [Pos.West]: new Set(),
    [Pos.North]: new Set(),
  };
  let spadeQueenPlayed = false;
  let heartsPlayed = 0;

  for (const trick of [...state.tricks, state.trick]) {
    if (trick.plays.length === 0) continue;
    const leadSuit = trick.plays[0].card.suit;
    for (const play of trick.plays) {
      playedIds.add(play.card.id);
      if (play.card.suit === Suit.Heart) heartsPlayed += 1;
      if (isSpadeQueen(play.card)) spadeQueenPlayed = true;
      // 没跟出领出花色 → 该家缺这个花色
      if (play.card.suit !== leadSuit) voids[play.player].add(leadSuit);
    }
  }

  const handIds = new Set(hand.map(card => card.id));
  const unseen = createDeck().filter(
    card => !playedIds.has(card.id) && !handIds.has(card.id),
  );

  return {
    state,
    player,
    hand,
    playedIds,
    voids,
    unseen,
    spadeQueenPlayed,
    heartsPlayed,
    rules,
  };
}

/** 本墩已出的牌里，当前赢家是哪一张（领出花色中点数最大者） */
function currentBestPlay(plays: Play[]): Play {
  const leadSuit = plays[0].card.suit;
  let best = plays[0];
  for (const play of plays) {
    if (play.card.suit === leadSuit && play.card.rank > best.card.rank) best = play;
  }
  return best;
}

/** 本墩已出的牌合计的得分（含开启 Jack of Diamonds 时的方块 J 负分） */
function currentTrickPenalty(plays: Play[], rules: ScoringRules): number {
  return plays.reduce((sum, play) => sum + cardPenalty(play.card, rules), 0);
}

/** 我出完这张牌之后，本墩还会出牌的玩家（按出牌顺序） */
function playersAfterMe(state: PlayState, player: PlayerPosition): PlayerPosition[] {
  const order: PlayerPosition[] = [state.trick.leadPlayer];
  for (let i = 1; i < 4; i++) order.push(nextPlayer(order[i - 1]));
  const myIndex = state.trick.plays.length;
  return order.slice(myIndex + 1);
}

/** 还有多少张同花色、点数更大的牌没出现（只可能在对手手里） */
function higherUnseen(ctx: AiContext, card: Card): number {
  return ctx.unseen.filter(
    other => other.suit === card.suit && other.rank > card.rank,
  ).length;
}

/**
 * 假如我以 winningCard 赢下本墩，后续玩家可能垫 / 跟出的罚分期望。
 * 只在领出花色下评估；playersAfter 是还没出牌的玩家。
 */
function estimateWinRisk(
  ctx: AiContext,
  leadSuit: Suit,
  winningCard: Card,
  playersAfter: PlayerPosition[],
): number {
  if (playersAfter.length === 0) return 0;
  // 首墩不允许出红心或黑桃 Q（除非别无选择），基本不会有人垫出罚分
  if (ctx.state.trick.number === 1) return 0;

  const heartsLeft = 13 - ctx.heartsPlayed;
  let risk = 0;

  for (const other of playersAfter) {
    if (ctx.voids[other].has(leadSuit)) {
      // 已确定缺门：很可能垫出红心
      if (heartsLeft > 0) risk += 0.8;
      // 非黑桃领出时，缺门者可能把黑桃 Q 垫给我
      if (!ctx.spadeQueenPlayed && leadSuit !== Suit.Spade) risk += 13 / 3;
    } else {
      // 还不能确定是否缺门，给一点小额风险
      if (heartsLeft > 0) risk += 0.2;
      if (!ctx.spadeQueenPlayed && leadSuit !== Suit.Spade) risk += 0.3;
    }
  }

  // 黑桃领出、黑桃 Q 未出现：我的牌比 Q 大（K / A）时，
  // 后手持 Q 者跟出 Q 会输给我的牌，黑桃 Q 可能落在我头上
  if (
    leadSuit === Suit.Spade
    && !ctx.spadeQueenPlayed
    && winningCard.rank > Rank.Queen
  ) {
    const couldHold = playersAfter.filter(
      other => !ctx.voids[other].has(Suit.Spade),
    );
    if (couldHold.length > 0) {
      const eligible = CLOCKWISE_ORDER.filter(
        other => other !== ctx.player && !ctx.voids[other].has(Suit.Spade),
      ).length;
      risk += 13 * (couldHold.length / Math.max(eligible, 1)) * 0.6;
    }
  }

  return risk;
}

/** 领出：偏向小牌；避免赢下带罚分风险的墩；不主动领出黑桃 Q */
function chooseLead(ctx: AiContext, legal: Card[]): Card {
  const playersAfter = playersAfterMe(ctx.state, ctx.player);
  let best = legal[0];
  let bestCost = Number.POSITIVE_INFINITY;

  for (const card of legal) {
    const higher = higherUnseen(ctx, card);
    // 粗略的赢墩概率：没有更大的牌在对手手里则必赢
    const winProb = higher === 0 ? 1 : 1 / (higher + 1);

    // 赢墩代价：可能吃到的罚分 + 自己这张牌的得分 − 拿到领出权的好处（小幅）
    const penaltyIfWin = estimateWinRisk(ctx, card.suit, card, playersAfter)
      + cardPenalty(card, ctx.rules);
    const winCost = penaltyIfWin - 0.4;

    // 输墩代价：安全地甩掉高点数牌是好事（负代价）；
    // 但方块 J 是 -10 分的好牌，输掉它要算损失
    const loseCost = -(card.rank / 14) * 0.5
      + (ctx.rules.jackOfDiamonds && isDiamondJack(card) ? 8 : 0);

    let cost = winProb * winCost + (1 - winProb) * loseCost;
    // 一般偏好小牌（把大牌留作控制）
    cost += (card.rank / 14) * 0.15;
    // 黑桃 Q 绝不主动领出
    if (isSpadeQueen(card)) cost += 20;

    cost += Math.random() * 0.05;

    if (cost < bestCost) {
      bestCost = cost;
      best = card;
    }
  }

  return best;
}

/** 跟出领出花色：带罚分风险就避墩，干净的一墩可低成本赢下 */
function chooseFollow(ctx: AiContext, legal: Card[], leadSuit: Suit): Card {
  const plays = ctx.state.trick.plays;
  const currentBest = currentBestPlay(plays);
  const penaltyNow = currentTrickPenalty(plays, ctx.rules);
  const playersAfter = playersAfterMe(ctx.state, ctx.player);

  let best = legal[0];
  let bestCost = Number.POSITIVE_INFINITY;

  for (const card of legal) {
    // 跟出领出花色：点数比当前最大牌大才算赢下本墩
    const winsNow = card.rank > currentBest.card.rank;
    let cost: number;

    if (winsNow) {
      const penaltyIfWin = penaltyNow
        + cardPenalty(card, ctx.rules)
        + estimateWinRisk(ctx, leadSuit, card, playersAfter);
      // 赢墩：吃罚分 + 花掉大牌的代价 − 拿到领出权的好处
      cost = penaltyIfWin + (card.rank / 14) * 0.4 - 0.5;
      // 打出黑桃 Q 又让它成为赢牌：极可能自己吃 13 分
      if (isSpadeQueen(card)) cost += 20;
    } else {
      // 避墩：在比当前最大牌小的牌里，优先甩掉点数大的（更危险）
      cost = -(card.rank / 14) * 0.8;
      // 安全甩掉黑桃 Q（当前最大牌已经大于 Q）：大赚
      if (isSpadeQueen(card)) cost -= 10;
    }

    cost += Math.random() * 0.05;

    if (cost < bestCost) {
      bestCost = cost;
      best = card;
    }
  }

  return best;
}

/** 缺门垫牌：垫掉罚分牌，否则优先垫短花色里的高牌（制造缺门 + 甩掉危险牌） */
function chooseDiscard(ctx: AiContext, legal: Card[]): Card {
  let best = legal[0];
  let bestCost = Number.POSITIVE_INFINITY;

  for (const card of legal) {
    let cost: number;

    if (isSpadeQueen(card)) {
      // 黑桃 Q 最该垫掉
      cost = -100;
    } else if (ctx.rules.jackOfDiamonds && isDiamondJack(card)) {
      // 方块 J 是 -10 分，绝对不垫（留着设设法赢下它）
      cost = 100;
    } else if (card.suit === Suit.Heart) {
      // 红心也是罚分，优先垫掉点数大的（留着更容易赢墩）
      cost = -50 - card.rank;
    } else {
      // 普通牌：优先垫短花色的牌（尽早造成缺门）与点数大的牌
      const suitLength = ctx.hand.filter(other => other.suit === card.suit).length;
      const voidBonus = 4 - suitLength;
      let danger = card.rank * 0.4;
      // 黑桃 Q 未出现时，手里的 A♠ / K♠ 之后可能被迫吃 Q
      if (
        card.suit === Suit.Spade
        && !ctx.spadeQueenPlayed
        && card.rank > Rank.Queen
      ) {
        danger += 5;
      }
      cost = -(voidBonus * 2 + danger);
    }

    cost += Math.random() * 0.05;

    if (cost < bestCost) {
      bestCost = cost;
      best = card;
    }
  }

  return best;
}

/**
 * AI 出牌：从当前合法牌里挑一张。
 * 只看自己的手牌、本墩与已出的牌（不偷看其他家手牌）。
 */
export function aiChooseCard(
  state: PlayState,
  player: PlayerPosition,
  rules: ScoringRules = DEFAULT_SCORING_RULES,
): Card {
  const legal = legalCards(state, player);
  if (legal.length === 0) {
    throw new Error("aiChooseCard: 无合法牌可出");
  }
  if (legal.length === 1) return legal[0];

  const ctx = buildContext(state, player, rules);
  const plays = state.trick.plays;

  // 领出
  if (plays.length === 0) return chooseLead(ctx, legal);

  const leadSuit = plays[0].card.suit;
  const hand = state.hands[player];
  // 手里有领出花色就必须跟出；否则是缺门垫牌
  const mustFollow = hand.some(card => card.suit === leadSuit);
  return mustFollow
    ? chooseFollow(ctx, legal, leadSuit)
    : chooseDiscard(ctx, legal);
}

/** 是否为草花 2（首墩必须打掉） */
function isClubTwo(card: Card): boolean {
  return card.suit === Suit.Club && card.rank === Rank.Two;
}

/**
 * 一张牌「该传走」的程度：越高越危险，越应该传出去。
 * 黑桃 Q 最该传走；红心是罚分牌；高点数牌容易赢墩吃罚分；
 * 草花 2 虽小，但首墩必须打掉、留着当不了小牌用，
 * 实际价值与草花 K 相当，同样优先传走。
 */
function passDanger(card: Card, rules: ScoringRules): number {
  // 开启 Jack of Diamonds：方块 J 是 -10 分的好牌，绝不传走
  if (rules.jackOfDiamonds && isDiamondJack(card)) return -100;
  // 草花 2 按草花 K 的「危险程度」计
  let score = isClubTwo(card) ? Rank.King : card.rank;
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
export function aiChoosePass(
  hand: Card[],
  rules: ScoringRules = DEFAULT_SCORING_RULES,
): Card[] {
  if (hand.length < PASS_COUNT) {
    throw new Error("aiChoosePass: 手牌不足，无法传牌");
  }
  return [...hand]
    .sort((a, b) => passDanger(b, rules) - passDanger(a, rules))
    .slice(0, PASS_COUNT);
}
