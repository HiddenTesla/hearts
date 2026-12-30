// ============================================================
// 出牌区 —— 牌桌中央显示本墩四家的出牌
// 布局：北在上、南在下、西在左、东在右，中央为墩信息
// 样式：src/styles/components/_trick-area.scss（BEM）
// ============================================================

import { useState } from "react";
import { type Card, type PlayerPosition, PlayerPosition as Pos, POSITION_NAME_ZH } from "../core/types.ts";
import { type Trick } from "../core/play.ts";
import { type ScoringRules, trickPenalty } from "../core/score.ts";
import { cssVars } from "../utils/cssVars.ts";
import CardComponent from "./CardComponent.tsx";

interface TrickAreaProps {
  /** 当前墩 */
  trick: Trick;
  /** 轮到谁出牌 */
  turn: PlayerPosition;
  /** 整局是否结束 */
  over: boolean;
  /** 上一墩（第 1 墩为 null） */
  lastTrick: Trick | null;
  /** 当前计分规则（影响本墩得分的显示，如方块 J 为 -10 分） */
  rules: ScoringRules;
  /** 正在播放收墩飞行动画的牌 id */
  animatingCardIds: ReadonlySet<string>;
}

/** 出牌区牌面缩放 */
const CARD_SCALE = 0.62;

/** 四家在本墩中的方位 */
const SLOTS: { player: PlayerPosition; col: number; row: number }[] = [
  { player: Pos.North, col: 2, row: 1 },
  { player: Pos.West, col: 1, row: 2 },
  { player: Pos.East, col: 3, row: 2 },
  { player: Pos.South, col: 2, row: 3 },
];

/** 「轮到谁出牌」箭头：指向该玩家所在方位 */
const TURN_ARROW: Record<PlayerPosition, string> = {
  [Pos.North]: "▲",
  [Pos.South]: "▼",
  [Pos.West]: "◀",
  [Pos.East]: "▶",
};

export default function TrickArea({
  trick,
  turn,
  over,
  lastTrick,
  rules,
  animatingCardIds,
}: TrickAreaProps) {
  const played = trick.plays.length;
  /** 本墩的得分（红心 1 分 / 黑桃 Q 13 分；开启 Jack of Diamonds 时方块 J 为 -10 分） */
  const trickPoints = trickPenalty(trick, rules);
  /**
   * 「显示上墩」手动开关（仅界面状态，不参与撤销）：
   * 勾选后上一墩的牌显示在左侧（保持清晰），本墩半透明显示。
   */
  const [showLast, setShowLast] = useState(false);
  /** 勾选后实际要并排显示的上一墩；未勾选 / 无上一墩时为 null */
  const shownLast = showLast && lastTrick !== null && lastTrick.plays.length > 0
    ? lastTrick
    : null;
  const lastWinner = lastTrick?.winner ?? null;

  return (
    <div className="trick-area">
      {SLOTS.map(slot => {
        const play = trick.plays.find(p => p.player === slot.player);
        const lastPlay = shownLast?.plays.find(p => p.player === slot.player);
        const isTurn = !over && turn === slot.player;
        return (
          <div
            key={slot.player}
            className="trick-area__slot"
            style={cssVars({ "--slot-col": slot.col, "--slot-row": slot.row })}
          >
            <PlaySlot
              player={slot.player}
              play={play}
              isTurn={isTurn}
              lastCard={lastPlay?.card ?? null}
              lastIsLead={shownLast?.leadPlayer === slot.player}
              lastIsWinner={shownLast?.winner === slot.player}
              dimCurrent={shownLast !== null}
              animatingCardIds={animatingCardIds}
            />
          </div>
        );
      })}

      {/* 中央：墩信息 */}
      <div className="trick-area__center">
        <div className="trick-area__trick-no">第 {trick.number} 墩</div>
        <div className="trick-area__played">
          已出 {played} / 4 张
          {trickPoints !== 0 && (
            <span className={trickPoints < 0
              ? "trick-area__points trick-area__points--negative"
              : "trick-area__points"}
            >
              · 本墩 {trickPoints} 分
            </span>
          )}
        </div>
        <div className="trick-area__leader">
          {over
            ? "本局结束"
            : trick.winner
              ? `本墩赢家 ${POSITION_NAME_ZH[trick.winner]}`
              : `轮到 ${POSITION_NAME_ZH[turn]}`}
        </div>
        {lastWinner && (
          <div className="trick-area__last">
            上墩赢家 {POSITION_NAME_ZH[lastWinner]}
          </div>
        )}
        {lastTrick && (
          <label
            className="trick-area__last-check"
            title="勾选后：左侧显示上一墩的牌，本墩半透明显示"
          >
            <input
              type="checkbox"
              className="trick-area__last-checkbox"
              checked={showLast}
              onChange={event => setShowLast(event.target.checked)}
            />
            <span className="trick-area__last-check-label">显示上墩</span>
          </label>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------

/**
 * 单个出牌位：本墩的牌；勾选「显示上墩」时左侧再并排显示上一墩的牌
 * （上一墩保持清晰并标出领出 / 赢家，本墩半透明显示）。
 */
function PlaySlot({
  player,
  play,
  isTurn,
  lastCard,
  lastIsLead,
  lastIsWinner,
  dimCurrent,
  animatingCardIds,
}: {
  player: PlayerPosition;
  play: { player: PlayerPosition; card: Card } | undefined;
  isTurn: boolean;
  /** 上一墩该家出的牌（未勾选「显示上墩」时为 null） */
  lastCard: Card | null;
  /** 上一墩是否是这家领出 */
  lastIsLead: boolean;
  /** 上一墩是否是这家大出（赢墩） */
  lastIsWinner: boolean;
  /** 本墩的牌是否虚化（勾选「显示上墩」时） */
  dimCurrent: boolean;
  animatingCardIds: ReadonlySet<string>;
}) {
  return (
    <div className="play-slot">
      <div className="play-slot__label">
        {POSITION_NAME_ZH[player]}
        {isTurn && (
          <span className="play-slot__arrow">{TURN_ARROW[player]}</span>
        )}
      </div>
      <div className={lastCard
        ? "play-slot__cards-row play-slot__cards-row--compare"
        : "play-slot__cards-row"}
      >
        {/* 左：上一墩（保持清晰） */}
        {lastCard && (
          <div className="play-slot__cards play-slot__cards--last">
            <div className="play-slot__card">
              <CardComponent card={lastCard} scale={CARD_SCALE} />
            </div>
            {lastIsLead && (
              <span
                className="play-slot__last-tag play-slot__last-tag--lead"
                title="上一墩领出"
              >
                首
              </span>
            )}
            {lastIsWinner && (
              <span
                className="play-slot__last-tag play-slot__last-tag--win"
                title="上一墩赢家"
              >
                赢
              </span>
            )}
          </div>
        )}

        {/* 右：本墩（勾选时虚化） */}
        {lastCard && <span className="play-slot__divider" />}
        <div className={dimCurrent && play
          ? "play-slot__cards play-slot__cards--dim"
          : "play-slot__cards"}
        >
          {play
            ? (
              <div
                className={animatingCardIds.has(play.card.id)
                  ? "play-slot__card play-slot__card--animating"
                  : "play-slot__card"}
                data-play-card-id={play.card.id}
              >
                <CardComponent card={play.card} scale={CARD_SCALE} />
              </div>
            )
            : <div className="play-slot__empty" />}
        </div>
      </div>
    </div>
  );
}
