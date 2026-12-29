// ============================================================
// 东 / 西 / 北家手牌 —— 只显示牌背（红心大战对手手牌不可见）
// 样式：src/styles/components/_opponent-hand.scss（BEM）
// ============================================================

import { type Card, type PlayerPosition, POSITION_NAME_ZH } from "../core/types.ts";
import { cssVars } from "../utils/cssVars.ts";
import CardComponent from "./CardComponent.tsx";

interface OpponentHandProps {
  position: PlayerPosition;
  /** 剩余手牌 */
  cards: Card[];
}

/** 牌背缩放 */
const CARD_SCALE = 0.95;
const CARD_W = 71 * CARD_SCALE;
const CARD_H = 96 * CARD_SCALE;
/** 横排（北家）重叠步长 */
const OVERLAP_H = 26;
/** 竖排（东西家）重叠步长 */
const OVERLAP_V = 22;

export default function OpponentHand({ position, cards }: OpponentHandProps) {
  const isSide = position === "E" || position === "W";
  const count = cards.length;
  const label = POSITION_NAME_ZH[position];

  if (count === 0) {
    return (
      <div
        className="opponent-hand"
        data-player-hand={position}
      >
        <div className="label-row">
          <span className="label-row__name">{label}</span>
        </div>
        <div className={isSide
          ? "opponent-hand__empty opponent-hand__empty--side"
          : "opponent-hand__empty"}
        >
          已出完
        </div>
      </div>
    );
  }

  const geometryStyle = cssVars({
    "--back-overlap": `${OVERLAP_H}px`,
    "--back-overlap-v": `${OVERLAP_V}px`,
    "--side-col-width": `${CARD_W}px`,
    "--back-height": `${CARD_H}px`,
  });

  return (
    <div className="opponent-hand" data-player-hand={position} style={geometryStyle}>
      <div className="label-row">
        <span className="label-row__name">{label}</span>
        <span className="opponent-hand__count">{count} 张</span>
      </div>
      {isSide
        ? (
          <div
            className="opponent-hand__back-stack opponent-hand__back-stack--vertical"
            style={cssVars({ "--stack-height": `${(count - 1) * OVERLAP_V + CARD_H}px` })}
          >
            {cards.map((card, index) => (
              <div
                key={card.id}
                className="opponent-hand__back-card opponent-hand__back-card--vertical"
                style={cssVars({ "--card-index": index })}
              >
                <CardComponent card={card} faceUp={false} small={true} />
              </div>
            ))}
          </div>
        )
        : (
          <div
            className="opponent-hand__back-stack"
            style={cssVars({ "--stack-width": `${(count - 1) * OVERLAP_H + CARD_W}px` })}
          >
            {cards.map((card, index) => (
              <div
                key={card.id}
                className="opponent-hand__back-card"
                style={cssVars({ "--card-index": index })}
              >
                <CardComponent card={card} faceUp={false} small={true} />
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
