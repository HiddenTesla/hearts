// ============================================================
// App 层共享类型（从 App.tsx 拆出）
// ============================================================

import { type PassDirection } from "../core/pass.ts";
import { type PlayState } from "../core/play.ts";
import { type Card, type Hands } from "../core/types.ts";

/**
 * 撤销快照：
 * - play：一次出牌前的出牌状态（玩家与 AI 的出牌都会记录）；
 * - pass：一次传牌前的传牌阶段状态（撤销后回到重新选 3 张牌）。
 */
export type UndoSnapshot =
  | {
    kind: "play";
    /** 是否由玩家（手动）做出；false = AI 动作 */
    manual: boolean;
    /** 该动作打出的牌（撤销回到出牌前时自动选中） */
    played?: Card[];
    /** 动作前的出牌状态 */
    state: PlayState;
  }
  | {
    kind: "pass";
    /** 传牌前的传牌阶段状态（发牌后的原始手牌 + 方向） */
    state: PassPhase;
  };

/** 传牌阶段：发牌后、出牌前，等待四家同时各选出 3 张牌传出 */
export interface PassPhase {
  /** 局号（从 1 开始），决定本局的传牌方向 */
  round: number;
  /** 本局传牌方向 */
  direction: PassDirection;
  /** 发牌后的手牌（传牌尚未发生） */
  hands: Hands;
}

/** 收牌确认阶段：传牌已完成、出牌之前，标出收到的 3 张牌，确认后才开始出牌 */
export interface ReceivedPhase {
  /** 传牌完成后的手牌 */
  hands: Hands;
  /** 本方（南家）收到的 3 张牌的 id */
  receivedIds: string[];
}
