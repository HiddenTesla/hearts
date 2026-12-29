# 红心大战（Hearts）

仿照 [shengji](../shengji)（升级 / 拖拉机）的 UI 实现的红心大战卡牌游戏。

当前阶段已实现**发牌、出牌合法性（首墩 2♣、必须跟花色）、墩大小判定与计分（penalty point）**，其余规则（过牌）暂未实现。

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
| 首墩 | 由持有草花 2 的玩家领出，且必须出草花 2 |
| 跟牌 | 手中有领出花色则必须跟出该花色；没有则可出任意一张 |
| 首墩限制 | 不可出黑桃 Q 或任意红桃，除非别无选择 |
| Heartbreak | 有人领出或垫过红桃后视为 heartbreak；未发生前不可领出红桃，除非别无选择 |
| 墩的赢家 | 与领出者同花色（含领出者自己）中点数最大者，并成为下一墩领出者 |
| 计分 | penalty point：红心每张 1 分、黑桃 Q 13 分、其余 0 分（全场共 26 分）；赢下一墩者获得该墩全部分 |
| 计分特例 | 某人赢下黑桃 Q 与全部 13 张红心时，其得 0 分，其余三家各得 26 分 |
| 计分范围 | 只结算一局之内的 penalty point，不做跨局累计 |
| 撤销 | 回到上一次本方出牌之前（中间 AI 的出牌一并撤回，出过的牌自动重新选中） |
| 手牌显示 | 北 / 西 / 东家手牌默认只看牌背，点各家标签旁的「显示」可翻开验看（南家手牌始终明牌） |

## 菜单栏（与 shengji 同款）

| 菜单 | 条目 | 说明 |
| --- | --- | --- |
| 游戏 | 新的一局… | 重新洗牌发牌并清空撤销栈 |
| 查看 | 游戏规则… | 打开规则说明弹窗 |
| 选项 | 增强鼠标右键 → 开启 / 关闭 | 开启时右键 = 点「出牌」，并屏蔽浏览器右键菜单 |
| 选项 | 游戏速度 → 1..5 | 影响 AI 出牌间隔（档位越大越快，默认 3） |

### 暂未实现

- 过牌（pass 3 张）等开局规则

相关占位代码都标注了 `TODO(hearts)`，见 [src/core/play.ts](src/core/play.ts) 与 [src/core/ai.ts](src/core/ai.ts)。

## 目录结构

```
src/
├── core/                # 与界面无关的规则逻辑
│   ├── types.ts         # 花色 / 点数 / 方位 / 顺时针顺序
│   ├── deck.ts          # 建牌 / 洗牌 / 发牌 / 排序
│   ├── card.ts          # 按花色分组（南家 / 翻开后的对手手牌共用）
│   ├── play.ts          # 墩 / 回合状态机
│   ├── score.ts         # 计分（penalty point）
│   └── ai.ts            # AI 选牌
├── components/          # 界面组件
│   ├── CardComponent.tsx  # 单张牌（SVG）
│   ├── PlayerHand.tsx     # 南家手牌（按花色分组）
│   ├── OpponentHand.tsx   # 北 / 西 / 东家手牌（可显示 / 隐藏）
│   ├── TrickArea.tsx      # 牌桌中央的出牌区
│   ├── PlayBar.tsx        # 底部出牌栏
│   ├── StatusPanel.tsx    # 左上角局况（含各家的 penalty point）
│   ├── ScoreBoard.tsx     # 结算面板（各家 penalty point）
│   ├── MenuBar.tsx        # 顶部菜单栏
│   └── RulesDialog.tsx    # 规则说明
├── app/types.ts         # App 层共享类型（撤销快照）
├── hooks/useUiScale.ts  # 窗口变矮时整体等比缩放
├── utils/speed.ts       # 游戏速度档位（菜单与 AI 延时共用）
├── styles/              # SCSS（与 shengji 相同的目录约定）
└── App.tsx              # 主界面组装
```
