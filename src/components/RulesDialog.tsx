// ============================================================
// 规则弹窗：说明当前已实现 / 尚未实现的部分
// ============================================================

interface RulesDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function RulesDialog({ open, onClose }: RulesDialogProps) {
  if (!open) return null;
  return (
    <div className="dialog-mask" onClick={onClose}>
      <div className="dialog rules-dialog" onClick={event => event.stopPropagation()}>
        <div className="dialog__title">红心大战 · 当前规则</div>
        <div className="rules-dialog__list">
          <div className="rules-dialog__item">
            <div className="rules-dialog__name">已实现</div>
            <div className="rules-dialog__text">
              一副牌（无大小王），四家各 13 张；每墩每人出一张牌；
              出牌顺序为顺时针：南 → 西 → 北 → 东。
              支持撤销：点牌桌下方的「撤销」可回到上一次你出牌之前。
            </div>
          </div>
          <div className="rules-dialog__item">
            <div className="rules-dialog__name">暂未实现</div>
            <div className="rules-dialog__text">
              出牌合法性（必须跟花色）、大小判定、计分；
              本墩赢家暂用「点数最大者」占位。
            </div>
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
