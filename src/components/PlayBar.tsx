// ============================================================
// 底部出牌栏：提示信息 + 出牌 / 取消按钮
// 样式：src/styles/components/_play-bar.scss（BEM）
// ============================================================

interface PlayBarProps {
  /** 主标题（如「轮到你出牌」） */
  title: string;
  /** 副提示 */
  hint: string;
  /** 提示是否为错误态 */
  hintError?: boolean;
  /** 是否可以出牌 */
  canPlay: boolean;
  /** 出牌按钮文字 */
  playLabel?: string;
  /** 「取消」按钮是否可用（收牌确认阶段没有可取消的选中项） */
  canClear?: boolean;
  onPlay: () => void;
  onClear: () => void;
}

export default function PlayBar({
  title,
  hint,
  hintError = false,
  canPlay,
  playLabel = "出牌",
  canClear = true,
  onPlay,
  onClear,
}: PlayBarProps) {
  return (
    <div className="play-bar">
      <div className="play-bar__icon">♥</div>
      <div className="play-bar__info">
        <div className="play-bar__title">{title}</div>
        <div className={hintError ? "play-bar__hint play-bar__hint--error" : "play-bar__hint"}>
          {hint}
        </div>
      </div>
      <button
        type="button"
        className="play-bar__button play-bar__button--ghost"
        onClick={onClear}
        disabled={!canPlay || !canClear}
      >
        取消
      </button>
      <button
        type="button"
        className="play-bar__button play-bar__button--primary"
        onClick={onPlay}
        disabled={!canPlay}
      >
        {playLabel}
      </button>
    </div>
  );
}
