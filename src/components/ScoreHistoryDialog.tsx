// ============================================================
// 计分版弹窗（查看 → 计分版…）
// 行 = 各局，列 = 四家（每家两列：本局 / 该局结束时的累计）。
// 罚分（penalty point）越少越好：每局累计最少的一家标绿（领先）。
// 样式：src/styles/components/_score-history.scss（BEM）
// ============================================================

import { Fragment } from "react";
import {
  type PlayerPosition,
  PlayerPosition as Pos,
  POSITION_NAME_ZH,
} from "../core/types.ts";
import {
  type PenaltyPoints,
  type RoundRecord,
  minPenalty,
  runningPenaltyPoints,
} from "../core/score.ts";

interface ScoreHistoryDialogProps {
  open: boolean;
  onClose: () => void;
  /** 已完成的各局记录（按局号升序） */
  rounds: RoundRecord[];
  /** 各家累计 penalty point */
  totals: PenaltyPoints;
}

/** 展示顺序：南 → 西 → 北 → 东 */
const ORDER: PlayerPosition[] = [
  Pos.South,
  Pos.West,
  Pos.North,
  Pos.East,
];

export default function ScoreHistoryDialog({
  open,
  onClose,
  rounds,
  totals,
}: ScoreHistoryDialogProps) {
  if (!open) return null;

  /** 逐局累计：第 i 项 = 打完第 i + 1 局后各家的累计 */
  const running = runningPenaltyPoints(rounds);
  /** 触发过「黑桃 Q + 全部红心」特例的局（用于表格下方的说明） */
  const sweepRounds = rounds.filter(
    (record): record is RoundRecord & { sweepPlayer: PlayerPosition } =>
      record.sweep && record.sweepPlayer !== null,
  );
  /** 最后累计（tfoot）里领先的罚分值 */
  const finalLead = minPenalty(totals);

  return (
    <div className="dialog-mask" onClick={onClose}>
      <div className="dialog score-history-dialog" onClick={event => event.stopPropagation()}>
        <div className="dialog__title">计分版 · penalty point</div>
        <div className="score-history__hint">
          {"每张红心 1 分，黑桃 Q 13 分；赢下一墩者拿走该墩全部分。"
            + "分值越少越好，每局「累计」最少的一家标绿（领先）。"}
        </div>

        {rounds.length === 0
          ? (
            <div className="score-history__empty">
              还没有完成的对局。
            </div>
          )
          : (
            <div className="score-history">
              <table className="score-history__table">
                <thead>
                  <tr>
                    <th scope="col" rowSpan={2} className="score-history__round-head">
                      局
                    </th>
                    {ORDER.map(player => (
                      <th
                        key={player}
                        scope="colgroup"
                        colSpan={2}
                        className="score-history__player-head"
                      >
                        {POSITION_NAME_ZH[player]}
                      </th>
                    ))}
                  </tr>
                  <tr>
                    {ORDER.map(player => (
                      <Fragment key={player}>
                        <th scope="col" className="score-history__sub-head">本局</th>
                        <th scope="col" className="score-history__sub-head">累计</th>
                      </Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rounds.map((record, index) => {
                    const rowRunning = running[index];
                    const lead = minPenalty(rowRunning);
                    return (
                      <tr key={record.round}>
                        <th scope="row" className="score-history__round-head">
                          第 {record.round} 局
                        </th>
                        {ORDER.map((player, playerIndex) => {
                          const isSweep = record.sweep && record.sweepPlayer === player;
                          return (
                            <Fragment key={player}>
                              <td
                                className={[
                                  "score-history__cell",
                                  playerIndex > 0 ? "score-history__cell--group-start" : "",
                                  isSweep ? "score-history__cell--sweep" : "",
                                ].filter(Boolean).join(" ")}
                                title={isSweep
                                  ? "赢下黑桃 Q 与全部红心：本局得 0 分，其余三家各 26 分"
                                  : undefined}
                              >
                                {record.points[player]}
                              </td>
                              <td
                                className={[
                                  "score-history__cell",
                                  "score-history__cell--total",
                                  rowRunning[player] === lead ? "score-history__cell--lead" : "",
                                ].filter(Boolean).join(" ")}
                              >
                                {rowRunning[player]}
                              </td>
                            </Fragment>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" className="score-history__round-head">累计</th>
                    {ORDER.map((player, playerIndex) => (
                      <td
                        key={player}
                        colSpan={2}
                        className={[
                          "score-history__cell",
                          playerIndex > 0 ? "score-history__cell--group-start" : "",
                          totals[player] === finalLead ? "score-history__cell--lead" : "",
                        ].filter(Boolean).join(" ")}
                      >
                        {totals[player]}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

        {sweepRounds.length > 0 && (
          <div className="score-history__notes">
            {sweepRounds.map(record => (
              <div key={record.round}>
                第 {record.round} 局：{POSITION_NAME_ZH[record.sweepPlayer]} 赢下黑桃 Q 与全部红心，
                本局得 0 分，其余三家各 26 分。
              </div>
            ))}
          </div>
        )}

        <div className="dialog__footer">
          <button type="button" className="dialog__button" onClick={onClose}>
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}
