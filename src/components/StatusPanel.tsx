// ============================================================
// 左上角状态面板（始终可见）：当前墩 / 轮到谁 / 终局线 /
// 各家累计得分（不含本局） / 各家本局已得分
// 出牌阶段在北家区域的布局流内（不盖住西家手牌）；首屏悬浮在左上角。
// ============================================================

import { type PlayerPosition, PlayerPosition as Pos, POSITION_NAME_ZH } from "../core/types.ts";
import { TRICK_COUNT } from "../core/play.ts";
import { type PenaltyPoints, maxPenalty } from "../core/score.ts";

interface StatusPanelProps {
  /** 当前墩号（未开局时为 null） */
  trickNumber: number | null;
  /** 轮到谁（传牌 / 收牌确认 / 未开局时为 null） */
  turn: PlayerPosition | null;
  /** 传牌 / 收牌确认等非出牌阶段的文案（覆盖「轮到 X」） */
  phaseLabel?: string | null;
  /** 整局（一局）是否结束 */
  over: boolean;
  /** 本墩已出齐、正在收墩 */
  trickComplete?: boolean;
  /** 终局线：累计得分达到它则整场结束 */
  target: number;
  /** 各家累计得分（不含本局）：本场已归档各局之和 */
  totals: PenaltyPoints;
  /** 各家累计得分（含本局）：累计（不含本局）+ 本局已得分 */
  liveTotals: PenaltyPoints;
  /** 各家本局已得分 */
  penalty: PenaltyPoints;
  /** 未开局首屏：悬浮在左上角（不占据布局流） */
  overlay?: boolean;
}

const ORDER: PlayerPosition[] = [
  Pos.South,
  Pos.West,
  Pos.North,
  Pos.East,
];

/** 一行四家的罚分（得分最多的一家标出来：分越高越「输」） */
function PointsRow({ points }: { points: PenaltyPoints }) {
  const worst = maxPenalty(points);
  return (
    <div className="status-panel__row status-panel__row--penalty">
      {ORDER.map(player => (
        <span
          key={player}
          className={[
            "status-panel__count",
            points[player] === worst && worst > 0 ? "status-panel__count--worst" : "",
          ].filter(Boolean).join(" ")}
        >
          {POSITION_NAME_ZH[player]} {points[player]}
        </span>
      ))}
    </div>
  );
}

export default function StatusPanel({
  trickNumber,
  turn,
  phaseLabel = null,
  over,
  trickComplete = false,
  target,
  totals,
  liveTotals,
  penalty,
  overlay = false,
}: StatusPanelProps) {
  const statusText = over
    ? "已结束"
    : trickComplete
      ? "收墩中"
      : phaseLabel ?? (turn ? POSITION_NAME_ZH[turn] : "—");

  return (
    <div className={overlay ? "status-panel status-panel--overlay" : "status-panel"}>
      <div className="status-panel__row">
        <span className="status-panel__label">墩</span>
        <span className="status-panel__value">
          {trickNumber === null ? "—" : Math.min(trickNumber, TRICK_COUNT)}
          {" / "}{TRICK_COUNT}
        </span>
      </div>
      <div className="status-panel__row">
        <span className="status-panel__label">出牌</span>
        <span className="status-panel__value status-panel__value--current">
          {statusText}
        </span>
      </div>
      <div className="status-panel__row">
        <span className="status-panel__label">终局线</span>
        <span className="status-panel__value">{target}</span>
      </div>
      <div className="status-panel__penalty">
        <div className="status-panel__penalty-label">累计得分（不含本局）</div>
        <PointsRow points={totals} />
      </div>
      <div className="status-panel__penalty">
        <div className="status-panel__penalty-label">本局已得分</div>
        <PointsRow points={penalty} />
      </div>
      <div className="status-panel__penalty">
        <div className="status-panel__penalty-label">累计得分（含本局）</div>
        <PointsRow points={liveTotals} />
      </div>
    </div>
  );
}
