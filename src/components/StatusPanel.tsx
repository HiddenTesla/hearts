// ============================================================
// 左上角状态面板：当前墩 / 轮到谁 / 各家剩余张数
// ============================================================

import { type PlayerPosition, PlayerPosition as Pos, POSITION_NAME_ZH } from "../core/types.ts";
import { TRICK_COUNT } from "../core/play.ts";

interface StatusPanelProps {
  /** 当前墩号 */
  trickNumber: number;
  /** 轮到谁 */
  turn: PlayerPosition;
  /** 各家剩余张数 */
  remaining: Record<PlayerPosition, number>;
  /** 整局是否结束 */
  over: boolean;
  /** 本墩已出齐、正在收墩 */
  trickComplete?: boolean;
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
}: StatusPanelProps) {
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
    </div>
  );
}
