// ============================================================
// 计牌器 —— 查看「已出牌 / 剩余牌」（参考 shengji 记牌器）
// 一副牌每种牌只有 1 张：剩余 = 全副牌 − 已出 − 该视角的手牌（即自己看不到的牌）。
// 按花色分四行（顺序同手牌：红心 → 黑桃 → 梅花 → 方块），每行 A→2 从大到小。
// 罚分牌（红心 / 黑桃 Q）高亮标出。
// 样式：src/styles/components/_card-tracker-dialog.scss（BEM）
// ============================================================

import { useMemo, useState } from "react";
import {
  type Card,
  type Hands,
  type PlayerPosition,
  PlayerPosition as Pos,
  POSITION_NAME_ZH,
  Rank,
  RANK_NAME,
  SUIT_DISPLAY_ORDER,
  SUIT_NAME_ZH,
  SUIT_SYMBOL,
  Suit,
} from "../core/types.ts";
import { cardPenalty } from "../core/score.ts";
import { cssVars } from "../utils/cssVars.ts";

interface CardTrackerDialogProps {
  open: boolean;
  /** 本局已经出的牌（含已收的墩与当前墩已出的牌） */
  plays: Card[];
  /** 四家当前手牌（用于按视角排除本家手牌） */
  hands: Hands;
  /** 是否开启 Jack of Diamonds（方块 J 为 -10 分） */
  jackOfDiamonds: boolean;
  onClose: () => void;
}

/** 视角列表的顺序（南 → 西 → 北 → 东） */
const SEAT_ORDER: PlayerPosition[] = [
  Pos.South,
  Pos.West,
  Pos.North,
  Pos.East,
];

/** 视角：某一家（排除该家手牌）或裁判（不减任何手牌） */
type TrackerView = PlayerPosition | "referee";

/** 全副牌张数（一副 52 张，每种牌 1 张） */
const TOTAL_CARDS = 52;

/** 点数从大到小 */
const RANK_ORDER: Rank[] = [
  Rank.Ace,
  Rank.King,
  Rank.Queen,
  Rank.Jack,
  Rank.Ten,
  Rank.Nine,
  Rank.Eight,
  Rank.Seven,
  Rank.Six,
  Rank.Five,
  Rank.Four,
  Rank.Three,
  Rank.Two,
];

/** 深色背景上的花色文字颜色（与 shengji 记牌器一致） */
const SUIT_TEXT_COLOR: Record<Suit, string> = {
  [Suit.Spade]: "#f2f2f2",
  [Suit.Heart]: "#ff6b6b",
  [Suit.Club]: "#7bd88f",
  [Suit.Diamond]: "#ffb74d",
};

/** 花色 + 点数的牌 id（与 core/deck.ts 的生成规则一致） */
function cardIdOf(suit: Suit, rank: Rank): string {
  return `${suit}-${rank}`;
}

