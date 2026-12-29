// ============================================================
// App 层共享类型（从 App.tsx 拆出）
// ============================================================

import { type PlayState } from "../core/play.ts";
import { type Card } from "../core/types.ts";

/** 撤销快照：记录一次出牌前的完整状态（玩家与 AI 的动作均记录） */
export interface UndoSnapshot {
  /** 是否由玩家（手动）做出；false = AI 动作 */
  manual: boolean;
  /** 该动作打出的牌（撤销回到出牌前时自动选中） */
  played?: Card[];
  /** 动作前的出牌状态 */
  state: PlayState;
}
