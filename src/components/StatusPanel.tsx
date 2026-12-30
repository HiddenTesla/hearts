// ============================================================
// 左上角状态面板（始终可见）：当前墩 / 轮到谁 / 终局线 /
// 各家累计得分（不含本局） / 各家本局已得分 / 各家累计得分（含本局）
// 两个累计得分行高亮唯一最低分（胜者）并加皇冠，并列时不高亮；
// 本局已得分行高亮最高分（最惨）。
// 出牌阶段在北家区域的布局流内（不盖住西家手牌）；首屏悬浮在左上角。
// ============================================================

import { type PlayerPosition, PlayerPosition as Pos, POSITION_NAME_ZH } from "../core/types.ts";
import { TRICK_COUNT } from "../core/play.ts";
import { type PenaltyPoints, maxPenalty, minPenalty } from "../core/score.ts";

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

/**
 * 一行四家的得分。
 * - leader：累计得分用 —— 高亮唯一最低分并加皇冠（胜者）；并列最低时不高亮。
 * - 否则：本局已得分用 —— 高亮最高分（分越高越「输」）。
 */
function PointsRow({ points, leader = false }: {
  points: PenaltyPoints;
  leader?: boolean;
}) {
  const worst = maxPenalty(points);
  const min = minPenalty(points);
  /** 唯一最低分者（并列时没有） */
  const leadPlayer = leader && ORDER.filter(player => points[player] === min).length === 1
    ? ORDER.find(player => points[player] === min) ?? null
    : null;
  return (
    <div className="status-panel__row status-panel__row--penalty">
      {ORDER.map(player => {
        const isLead = leadPlayer === player;
        const isWorst = !leader && points[player] === worst && worst > 0;
        return (
          <span
            key={player}
            className={[
              "status-panel__count",
              isLead ? "status-panel__count--lead" : "",
              isWorst ? "status-panel__count--worst" : "",
            ].filter(Boolean).join(" ")}
            title={isLead ? "累计得分最低 · 胜者" : undefined}
          >
            {POSITION_NAME_ZH[player]} {points[player]}
            {isLead && (
              <svg
                className="status-panel__crown"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M3.5 8.5 8 12l4-7 4 7 4.5-3.5-1.6 9.2H5.1L3.5 8.5Z" />
                <path d="M5.4 20h13.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="3.5" cy="7.5" r="1.5" />
                <circle cx="12" cy="4" r="1.5" />
                <circle cx="20.5" cy="7.5" r="1.5" />
              </svg>
            )}
          </span>
        );
      })}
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
        <PointsRow points={totals} leader={true} />
      </div>
      <div className="status-panel__penalty">
        <div className="status-panel__penalty-label">本局已得分</div>
        <PointsRow points={penalty} />
      </div>
      <div className="status-panel__penalty">
        <div className="status-panel__penalty-label">累计得分（含本局）</div>
        <PointsRow points={liveTotals} leader={true} />
      </div>
    </div>
  );
}
