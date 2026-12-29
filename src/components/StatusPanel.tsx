// ============================================================
// 左上角状态面板：当前墩 / 轮到谁 / 各家剩余张数 / 各家 penalty point
// ============================================================

import { type PlayerPosition, PlayerPosition as Pos, POSITION_NAME_ZH } from "../core/types.ts";
import { TRICK_COUNT } from "../core/play.ts";
import { type PenaltyPoints, maxPenalty } from "../core/score.ts";

interface StatusPanelProps {
  /** 当前墩号 */
  trickNumber: number;
  /** 轮到谁 */
  turn: PlayerPosition;
  /** 各家剩余张数 */
  remaining: Record<PlayerPosition, number>;
  /** 整局（一局）是否结束 */
  over: boolean;
  /** 本墩已出齐、正在收墩 */
  trickComplete?: boolean;
  /** 终局线：累计 penalty point 达到它则整场结束 */
  target: number;
  /** 各家已累计的 penalty point */
  penalty: PenaltyPoints;
}

const ORDER: PlayerPosition[] = [
  Pos.South,
  Pos.West,
  Pos.North,
  Pos.East,
];

export default function StatusPanel({
  trickNumber,
  turn,
  remaining,
  over,
  trickComplete = false,
  target,
  penalty,
}: StatusPanelProps) {
  // penalty point 最多的一家标出来（分越高越「输」）
  const worst = maxPenalty(penalty);

  return (
    <div className="status-panel">
      <div className="status-panel__row">
        <span className="status-panel__label">墩</span>
        <span className="status-panel__value">
          {Math.min(trickNumber, TRICK_COUNT)} / {TRICK_COUNT}
        </span>
      </div>
      <div className="status-panel__row">
        <span className="status-panel__label">出牌</span>
        <span className="status-panel__value status-panel__value--current">
          {over ? "已结束" : trickComplete ? "收墩中" : POSITION_NAME_ZH[turn]}
        </span>
      </div>
      <div className="status-panel__row">
        <span className="status-panel__label">终局线</span>
        <span className="status-panel__value">{target}</span>
      </div>
      <div className="status-panel__row status-panel__row--counts">
        {ORDER.map(player => (
          <span
            key={player}
            className={[
              "status-panel__count",
              !over && !trickComplete && turn === player ? "status-panel__count--current" : "",
            ].filter(Boolean).join(" ")}
          >
            {POSITION_NAME_ZH[player]} {remaining[player]}
          </span>
        ))}
      </div>
      <div className="status-panel__penalty">
        <div className="status-panel__penalty-label">penalty point</div>
        <div className="status-panel__row status-panel__row--penalty">
          {ORDER.map(player => (
            <span
              key={player}
              className={[
                "status-panel__count",
                penalty[player] === worst && worst > 0 ? "status-panel__count--worst" : "",
              ].filter(Boolean).join(" ")}
            >
              {POSITION_NAME_ZH[player]} {penalty[player]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
