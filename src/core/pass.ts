// ============================================================
// 传牌（passing）
//
// 规则：
//   - 每局发牌完毕、出牌之前，四家同时各选出 3 张牌传给指定方位；
//   - 第 1 局传给左边、第 2 局传给右边、第 3 局传给对面、第 4 局不传牌，
//     按这 4 局循环往复；
//   - 四家是同时选牌的：每家选出的都是自己刚发到的牌，
//     所以别人传来的牌不会被再传出去。
//
// 「左边」= 顺时针下一位（本方（南）的左边是西家），「右边」= 顺时针上一位（东家）。
// ============================================================

import {
  type Card,
  type Hands,
  type PlayerPosition,
  PlayerPosition as Pos,
  CLOCKWISE_ORDER,
} from "./types.ts";

/** 每局要传出的张数 */
export const PASS_COUNT = 3;

/** 传牌方向 */
export enum PassDirection {
  /** 传给左边（顺时针下一位） */
  Left = "left",
  /** 传给右边（顺时针上一位） */
  Right = "right",
  /** 传给对面 */
  Across = "across",
}

/** 传牌方向的中文名 */
export const PASS_DIRECTION_NAME_ZH: Record<PassDirection, string> = {
  [PassDirection.Left]: "左边",
  [PassDirection.Right]: "右边",
  [PassDirection.Across]: "对面",
};

/**
 * 每局的传牌方向（4 局一循环）：
 * 第 1 局左、第 2 局右、第 3 局对面、第 4 局不传牌（null）。
 */
export const PASS_CYCLE: readonly (PassDirection | null)[] = [
  PassDirection.Left,
  PassDirection.Right,
  PassDirection.Across,
  null,
];

/** 第 round 局（从 1 开始）的传牌方向；null = 本局不传牌 */
export function passDirectionForRound(round: number): PassDirection | null {
  const index = (Math.max(round, 1) - 1) % PASS_CYCLE.length;
  return PASS_CYCLE[index] ?? null;
}

/** 传牌的目标：Left = 顺时针下一位，Right = 顺时针上一位，Across = 对面（隔一位） */
export function passReceiver(from: PlayerPosition, direction: PassDirection): PlayerPosition {
  const index = CLOCKWISE_ORDER.indexOf(from);
  if (index < 0) return CLOCKWISE_ORDER[0];
  let offset: number;
  if (direction === PassDirection.Left) offset = 1;
  else if (direction === PassDirection.Right) offset = CLOCKWISE_ORDER.length - 1;
  else offset = 2;
  return CLOCKWISE_ORDER[(index + offset) % CLOCKWISE_ORDER.length];
}

/** 各家本局选出的传牌（每家恰好 PASS_COUNT 张） */
export type PassPicks = Record<PlayerPosition, Card[]>;

/** 从自己的手牌里去掉传出的牌，再添上收到的牌 */
function handAfterPass(hand: Card[], given: Card[], received: Card[]): Card[] {
  const givenIds = new Set(given.map(card => card.id));
  return [...hand.filter(card => !givenIds.has(card.id)), ...received];
}

/**
 * 执行传牌：四家同时把各自选出的牌交给 passReceiver 指定的接收方。
 * 所有选牌都必须在传牌前的手牌里（别人传来的牌不能再传出去）。
 */
export function applyPass(hands: Hands, picks: PassPicks, direction: PassDirection): Hands {
  // 先校验：每家张数正确，且选出的牌都在自己手里
  for (const player of CLOCKWISE_ORDER) {
    const chosen = picks[player];
    if (chosen.length !== PASS_COUNT) {
      throw new Error(`applyPass: ${player} 需恰好传出 ${PASS_COUNT} 张牌`);
    }
    const ownIds = new Set(hands[player].map(card => card.id));
    for (const card of chosen) {
      if (!ownIds.has(card.id)) {
        throw new Error(`applyPass: ${player} 选出了不在自己手里的牌 ${card.id}`);
      }
    }
  }

  const incoming: Record<PlayerPosition, Card[]> = {
    [Pos.South]: [],
    [Pos.West]: [],
    [Pos.North]: [],
    [Pos.East]: [],
  };
  for (const from of CLOCKWISE_ORDER) {
    incoming[passReceiver(from, direction)].push(...picks[from]);
  }

  return {
    [Pos.South]: handAfterPass(hands[Pos.South], picks[Pos.South], incoming[Pos.South]),
    [Pos.West]: handAfterPass(hands[Pos.West], picks[Pos.West], incoming[Pos.West]),
    [Pos.North]: handAfterPass(hands[Pos.North], picks[Pos.North], incoming[Pos.North]),
    [Pos.East]: handAfterPass(hands[Pos.East], picks[Pos.East], incoming[Pos.East]),
  };
}
