// ============================================================
// 传牌提示：发牌后、出牌前，各家同时传 3 张牌
// 样式：src/styles/components/_pass-panel.scss（BEM）
// ============================================================

import {
  type PlayerPosition,
  POSITION_NAME_ZH,
} from "../core/types.ts";
import {
  type PassDirection,
  PASS_COUNT,
  PASS_DIRECTION_NAME_ZH,
} from "../core/pass.ts";

interface PassPanelProps {
  /** 局号（从 1 开始） */
  round: number;
  /** 本局传牌方向 */
  direction: PassDirection;
  /** 本方（南家）要把牌传给谁 */
  receiver: PlayerPosition;
  /** 本方已选中的张数 */
  selectedCount: number;
}

export default function PassPanel({
  round,
  direction,
  receiver,
  selectedCount,
}: PassPanelProps) {
  return (
    <div className="pass-panel">
      <div className="pass-panel__title">传牌</div>
      <div className="pass-panel__text">
        {`第 ${round} 局：四家同时各传 ${PASS_COUNT} 张牌`}
      </div>
      <div className="pass-panel__text">
        {`你把 ${PASS_COUNT} 张牌传给${PASS_DIRECTION_NAME_ZH[direction]}的`}
        {`${POSITION_NAME_ZH[receiver]}家`}
      </div>
      <div className="pass-panel__count">
        {`已选 ${selectedCount} / ${PASS_COUNT}`}
      </div>
    </div>
  );
}
