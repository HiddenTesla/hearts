// ============================================================
// 东 / 西 / 北家手牌（支持显示 / 隐藏切换）
//
// 翻开时：
//   - 北家与南家一致 —— 按花色横向分组显示
//   - 东/西家按花色分为若干竖列，同一花色内竖排，逐张可见点数与花色
// 样式：src/styles/components/_opponent-hand.scss（BEM）
// ============================================================

import { useMemo } from "react";
import {
  type Card,
  type PlayerPosition,
  Suit,
  SUIT_SYMBOL,
  POSITION_NAME_ZH,
} from "../core/types.ts";
import { type CardGroup, groupCardsBySuit } from "../core/card.ts";
import { cssVars } from "../utils/cssVars.ts";
import CardComponent from "./CardComponent.tsx";
import PlayerHand from "./PlayerHand.tsx";

interface OpponentHandProps {
  position: PlayerPosition;
  /** 剩余手牌 */
  cards: Card[];
  /** 是否翻开（显示牌面） */
  faceUp: boolean;
  /** 切换显示 / 隐藏 */
  onToggleVisibility: () => void;
}

/** 牌面缩放 */
const CARD_SCALE = 0.95;
const CARD_W = 71 * CARD_SCALE;
const CARD_H = 96 * CARD_SCALE;
/** 横排（北家）牌背重叠步长 */
const OVERLAP_H = 26;
/** 竖排（东西家）牌背重叠步长 */
const OVERLAP_V = 22;
/** 东 / 西家翻开时：同一花色内竖排的步长（只露出牌顶一条：点数 + 花色） */
const SIDE_STEP_Y = 42;
/** 东 / 西家翻开时：每列最多张数，超出则同一花色拆成多列 */
const SIDE_ROWS_PER_COL = 6;

/** 分组标签颜色（与南家手牌一致） */
const GROUP_COLORS: Record<Suit, string> = {
  [Suit.Spade]: "#cfd8dc",
  [Suit.Heart]: "#ff5252",
  [Suit.Club]: "#7ee787",
  [Suit.Diamond]: "#ffb74d",
};

export default function OpponentHand({
  position,
  cards,
  faceUp,
  onToggleVisibility,
}: OpponentHandProps) {
  const isSide = position === "E" || position === "W";
  const count = cards.length;
  const label = POSITION_NAME_ZH[position];
  const groups = useMemo<CardGroup[]>(() => groupCardsBySuit(cards), [cards]);

  const labelRow = (
    <div className="label-row">
      <span className="label-row__name">{label}</span>
      <span className="opponent-hand__count">{count} 张</span>
      <button
        type="button"
        className={faceUp
          ? "label-row__toggle label-row__toggle--on"
          : "label-row__toggle"}
        onClick={onToggleVisibility}
      >
        {faceUp ? "隐藏" : "显示"}
      </button>
    </div>
  );

  if (count === 0) {
    return (
      <div
        className="opponent-hand"
        data-player-hand={position}
      >
        {labelRow}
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
    "--side-step": `${SIDE_STEP_Y}px`,
  });

  return (
    <div
      className={faceUp ? "opponent-hand opponent-hand--faceup" : "opponent-hand"}
      data-player-hand={position}
      style={geometryStyle}
    >
      {labelRow}
      {faceUp
        ? (isSide
          ? <SideGroupColumns groups={groups} />
          : <PlayerHand cards={cards} />)
        : (isSide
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
          ))}
    </div>
  );
}

/** 东 / 西家翻开：按花色分列，同一花色内竖排（必要时同花色拆成多列） */
function SideGroupColumns({ groups }: { groups: CardGroup[] }) {
  return (
    <div className="side-columns">
      {groups.map(group => {
        const colCount = Math.max(1, Math.ceil(group.cards.length / SIDE_ROWS_PER_COL));
        const rows = Math.min(group.cards.length, SIDE_ROWS_PER_COL);
        const height = (rows - 1) * SIDE_STEP_Y + CARD_H;
        return (
          <div
            key={group.suit}
            className="side-columns__group"
          >
            <div
              className="group-label"
              style={cssVars({ "--group-color": GROUP_COLORS[group.suit] })}
            >
              <span>{SUIT_SYMBOL[group.suit]}</span>
              <span className="group-label__count">{group.cards.length}</span>
            </div>

            <div className="side-columns__cols">
              {Array.from({ length: colCount }).map((_, ci) => (
                <div
                  key={ci}
                  className="side-columns__col"
                  style={cssVars({ "--col-height": `${height}px` })}
                >
                  {group.cards
                    .slice(ci * SIDE_ROWS_PER_COL, (ci + 1) * SIDE_ROWS_PER_COL)
                    .map((card, i) => (
                      <div
                        key={card.id}
                        className="side-columns__card"
                        style={cssVars({ "--card-index": i })}
                      >
                        <CardComponent card={card} small={true} inlineSuit={true} />
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
