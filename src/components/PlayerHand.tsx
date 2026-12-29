// ============================================================
// 南家手牌 —— 按花色分组展示，可点击选牌
// 样式：src/styles/components/_player-hand.scss（BEM）
// ============================================================

import { useMemo } from "react";
import { type Card, Suit, SUIT_SYMBOL } from "../core/types.ts";
import { type CardGroup, groupCardsBySuit } from "../core/card.ts";
import { cssVars } from "../utils/cssVars.ts";
import CardComponent from "./CardComponent.tsx";

interface PlayerHandProps {
  /** 剩余手牌 */
  cards: Card[];
  /** 当前选中的牌 id */
  selectedCardId?: string | null;
  /** 当前选中的牌 id 集合（可多选，传牌阶段用）；设置后优先于 selectedCardId */
  selectedCardIds?: ReadonlySet<string>;
  /** 当前可合法打出的牌 id 集合；null 表示当前不做限制 */
  legalCardIds?: ReadonlySet<string> | null;
  /** 点击选牌 */
  onSelectCard?: (card: Card) => void;
  /** 手牌区可用宽度（px）：超宽时自动收紧重叠步长 */
  fitWidth?: number;
}

/** 手牌牌的缩放（与 .player-hand__card 的默认尺寸一致） */
const CARD_SCALE = 0.95;
const CARD_W = 71 * CARD_SCALE;
const CARD_H = 96 * CARD_SCALE;
/** 默认重叠步长 */
const STEP = 34;
/** 最紧密的步长 */
const MIN_STEP = 14;
/** 各花色分组之间的间距 */
const GROUP_GAP = 16;

/** 分组标签颜色（深色牌桌上要看得清，取偏亮的同色系） */
const GROUP_COLORS: Record<Suit, string> = {
  [Suit.Spade]: "#cfd8dc",
  [Suit.Heart]: "#ff5252",
  [Suit.Club]: "#7ee787",
  [Suit.Diamond]: "#ffb74d",
};

export default function PlayerHand({
  cards,
  selectedCardId,
  selectedCardIds,
  legalCardIds = null,
  onSelectCard,
  fitWidth,
}: PlayerHandProps) {
  const groups = useMemo<CardGroup[]>(() => groupCardsBySuit(cards), [cards]);

  /** 按可用宽度收紧步长，保证所有牌都能看到 */
  const step = useMemo(() => {
    if (!fitWidth || groups.length === 0) return STEP;
    const totalCards = groups.reduce((sum, group) => sum + group.cards.length, 0);
    const gaps = (groups.length - 1) * GROUP_GAP;
    const available = fitWidth - gaps - groups.length * CARD_W;
    const extra = totalCards - groups.length;
    if (extra <= 0) return STEP;
    const fitted = Math.floor(available / extra);
    return Math.max(MIN_STEP, Math.min(STEP, fitted));
  }, [groups, fitWidth]);

  if (groups.length === 0) {
    return (
      <div className="player-hand player-hand--empty">
        手牌已出完
      </div>
    );
  }

  return (
    <div className="player-hand">
      {groups.map(group => {
        const width = (group.cards.length - 1) * step + CARD_W;
        return (
          <div
            key={group.suit}
            className="player-hand__group"
            style={cssVars({ "--group-color": GROUP_COLORS[group.suit] })}
          >
            <div className="player-hand__group-label">
              <span>{SUIT_SYMBOL[group.suit]}</span>
              <span className="player-hand__group-count">{group.cards.length}</span>
            </div>
            <div
              className="player-hand__cards"
              style={cssVars({
                "--cards-width": `${width}px`,
                "--hand-step": `${step}px`,
                "--hand-height": `${CARD_H}px`,
              })}
            >
              {group.cards.map((card, index) => {
                const illegal = legalCardIds !== null && !legalCardIds.has(card.id);
                const selected = selectedCardIds
                  ? selectedCardIds.has(card.id)
                  : selectedCardId === card.id;
                return (
                  <div
                    key={card.id}
                    className={illegal
                      ? "player-hand__card player-hand__card--illegal"
                      : "player-hand__card"}
                    style={cssVars({ "--card-index": index })}
                    data-hand-card-id={card.id}
                  >
                    <CardComponent
                      card={card}
                      small={true}
                      selected={selected}
                      onClick={!illegal && onSelectCard ? () => onSelectCard(card) : undefined}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
