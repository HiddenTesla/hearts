// ============================================================
// 顶部菜单栏 —— 「游戏」「查看」「选项」菜单
// 样式：src/styles/components/_menu-bar.scss（BEM）
// ============================================================

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SPEED_LEVELS } from "../utils/speed.ts";

interface MenuBarProps {
  /** 点击「新的一场」（弹出选择终局线的对话框） */
  onNewGame: () => void;
  /** 点击「游戏规则」 */
  onViewRules: () => void;
  /** 点击「计分版」（各局得分与累计） */
  onViewScores: () => void;
  /** 点击「计牌器」：查看已出牌 / 剩余牌 */
  onViewTracker: () => void;
  /** 「计牌器」是否可用（未开始出牌时置灰） */
  trackerDisabled: boolean;
  /** 当前游戏速度档位（1..5） */
  gameSpeed: number;
  /** 选择速度档位（「选项 → 游戏速度」，不需要弹框） */
  onChangeSpeed: (level: number) => void;
  /** 是否开启「增强鼠标右键」（右键 = 出牌） */
  rightClickConfirm: boolean;
  /** 选择是否开启「增强鼠标右键」（「选项 → 增强鼠标右键 → 开启 / 关闭」） */
  onChangeRightClick: (enabled: boolean) => void;
}

function MenuItem({ onClick, checked, disabled, children }: {
  onClick: () => void;
  /** 传入时按「单选」项渲染（前面带勾） */
  checked?: boolean;
  /** 不可用 */
  disabled?: boolean;
  children: ReactNode;
}) {
  const isRadio = checked !== undefined;
  return (
    <button
      type="button"
      role={isRadio ? "menuitemradio" : "menuitem"}
      aria-checked={isRadio ? checked : undefined}
      disabled={disabled}
      className={checked ? "menu-bar__item menu-bar__item--checked" : "menu-bar__item"}
      onClick={onClick}
    >
      {isRadio && (
        <span className="menu-bar__check">
          {checked ? "✓" : ""}
        </span>
      )}
      {children}
    </button>
  );
}

type MenuKey = "game" | "view" | "options";

/** 可展开子菜单的条目（触屏点击展开，桌面仍可 hover） */
type SubmenuKey = "rightclick" | "speed";

export default function MenuBar({
  onNewGame,
  onViewRules,
  onViewScores,
  onViewTracker,
  trackerDisabled,
  gameSpeed,
  onChangeSpeed,
  rightClickConfirm,
  onChangeRightClick,
}: MenuBarProps) {
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  /** 当前展开的子菜单：触屏没有 hover，必须点击才能展开 */
  const [openSubmenu, setOpenSubmenu] = useState<SubmenuKey | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // 点击菜单外 / 按 Esc 关闭
  useEffect(() => {
    if (openMenu === null) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const toggle = (menu: MenuKey) => {
    setOpenSubmenu(null);
    setOpenMenu(prev => (prev === menu ? null : menu));
  };
  const submenuClass = (key: SubmenuKey) => (
    openSubmenu === key
      ? "menu-bar__submenu-group menu-bar__submenu-group--open"
      : "menu-bar__submenu-group"
  );
  const toggleSubmenu = (key: SubmenuKey) => {
    setOpenSubmenu(prev => (prev === key ? null : key));
  };
  const closeThen = (action: () => void) => {
    setOpenMenu(null);
    action();
  };
  const buttonClassName = (menu: MenuKey) =>
    openMenu === menu ? "menu-bar__button menu-bar__button--open" : "menu-bar__button";

  return (
    <div ref={rootRef} className="menu-bar">
      <div className="menu-bar__group">
        <button
          type="button"
          className={buttonClassName("game")}
          onClick={() => toggle("game")}
          aria-haspopup="menu"
          aria-expanded={openMenu === "game"}
        >
          游戏
        </button>

        {openMenu === "game" && (
          <div role="menu" className="menu-bar__dropdown">
            <MenuItem onClick={() => closeThen(onNewGame)}>
              新的一场…
            </MenuItem>
          </div>
        )}
      </div>

      <div className="menu-bar__group">
        <button
          type="button"
          className={buttonClassName("view")}
          onClick={() => toggle("view")}
          aria-haspopup="menu"
          aria-expanded={openMenu === "view"}
        >
          查看
        </button>

        {openMenu === "view" && (
          <div role="menu" className="menu-bar__dropdown">
            <MenuItem onClick={() => closeThen(onViewScores)}>
              计分版…
            </MenuItem>
            <MenuItem
              disabled={trackerDisabled}
              onClick={() => closeThen(onViewTracker)}
            >
              计牌器…
            </MenuItem>
            <MenuItem onClick={() => closeThen(onViewRules)}>
              游戏规则…
            </MenuItem>
          </div>
        )}
      </div>

      <div className="menu-bar__group">
        <button
          type="button"
          className={buttonClassName("options")}
          onClick={() => toggle("options")}
          aria-haspopup="menu"
          aria-expanded={openMenu === "options"}
        >
          选项
        </button>

        {openMenu === "options" && (
          <div role="menu" className="menu-bar__dropdown">
            {/* 增强鼠标右键：右键 = 点「出牌」；hover 后右侧展开「开启 / 关闭」子菜单 */}
            <div className={submenuClass("rightclick")}>
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={openSubmenu === "rightclick"}
                title="右键 = 点「出牌」，同时屏蔽浏览器右键菜单"
                className="menu-bar__item menu-bar__item--parent"
                onClick={() => toggleSubmenu("rightclick")}
              >
                增强鼠标右键
                <span className="menu-bar__arrow">▸</span>
              </button>
              <div role="menu" className="menu-bar__submenu">
                <MenuItem
                  checked={rightClickConfirm}
                  onClick={() => closeThen(() => onChangeRightClick(true))}
                >
                  开启
                </MenuItem>
                <MenuItem
                  checked={!rightClickConfirm}
                  onClick={() => closeThen(() => onChangeRightClick(false))}
                >
                  关闭
                </MenuItem>
              </div>
            </div>

            {/* 触屏点击 / 桌面鼠标移到「游戏速度」上，展开速度子菜单 */}
            <div className={submenuClass("speed")}>
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={openSubmenu === "speed"}
                className="menu-bar__item menu-bar__item--parent"
                onClick={() => toggleSubmenu("speed")}
              >
                游戏速度
                <span className="menu-bar__arrow">▸</span>
              </button>
              <div role="menu" className="menu-bar__submenu">
                {SPEED_LEVELS.map(level => (
                  <MenuItem
                    key={level}
                    checked={gameSpeed === level}
                    onClick={() => closeThen(() => onChangeSpeed(level))}
                  >
                    {level}
                  </MenuItem>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 右侧标题（纯展示） */}
      <span className="menu-bar__title">
        红心大战 · Hearts
      </span>
    </div>
  );
}
