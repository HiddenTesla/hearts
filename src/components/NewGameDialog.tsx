// ============================================================
// 新的一场弹窗（游戏 → 新的一场… / 首屏按钮 / 整场结束后的按钮）
// 设置一：终局线 —— 某一局结束时，任一家的累计 penalty point 达到它，
// 整场即结束，累计最低者获胜。默认 100，另有 150 可选，也可自定义（下限 50，不设上限）。
// 设置二：可选规则 Jack of Diamonds（方块 J 计 -10 分），默认不开启。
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
  /** 打开时预选的可选规则 Jack of Diamonds（默认不开启） */
  initialJackOfDiamonds: boolean;
  /** 是否已有进度（开场会清空计分版） */
  hasProgress: boolean;
  onCancel: () => void;
  /** 确认开始：target = 终局线，jackOfDiamonds = 是否开启 Jack of Diamonds */
  onStart: (target: number, jackOfDiamonds: boolean) => void;
}

export default function NewGameDialog({
  open,
  initialTarget,
  initialJackOfDiamonds,
  hasProgress,
  onCancel,
  onStart,
}: NewGameDialogProps) {
  /** 选中的预设值；null = 自定义 */
  const [preset, setPreset] = useState<number | null>(DEFAULT_TARGET_PENALTY);
  /** 自定义输入的原始文本 */
  const [customText, setCustomText] = useState("");
  /** 可选规则 Jack of Diamonds（方块 J 计 -10 分） */
  const [jackOfDiamonds, setJackOfDiamonds] = useState(false);

  // 每次打开都按 initialTarget / initialJackOfDiamonds 重置表单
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
    setJackOfDiamonds(initialJackOfDiamonds);
  }, [open, initialTarget, initialJackOfDiamonds]);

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

        <div className="new-game-dialog__section">
          <div className="new-game-dialog__label">可选规则</div>
          <label className="new-game-dialog__check">
            <input
              type="checkbox"
              checked={jackOfDiamonds}
              onChange={event => setJackOfDiamonds(event.target.checked)}
            />
            <span>Jack of Diamonds（方块 J 计 -10 分）</span>
          </label>
          <div className="new-game-dialog__hint">
            开启后方块 J 不再是 0 分而是 -10 分；它不算罚分牌，可在首墩打出。
          </div>
        </div>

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
            onClick={() => onStart(target, jackOfDiamonds)}
          >
            开始
          </button>
        </div>
      </div>
    </div>
  );
}
