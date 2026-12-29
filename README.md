# 红心大战（Hearts）

仿照 [shengji](../shengji)（升级 / 拖拉机）的 UI 实现的红心大战卡牌游戏。

当前阶段只做**最基本的发牌与出牌**，其余规则（出牌合法性、大小判定、计分）暂未实现。

## 快速开始

```bash
npm install
npm run dev      # 开发服务器
npm run build    # eslint + tsc + vite build
npm run lint     # 仅 lint
```

## 当前规则

| 项目 | 说明 |
| --- | --- |
| 牌组 | 一副 52 张（4 花色 × 13 点数），无大小王 |
| 发牌 | 四家各 13 张，顺时针轮转发；**不做发牌动画，直接发完** |
| 出牌 | 每墩每人出一张牌 |
| 出牌顺序 | **顺时针**：南 → 西 → 北 → 东 → 南 |
| 对手 | 北 / 西 / 东 由 AI 控制，出牌间隔 650ms（默认速度档位 3），策略为「出最小的一张」 |
| 墩的赢家 | 暂用「点数最大者」占位（正式规则待定） |
| 撤销 | 回到上一次本方出牌之前（中间 AI 的出牌一并撤回，出过的牌自动重新选中） |

## 菜单栏（与 shengji 同款）

| 菜单 | 条目 | 说明 |
| --- | --- | --- |
| 游戏 | 新的一局… | 重新洗牌发牌并清空撤销栈 |
| 查看 | 游戏规则… | 打开规则说明弹窗 |
| 选项 | 增强鼠标右键 → 开启 / 关闭 | 开启时右键 = 点「出牌」，并屏蔽浏览器右键菜单 |
| 选项 | 游戏速度 → 1..5 | 影响 AI 出牌间隔（档位越大越快，默认 3） |

### 暂未实现

- 出牌合法性（必须跟花色）与大小判定
- 计分（红心大战的 13 墩计分规则）
- 首墩由持 2♣ 的玩家出牌、过牌（pass 3 张）等开局规则

相关占位代码都标注了 `TODO(hearts)`，见 [src/core/play.ts](src/core/play.ts) 与 [src/core/ai.ts](src/core/ai.ts)。

## 目录结构

```
src/
├── core/                # 与界面无关的规则逻辑
│   ├── types.ts         # 花色 / 点数 / 方位 / 顺时针顺序
│   ├── deck.ts          # 建牌 / 洗牌 / 发牌 / 排序
│   ├── play.ts          # 墩 / 回合状态机
│   └── ai.ts            # AI 选牌
├── components/          # 界面组件
│   ├── CardComponent.tsx  # 单张牌（SVG）
│   ├── PlayerHand.tsx     # 南家手牌（按花色分组）
│   ├── OpponentHand.tsx   # 北 / 西 / 东家牌背
│   ├── TrickArea.tsx      # 牌桌中央的出牌区
│   ├── PlayBar.tsx        # 底部出牌栏
│   ├── StatusPanel.tsx    # 左上角局况
│   ├── MenuBar.tsx        # 顶部菜单栏
│   └── RulesDialog.tsx    # 规则说明
├── app/types.ts         # App 层共享类型（撤销快照）
├── hooks/useUiScale.ts  # 窗口变矮时整体等比缩放
├── utils/speed.ts       # 游戏速度档位（菜单与 AI 延时共用）
├── styles/              # SCSS（与 shengji 相同的目录约定）
└── App.tsx              # 主界面组装
```
