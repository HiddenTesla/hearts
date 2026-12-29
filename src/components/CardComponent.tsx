// ============================================================
// 单张卡牌 SVG 渲染组件（牌面风格沿用 shengji）
// ============================================================

import { type CSSProperties } from "react";
import { type Card, Suit, SUIT_SYMBOL, RANK_NAME } from "../core/types.ts";

interface CardComponentProps {
  card: Card;
  /** false = 显示牌背 */
  faceUp?: boolean;
  selected?: boolean;
  /** 小号牌（手牌 / 出牌区） */
  small?: boolean;
  /** 额外缩放（1 = 不缩放） */
  scale?: number;
  /**
   * 花色显示在点数右侧（东 / 西家竖排翻开时只露出牌顶一小条，
   * 花色在点数下方会看不见）
   */
  inlineSuit?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}

const CARD_WIDTH = 71;
const CARD_HEIGHT = 96;
const CARD_RADIUS = 6;

/** 牌面颜色 —— 四花色各不同 */
function cardColor(suit: Suit): string {
  switch (suit) {
    case Suit.Spade: return "#111111";
    case Suit.Heart: return "#c62828";
    case Suit.Club: return "#1b5e20";
    case Suit.Diamond: return "#e65100";
  }
}

/** 渲染花色小符号 */
function SuitSymbol({ suit, x, y, size }: {
  suit: Suit;
  x: number;
  y: number;
  size: number;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={cardColor(suit)}
      textAnchor="middle"
      dominantBaseline="central"
      fontFamily="Arial, sans-serif"
    >
      {SUIT_SYMBOL[suit]}
    </text>
  );
}

/** 卡牌背面图案 */
function CardBack() {
  return (
    <g>
      <defs>
        <pattern
          id="cardBackPattern"
          x={0}
          y={0}
          width={14}
          height={14}
          patternUnits="userSpaceOnUse"
        >
          <rect width={14} height={14} fill="#1565c0" />
          <rect x={3} y={3} width={8} height={8} fill="#1976d2" rx={1} />
        </pattern>
      </defs>
      <rect
        x={0}
        y={0}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        rx={CARD_RADIUS}
        ry={CARD_RADIUS}
        fill="#1565c0"
      />
      <rect
        x={3}
        y={3}
        width={CARD_WIDTH - 6}
        height={CARD_HEIGHT - 6}
        rx={CARD_RADIUS - 2}
        ry={CARD_RADIUS - 2}
        fill="none"
        stroke="#42a5f5"
        strokeWidth={1.5}
      />
      <rect
        x={8}
        y={8}
        width={CARD_WIDTH - 16}
        height={CARD_HEIGHT - 16}
        rx={3}
        ry={3}
        fill="url(#cardBackPattern)"
      />
      <text
        x={CARD_WIDTH / 2}
        y={CARD_HEIGHT / 2}
        fontSize={24}
        fill="#42a5f5"
        textAnchor="middle"
        dominantBaseline="central"
        opacity={0.8}
      >
        ♥
      </text>
    </g>
  );
}

/** 标准牌面 —— 左上角点数 + 花色，中央大花色 */
function NormalFace({ card, small, inlineSuit }: {
  card: Card;
  small?: boolean;
  inlineSuit?: boolean;
}) {
  const color = cardColor(card.suit);
  const rankName = RANK_NAME[card.rank];
  const suitSymbol = SUIT_SYMBOL[card.suit];

  const rankSize = small ? 23 : 20;
  const suitCornerSize = small ? 18 : 15;
  const centerSize = small ? 40 : 42;
  const cornerX = 12;
  const rankY = 26;
  const suitY = 43;
  // 紧凑模式（花色在点数右侧）
  const inlineRankSize = small ? 22 : 20;
  const inlineSuitSize = small ? 17 : 15;
  const inlineY = 21;
  const inlineSuitX = rankName.length > 1 ? 45 : 32;

  return (
    <g>
      <rect
        x={0}
        y={0}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        rx={CARD_RADIUS}
        ry={CARD_RADIUS}
        fill="#fff"
        stroke="#ccc"
        strokeWidth={1}
      />
      {inlineSuit
        ? (
          <>
            {/* 紧凑模式：点数与花色同一行（东 / 西家竖排只露出牌顶一条） */}
            <text
              x={7}
              y={inlineY}
              fontSize={inlineRankSize}
              fill={color}
              fontWeight="bold"
              dominantBaseline="central"
              fontFamily="Arial, sans-serif"
            >
              {rankName}
            </text>
            <SuitSymbol
              suit={card.suit}
              x={inlineSuitX}
              y={inlineY}
              size={inlineSuitSize}
            />
          </>
        )
        : (
          <>
            <text
              x={cornerX}
              y={rankY}
              fontSize={rankSize}
              fill={color}
              fontWeight="bold"
              fontFamily="Arial, sans-serif"
            >
              {rankName}
            </text>
            <SuitSymbol suit={card.suit} x={cornerX + 8} y={suitY} size={suitCornerSize} />
          </>
        )}
      <text
        x={CARD_WIDTH / 2}
        y={CARD_HEIGHT / 2 + 2}
        fontSize={centerSize}
        fill={color}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="Arial, sans-serif"
      >
        {suitSymbol}
      </text>
      {!small && (
        <>
          <text
            x={CARD_WIDTH - cornerX}
            y={CARD_HEIGHT - rankY + 4}
            fontSize={rankSize}
            fill={color}
            fontWeight="bold"
            fontFamily="Arial, sans-serif"
            textAnchor="end"
            transform={`rotate(180, ${CARD_WIDTH - cornerX}, ${CARD_HEIGHT - rankY + 4})`}
          >
            {rankName}
          </text>
          <SuitSymbol
            suit={card.suit}
            x={CARD_WIDTH - cornerX - 8}
            y={CARD_HEIGHT - suitY + 2}
            size={suitCornerSize}
          />
        </>
      )}
    </g>
  );
}

export default function CardComponent({
  card,
  faceUp = true,
  selected = false,
  small = false,
  scale,
  inlineSuit = false,
  onClick,
  style,
}: CardComponentProps) {
  const s = scale ?? (small ? 0.95 : 1);
  const className = [
    "card",
    onClick ? "card--clickable" : "",
    selected ? "card--selected" : "",
  ].filter(Boolean).join(" ");

  return (
    <svg
      width={CARD_WIDTH * s}
      height={CARD_HEIGHT * s}
      viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`}
      className={className}
      data-card-id={card.id}
      style={style}
      onClick={onClick}
    >
      {faceUp
        ? <NormalFace card={card} small={small} inlineSuit={inlineSuit} />
        : <CardBack />}
    </svg>
  );
}
