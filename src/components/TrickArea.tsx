// ============================================================
// 出牌区 —— 牌桌中央显示本墩四家的出牌
// 布局：北在上、南在下、西在左、东在右，中央为墩信息
// 样式：src/styles/components/_trick-area.scss（BEM）
// ============================================================

import { type PlayerPosition, PlayerPosition as Pos, POSITION_NAME_ZH } from "../core/types.ts";
import { type Trick } from "../core/play.ts";
import { trickPenalty } from "../core/score.ts";
import { cssVars } from "../utils/cssVars.ts";
import CardComponent from "./CardComponent.tsx";

interface TrickAreaProps {
  /** 当前墩 */
  trick: Trick;
  /** 轮到谁出牌 */
  turn: PlayerPosition;
  /** 整局是否结束 */
  over: boolean;
  /** 上一墩的赢家 */
  lastWinner?: PlayerPosition | null;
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
  lastWinner = null,
  animatingCardIds,
}: TrickAreaProps) {
  const played = trick.plays.length;
  /** 本墩的 penalty point（红心 1 分 / 黑桃 Q 13 分） */
  const trickPoints = trickPenalty(trick);

  return (
    <div className="trick-area">
      {SLOTS.map(slot => {
        const play = trick.plays.find(p => p.player === slot.player);
        const isTurn = !over && turn === slot.player;
        return (
          <div
            key={slot.player}
            className="trick-area__slot"
            style={cssVars({ "--slot-col": slot.col, "--slot-row": slot.row })}
          >
            <div className="play-slot">
              <div className="play-slot__label">
                {POSITION_NAME_ZH[slot.player]}
                {isTurn && (
                  <span className="play-slot__arrow">{TURN_ARROW[slot.player]}</span>
                )}
              </div>
              <div className="play-slot__cards">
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
      })}

      {/* 中央：墩信息 */}
      <div className="trick-area__center">
        <div className="trick-area__trick-no">第 {trick.number} 墩</div>
        <div className="trick-area__played">
          已出 {played} / 4 张
          {trickPoints > 0 && (
            <span className="trick-area__points">· 本墩 {trickPoints} 分</span>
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
      </div>
    </div>
  );
}
