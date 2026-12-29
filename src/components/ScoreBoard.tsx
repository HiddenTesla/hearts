// ============================================================
// 结算面板 —— 本局各家的 penalty point
// penalty point 越高表示这一局越「输」：红心与黑桃 Q 都是罚分。
// 样式：src/styles/components/_score-board.scss（BEM）
// ============================================================

import {
  type PlayerPosition,
  PlayerPosition as Pos,
  POSITION_NAME_ZH,
} from "../core/types.ts";
import { type PenaltyPoints } from "../core/score.ts";

interface ScoreBoardProps {
  /** 各家本局的 penalty point */
  points: PenaltyPoints;
  /** 是否触发「黑桃 Q + 全部红心」特例 */
  sweep: boolean;
  /** 触发特例的那一家 */
  sweepPlayer: PlayerPosition | null;
}

/** 展示顺序：南 → 西 → 北 → 东 */
const ORDER: PlayerPosition[] = [
  Pos.South,
  Pos.West,
  Pos.North,
  Pos.East,
];

export default function ScoreBoard({
  points,
  sweep,
  sweepPlayer,
}: ScoreBoardProps) {
  const worst = Math.max(...ORDER.map(player => points[player]));
  const total = ORDER.reduce((sum, player) => sum + points[player], 0);

  return (
    <div className="score-board">
      <div className="score-board__title">penalty point</div>
      <div className="score-board__rows">
        {ORDER.map(player => (
          <div
            key={player}
            className={points[player] === worst && worst > 0
              ? "score-board__row score-board__row--worst"
              : "score-board__row"}
          >
            <span className="score-board__name">{POSITION_NAME_ZH[player]}</span>
            <span className="score-board__value">{points[player]}</span>
          </div>
        ))}
      </div>
      <div className="score-board__total">合计 {total}</div>
      {sweep && sweepPlayer !== null && (
        <div className="score-board__note">
          {POSITION_NAME_ZH[sweepPlayer]} 赢下黑桃 Q 与全部红心：本局得 0 分，其余三家各 26 分。
        </div>
      )}
    </div>
  );
}
