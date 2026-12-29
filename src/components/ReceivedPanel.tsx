// ============================================================
// 收牌提示：传牌完成后、出牌之前，标出本局收到的 3 张牌
// 样式：src/styles/components/_received-panel.scss（BEM）
// ============================================================

import {
  type Card,
  RANK_NAME,
  SUIT_SYMBOL,
} from "../core/types.ts";

interface ReceivedPanelProps {
  /** 本方（南家）收到的牌 */
  received: Card[];
}

export default function ReceivedPanel({ received }: ReceivedPanelProps) {
  return (
    <div className="received-panel">
      <div className="received-panel__title">传牌完成</div>
      <div className="received-panel__text">你收到的牌（已在下放手牌中标出）：</div>
      <div className="received-panel__cards">
        {received.map(card => (
          <span key={card.id} className="received-panel__card">
            {`${SUIT_SYMBOL[card.suit]} ${RANK_NAME[card.rank]}`}
          </span>
        ))}
      </div>
      <div className="received-panel__hint">确认后开始出牌</div>
    </div>
  );
}