export default function CardTrackerDialog({
  open,
  plays,
  hands,
  jackOfDiamonds,
  onClose,
}: CardTrackerDialogProps) {
  /** 视角：默认本方（南家），剩余 = 对手手里看不到的牌；裁判 = 不排除任何手牌 */
  const [seat, setSeat] = useState<TrackerView>(Pos.South);

  /** 已出牌的 id 集合 */
  const playedIds = useMemo(
    () => new Set(plays.map(card => card.id)),
    [plays],
  );
  /** 该视角玩家手中牌的 id 集合（裁判视角为空） */
  const seatHandIds = useMemo<ReadonlySet<string>>(
    () => (seat === "referee"
      ? new Set<string>()
      : new Set(hands[seat].map(card => card.id))),
    [hands, seat],
  );

  if (!open) return null;

  const seatName = seat === "referee" ? "裁判" : `${POSITION_NAME_ZH[seat]}家`;
  const seatHandSize = seat === "referee" ? 0 : hands[seat].length;
  const remaining = TOTAL_CARDS - plays.length - seatHandSize;

  /** 某张牌是否已出（0 / 1） */
  const playedOf = (suit: Suit, rank: Rank) =>
    playedIds.has(cardIdOf(suit, rank)) ? 1 : 0;
  /** 某张牌还剩几张是「看不到的」（排除已出与该视角玩家的手牌；0 / 1） */
  const unseenOf = (suit: Suit, rank: Rank) =>
    Math.max(
      0,
      1 - playedOf(suit, rank) - (seatHandIds.has(cardIdOf(suit, rank)) ? 1 : 0),
    );

  return (
    <div className="dialog-mask" onClick={onClose}>
      <div
        className="dialog card-tracker-dialog"
        onClick={event => event.stopPropagation()}
      >
        <div className="dialog__title">计牌器</div>
        <div className="card-tracker__hint">
          {(seat === "referee"
            ? "剩余 = 全副牌(52) − 已出"
            : `剩余 = 全副牌(52) − 已出 − ${seatName}手牌`)
            + "（自己看不到的牌）；红心与黑桃 Q 为罚分牌，已高亮。"
            + (jackOfDiamonds ? "方块 J 为 -10 分（不算罚分牌）。" : "")}
        </div>

        <div className="tracker">
          {/* 视角切换：剩余 = 全副牌 − 已出 − 本家手牌 */}
          <div className="tracker__perspective">
            <span className="tracker__perspective-label">视角</span>
            {SEAT_ORDER.map(pos => (
              <button
                key={pos}
                type="button"
                className={pos === seat
                  ? "tracker-seat tracker-seat--active"
                  : "tracker-seat"}
                onClick={() => setSeat(pos)}
              >
                {POSITION_NAME_ZH[pos]}家
              </button>
            ))}
            <button
              type="button"
              className={seat === "referee"
                ? "tracker-seat tracker-seat--active"
                : "tracker-seat"}
              title="裁判视角：不减去任何一家的手牌"
              onClick={() => setSeat("referee")}
            >
              裁判
            </button>
            <span className="tracker__summary">
              已出 {plays.length} 张 · 剩余 {remaining} 张
            </span>
          </div>

          {/* 四个花色行 */}
          <div className="tracker__rows">
            {SUIT_DISPLAY_ORDER.map(suit => {
              const suitRemain = RANK_ORDER.reduce(
                (sum, rank) => sum + unseenOf(suit, rank),
                0,
              );
              return (
                <div
                  key={suit}
                  className="tracker__row"
                  style={cssVars({ "--suit-color": SUIT_TEXT_COLOR[suit] })}
                >
                  <div className="tracker__suit">
                    <span className="tracker__suit-symbol">
                      {SUIT_SYMBOL[suit]}
                    </span>
                    <span
                      className={suitRemain > 0
                        ? "tracker__suit-count tracker__suit-count--have"
                        : "tracker__suit-count"}
                      title={`${SUIT_NAME_ZH[suit]}还剩 ${suitRemain} 张`}
                    >
                      剩 {suitRemain}
                    </span>
                  </div>
                  {RANK_ORDER.map(rank => (
                    <TrackerCell
                      key={rank}
                      suit={suit}
                      rank={rank}
                      played={playedOf(suit, rank)}
                      unseen={unseenOf(suit, rank)}
                      jackOfDiamonds={jackOfDiamonds}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        <div className="dialog__footer">
          <button type="button" className="dialog__button" onClick={onClose}>
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------

function TrackerCell({
  suit,
  rank,
  played,
  unseen,
  jackOfDiamonds,
}: {
  suit: Suit;
  rank: Rank;
  /** 已经出了几张（0 / 1） */
  played: number;
  /** 还有几张是看不到的（排除本家手牌；0 / 1） */
  unseen: number;
  /** 是否开启 Jack of Diamonds（方块 J 为 -10 分，不算罚分牌） */
  jackOfDiamonds: boolean;
}) {
  const penalty = cardPenalty({ id: cardIdOf(suit, rank), suit, rank }, { jackOfDiamonds });
  const className = [
    "tracker-cell",
    penalty > 0 ? "tracker-cell--penalty" : "",
    penalty < 0 ? "tracker-cell--bonus" : "",
    unseen === 0 ? "tracker-cell--gone" : "",
  ].filter(Boolean).join(" ");
  const penaltyNote = penalty > 0
    ? ` · 罚分牌（${penalty} 分）`
    : penalty < 0
      ? ` · 方块 J（${penalty} 分，不算罚分牌）`
      : "";

  return (
    <div
      className={className}
      title={`${SUIT_NAME_ZH[suit]} ${RANK_NAME[rank]}：已出 ${played}，`
        + `还剩 ${unseen} 张${penaltyNote}`}
    >
      <span className="tracker-cell__rank">
        {RANK_NAME[rank]}
      </span>
      <span className="tracker-cell__remain">
        剩 {unseen}
      </span>
      <span className="tracker-cell__played">
        已 {played}
      </span>
    </div>
  );
}
