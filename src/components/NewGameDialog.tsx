// ============================================================
// 新的一场弹窗（游戏 → 新的一场… / 首屏按钮 / 整场结束后的按钮）
// 唯一设置是「终局线」：某一局结束时，任一家的累计 penalty point 达到它，
// 整场即结束，累计最低者获胜。
// 默认 100，另有 150 可选，也可自定义（下限 50，不设上限）。
// 样式：src/styles/components/_new-game-dialog.scss（BEM）
// ============================================================

import { useEffect, useState } from "react";
import {
  DEFAULT_TARGET_PENALTY,
  MIN_TARGET_PENALTY,
  TARGET_PENALTY_PRESETS,
} from "../core/score.ts";

interface NewGameDialogProps {
  open: boolean;
  /** 打开时预选的终局线（沿用上一场的选择） */
  initialTarget: number;
  /** 是否已有进度（开场会清空计分版） */
  hasProgress: boolean;
  onCancel: () => void;
  /** 确认开始：target = 终局线 */
  onStart: (target: number) => void;
}

export default function NewGameDialog({
  open,
  initialTarget,
  hasProgress,
  onCancel,
  onStart,
}: NewGameDialogProps) {
  /** 选中的预设值；null = 自定义 */
  const [preset, setPreset] = useState<number | null>(DEFAULT_TARGET_PENALTY);
  /** 自定义输入的原始文本 */
  const [customText, setCustomText] = useState("");

  // 每次打开都按 initialTarget 重置表单
  useEffect(() => {
    if (!open) return;
    if (TARGET_PENALTY_PRESETS.includes(initialTarget)) {
      setPreset(initialTarget);
      setCustomText("");
    }
    else {
      setPreset(null);
      setCustomText(String(initialTarget));
    }
  }, [open, initialTarget]);

  if (!open) return null;

  const trimmed = customText.trim();
  /** 自定义值是否合法：非负整数且不小于下限 */
  const customValid = /^\d+$/.test(trimmed) && Number(trimmed) >= MIN_TARGET_PENALTY;
  const target = preset ?? Number(trimmed);
  const canStart = preset !== null || customValid;

  return (
    <div className="dialog-mask" onClick={onCancel}>
      <div className="dialog new-game-dialog" onClick={event => event.stopPropagation()}>
        <div className="dialog__title">新的一场</div>

        <div className="new-game-dialog__label">终局线</div>
        <div className="new-game-dialog__hint">
          {"某一局结束时，任一家的累计 penalty point 达到终局线，整场即结束；"
            + "累计最低者获胜（并列则同为赢家）。"}
        </div>

        <div className="new-game-dialog__options">
          {TARGET_PENALTY_PRESETS.map(value => (
            <label key={value} className="new-game-dialog__option">
              <input
                type="radio"
                name="target-penalty"
                checked={preset === value}
                onChange={() => setPreset(value)}
              />
              <span>{value}</span>
            </label>
          ))}
          <label className="new-game-dialog__option">
            <input
              type="radio"
              name="target-penalty"
              checked={preset === null}
              onChange={() => setPreset(null)}
            />
            <span>自定义</span>
            <input
              type="number"
              className="new-game-dialog__input"
              min={MIN_TARGET_PENALTY}
              step={1}
              placeholder={`≥ ${MIN_TARGET_PENALTY}`}
              value={customText}
              disabled={preset !== null}
              onChange={event => setCustomText(event.target.value)}
              onFocus={() => setPreset(null)}
            />
          </label>
        </div>

        {preset === null && !customValid && (
          <div className="new-game-dialog__error">
            终局线需为不小于 {MIN_TARGET_PENALTY} 的整数
          </div>
        )}

        {hasProgress && (
          <div className="new-game-dialog__warning">
            开始新的一场会清空当前的计分版。
          </div>
        )}

        <div className="dialog__footer">
          <button
            type="button"
            className="dialog__button dialog__button--ghost"
            onClick={onCancel}
          >
            取消
          </button>
          <button
            type="button"
            className="dialog__button"
            disabled={!canStart}
            onClick={() => onStart(target)}
          >
            开始
          </button>
        </div>
      </div>
    </div>
  );
}
