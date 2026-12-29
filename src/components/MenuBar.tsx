// ============================================================
// 顶部菜单栏 —— 标题 + 快捷操作
// ============================================================

interface MenuBarProps {
  onNewGame: () => void;
  onShowRules: () => void;
}

export default function MenuBar({ onNewGame, onShowRules }: MenuBarProps) {
  return (
    <div className="menu-bar">
      <div className="menu-bar__title">红心大战</div>
      <div className="menu-bar__group">
        <button type="button" className="menu-bar__button" onClick={onNewGame}>
          新一局
        </button>
        <button type="button" className="menu-bar__button" onClick={onShowRules}>
          规则
        </button>
      </div>
    </div>
  );
}
