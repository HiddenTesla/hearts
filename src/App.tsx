// ============================================================
// 根组件 —— 红心大战主界面
// 已实现发牌、出牌合法性（首墩 2♣、必须跟花色、首墩禁红桃/黑桃 Q、heartbreak）、墩大小判定与计分（penalty point）。
// ============================================================

import { type MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aiChooseCard } from "./core/ai.ts";
import { deal } from "./core/deck.ts";
import {
  type PlayState,
  collectTrick,
  createPlayState,
  isTrickComplete,
  legalCards,
  playCard,
  remainingCounts,
} from "./core/play.ts";
import {
  type RoundRecord,
  computePenaltyPoints,
  sumPenaltyPoints,
} from "./core/score.ts";
import {
  type Card,
  HUMAN,
  PlayerPosition as Pos,
  POSITION_NAME_ZH,
  RANK_NAME,
  SUIT_SYMBOL,
} from "./core/types.ts";
import { useUiScale } from "./hooks/useUiScale.ts";
import { SPEED_MULTIPLIERS } from "./utils/speed.ts";
import { type UndoSnapshot } from "./app/types.ts";
import { animatePlayedCards, animateTrickToWinner } from "./app/cardAnimation.ts";
import MenuBar from "./components/MenuBar.tsx";
import StatusPanel from "./components/StatusPanel.tsx";
import OpponentHand from "./components/OpponentHand.tsx";
import PlayerHand from "./components/PlayerHand.tsx";
import TrickArea from "./components/TrickArea.tsx";
import PlayBar from "./components/PlayBar.tsx";
import ScoreBoard from "./components/ScoreBoard.tsx";
import RulesDialog from "./components/RulesDialog.tsx";
import ScoreHistoryDialog from "./components/ScoreHistoryDialog.tsx";

/** AI 出牌间隔（ms） */
const AI_DELAY_MS = 650;

export default function App() {
  const uiStyle = useUiScale();
  const [playState, setPlayState] = useState<PlayState>(() => createPlayState(deal()));
  /** 撤销栈（玩家与 AI 的出牌都会压栈） */
  const [history, setHistory] = useState<UndoSnapshot[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  /** 计分版弹窗（查看 → 计分版）是否打开 */
  const [scoreHistoryOpen, setScoreHistoryOpen] = useState(false);
  /** 已翻篇的各局计分记录（累计得分的来源） */
  const [roundRecords, setRoundRecords] = useState<RoundRecord[]>([]);
  /** 正在播放收墩飞行动画的牌 id */
  const [animatingCardIds, setAnimatingCardIds] = useState<Set<string>>(new Set());
  /** 游戏速度档位（1..5）：越小倍率越快，控制 AI 出牌间隔 */
  const [gameSpeed, setGameSpeed] = useState(3);
  /** 增强鼠标右键：右键 = 点「出牌」，同时屏蔽浏览器右键菜单 */
  const [rightClickConfirm, setRightClickConfirm] = useState(true);
  /**
   * 各家手牌的显示 / 隐藏：对手默认只看牌背，点「显示」可翻开验看。
   * 南家（本方手牌）始终明牌，不参与切换（同 shengji）。
   */
  const [visibility, setVisibility] = useState<Record<Pos, boolean>>({
    [Pos.South]: true,
    [Pos.West]: false,
    [Pos.North]: false,
    [Pos.East]: false,
  });

  /** 切换某家手牌的显示 / 隐藏 */
  function toggleVisibility(pos: Pos) {
    setVisibility(prev => ({
      ...prev,
      [pos]: !prev[pos],
    }));
  }

  const gameDelay = (baseMs: number) =>
    Math.round(baseMs * SPEED_MULTIPLIERS[gameSpeed - 1]);

  /** 底部手牌区宽度：用于自动收紧手牌重叠步长 */
  const bottomRef = useRef<HTMLDivElement>(null);
  const [handWidth, setHandWidth] = useState(0);
  useEffect(() => {
    const element = bottomRef.current;
    if (!element) return;
    const update = () => setHandWidth(element.clientWidth - 32);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const trickComplete = isTrickComplete(playState);

  /**
   * 已结算的墩：已收走的墩 + 本墩已出齐但还在收墩动画中的那一墩。
   * 整局结束时 playState.trick 就是最后一墩（已在 tricks 里），不重复计入。
   */
  const scoredTricks = useMemo(() => {
    const tricks = playState.tricks;
    if (trickComplete && tricks[tricks.length - 1] !== playState.trick) {
      return [...tricks, playState.trick];
    }
    return tricks;
  }, [playState, trickComplete]);

  /** 本局各家的 penalty point（红心 1 分 / 黑桃 Q 13 分，赢墩者获得该墩全部分） */
  const penalty = useMemo(() => computePenaltyPoints(scoredTricks), [scoredTricks]);

  /**
   * 计分版：各局的计分记录。
   * 已翻篇的记在 roundRecords；当前这局结束后（尚未点「新一局」）也会临时算作一局，
   * 这样终局浮层与计分版都能看到本局，且撤回到局中时它会自动消失（不会重复计分）。
   */
  const rounds = useMemo<RoundRecord[]>(() => {
    if (!playState.over) return roundRecords;
    return [
      ...roundRecords,
      {
        round: roundRecords.length + 1,
        points: penalty.points,
        sweep: penalty.sweep,
        sweepPlayer: penalty.sweepPlayer,
      },
    ];
  }, [roundRecords, playState.over, penalty]);

  /** 各家累计 penalty point（含当前这局） */
  const totals = useMemo(() => sumPenaltyPoints(rounds), [rounds]);

  const newGame = useCallback(() => {
    // 上一局已结束：先把它归档进计分版（累计分不清零）
    if (playState.over) {
      const { points, sweep, sweepPlayer } = penalty;
      setRoundRecords(prev => [
        ...prev,
        { round: prev.length + 1, points, sweep, sweepPlayer },
      ]);
    }
    setPlayState(createPlayState(deal()));
    setHistory([]);
    setSelectedCardId(null);
    setAnimatingCardIds(new Set());
  }, [playState.over, penalty]);

  // ---- AI 出牌：轮到非本方时自动打一张 ----
  useEffect(() => {
    if (playState.over || trickComplete || playState.turn === HUMAN) return;
    const player = playState.turn;
    const timer = window.setTimeout(() => {
      if (playState.hands[player].length === 0) return;
      const card = aiChooseCard(legalCards(playState, player));
      // 压入撤销点（AI 出牌前的状态）
      setHistory(prev => [...prev, { manual: false, state: playState }]);
      animatePlayedCards(player, [card], setAnimatingCardIds);
      setPlayState(prev => playCard(prev, player, card));
    }, gameDelay(AI_DELAY_MS));
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playState, gameSpeed]);

  // ---- 收墩：本墩出齐后稍等，再把 4 张牌飞往赢墩者手中，动画结束后开下一墩 ----
  useEffect(() => {
    if (!trickComplete || playState.over) return;
    const winner = playState.trick.winner;
    if (!winner) {
      setPlayState(prev => (isTrickComplete(prev) ? collectTrick(prev) : prev));
      return;
    }
    let cancelled = false;
    const cards = playState.trick.plays.map(play => play.card);
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void animateTrickToWinner(cards, winner, setAnimatingCardIds).then(() => {
        if (cancelled) return;
        setPlayState(prev => (isTrickComplete(prev) ? collectTrick(prev) : prev));
      });
    }, gameDelay(1100));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playState, trickComplete, gameSpeed]);

  const hand = playState.hands[HUMAN];
  const selectedCard = useMemo(
    () => hand.find(card => card.id === selectedCardId) ?? null,
    [hand, selectedCardId],
  );

  const humanTurn = !playState.over && !trickComplete && playState.turn === HUMAN;

  /** 本方当前可出的牌；非本方回合为 null（不做限制） */
  const legalCardIds = useMemo<ReadonlySet<string> | null>(() => {
    if (!humanTurn) return null;
    return new Set(legalCards(playState, HUMAN).map(card => card.id));
  }, [playState, humanTurn]);

  // 选中的牌变为不可出时自动取消选中
  useEffect(() => {
    if (selectedCardId && legalCardIds && !legalCardIds.has(selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [selectedCardId, legalCardIds]);

  const canPlay = humanTurn
    && selectedCard !== null
    && legalCardIds !== null
    && legalCardIds.has(selectedCard.id);

  const handleSelectCard = (card: Card) => {
    if (legalCardIds && !legalCardIds.has(card.id)) return;
    setSelectedCardId(prev => (prev === card.id ? null : card.id));
  };

  const handlePlay = () => {
    if (!selectedCard || !canPlay) return;
    // 压入撤销点（玩家出牌前的状态）；记录打出的牌，撤销后自动选中
    setHistory(prev => [...prev, {
      manual: true,
      played: [selectedCard],
      state: playState,
    }]);
    animatePlayedCards(HUMAN, [selectedCard], setAnimatingCardIds);
    setPlayState(prev => playCard(prev, HUMAN, selectedCard));
    setSelectedCardId(null);
  };

  /** 这个快照恢复后，是不是轮到本方（玩家）出牌 */
  function isHumanTurnSnapshot(snap: UndoSnapshot): boolean {
    return snap.state.turn === HUMAN;
  }

  /**
   * 撤销目标：从 history 末尾向前找最近一个「恢复后轮到本方出牌」的快照。
   * 也就是回到上一次本方出牌之前（中间 AI 的出牌一并撤回）。
   */
  function resolveUndo(): { idx: number; steps: number } | null {
    for (let i = history.length - 1; i >= 0; i--) {
      if (isHumanTurnSnapshot(history[i])) {
        return { idx: i, steps: history.length - i };
      }
    }
    return null;
  }

  const undoTarget = resolveUndo();
  const undoTitle = !undoTarget
    ? "暂无可撤销的操作"
    : `撤销 ${undoTarget.steps} 步，回到上一次你出牌之前`;

  /** 撤销：回到上一次本方出牌的决策点（见 resolveUndo） */
  function undo() {
    if (!undoTarget) return;
    const snap = history[undoTarget.idx];
    if (!snap) return;
    setHistory(prev => prev.slice(0, undoTarget.idx));
    setPlayState(snap.state);
    // 撤销回到出牌前：把刚打出的牌放回手牌后保持选中
    if (snap.manual && snap.played && snap.played.length > 0) {
      setSelectedCardId(snap.played[0].id);
    }
    else {
      setSelectedCardId(null);
    }
  }

  const remaining = remainingCounts(playState);
  const lastTrick = playState.tricks.length > 0
    ? playState.tricks[playState.tricks.length - 1]
    : null;

  const selectedLabel = selectedCard
    ? `${SUIT_SYMBOL[selectedCard.suit]} ${RANK_NAME[selectedCard.rank]}`
    : null;

  /**
   * 增强鼠标右键：右键 = 点「出牌」。
   * 开关打开时屏蔽浏览器右键菜单（弹窗里也只屏蔽，不触发动作）；
   * 只在「轮到自己且已选牌」时生效，其余时候右键什么也不做。
   */
  function handleContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    if (!rightClickConfirm) return;
    event.preventDefault();
    const target = event.target;
    if (target instanceof Element && target.closest(".dialog-mask")) {
      return;
    }
    if (humanTurn && selectedCard) {
      handlePlay();
    }
  }

  return (
    <div className="app" style={uiStyle} onContextMenu={handleContextMenu}>
      <MenuBar
        onNewGame={newGame}
        onViewRules={() => setRulesOpen(true)}
        onViewScores={() => setScoreHistoryOpen(true)}
        gameSpeed={gameSpeed}
        onChangeSpeed={setGameSpeed}
        rightClickConfirm={rightClickConfirm}
        onChangeRightClick={setRightClickConfirm}
      />

      <StatusPanel
        trickNumber={playState.trick.number}
        turn={playState.turn}
        remaining={remaining}
        over={playState.over}
        trickComplete={trickComplete}
        penalty={penalty.points}
      />

      <div className="stage">
        {/* ---- 顶部：北家 ---- */}
        <div className="stage__north">
          <OpponentHand
            position={Pos.North}
            cards={playState.hands[Pos.North]}
            faceUp={visibility[Pos.North]}
            onToggleVisibility={() => toggleVisibility(Pos.North)}
          />
        </div>

        {/* ---- 中部：西家 + 牌桌 + 东家 ---- */}
        <div className="table">
          <div className="table__west">
            <OpponentHand
              position={Pos.West}
              cards={playState.hands[Pos.West]}
              faceUp={visibility[Pos.West]}
              onToggleVisibility={() => toggleVisibility(Pos.West)}
            />
          </div>

          <div className="table__center">
            <TrickArea
              trick={playState.trick}
              turn={playState.turn}
              over={playState.over}
              lastWinner={lastTrick?.winner ?? null}
              animatingCardIds={animatingCardIds}
            />
            <div className="action-row">
              <button
                type="button"
                className="undo-button"
                onClick={undo}
                disabled={!undoTarget}
                title={undoTitle}
              >
                ↩ 撤销{undoTarget ? `（${undoTarget.steps}）` : ""}
              </button>
            </div>
            {playState.over && (
              <div className="game-over">
                <div className="game-over__title">本局结束</div>
                <div className="game-over__text">
                  共 {playState.tricks.length} 墩
                </div>
                <ScoreBoard
                  points={penalty.points}
                  totals={totals}
                  sweep={penalty.sweep}
                  sweepPlayer={penalty.sweepPlayer}
                />
                <button type="button" className="game-over__button" onClick={newGame}>
                  新一局
                </button>
              </div>
            )}
          </div>

          <div className="table__east">
            <OpponentHand
              position={Pos.East}
              cards={playState.hands[Pos.East]}
              faceUp={visibility[Pos.East]}
              onToggleVisibility={() => toggleVisibility(Pos.East)}
            />
          </div>
        </div>

        {/* ---- 底部：南家（玩家） ---- */}
        <div className="bottom-area" ref={bottomRef}>
          <div className="center-row center-row--playbar">
            <PlayBar
              title={playState.over
                ? "本局结束"
                : trickComplete
                  ? "收墩中…"
                  : humanTurn
                    ? "轮到你出牌"
                    : `${POSITION_NAME_ZH[playState.turn]}出牌中…`}
              hint={playState.over
                ? "点击「新一局」开始下一局"
                : trickComplete
                  ? "本墩已出齐，牌飞向赢墩者…"
                  : humanTurn
                    ? (selectedLabel ? `已选：${selectedLabel}` : "点击下方手牌选择一张牌")
                    : "等待其他玩家出牌…"}
              canPlay={canPlay}
              onPlay={handlePlay}
              onClear={() => setSelectedCardId(null)}
            />
          </div>
          <div className="hand-row" data-player-hand={HUMAN}>
            <PlayerHand
              cards={hand}
              selectedCardId={selectedCardId}
              legalCardIds={legalCardIds}
              onSelectCard={handleSelectCard}
              fitWidth={handWidth}
            />
          </div>
        </div>
      </div>

      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ScoreHistoryDialog
        open={scoreHistoryOpen}
        onClose={() => setScoreHistoryOpen(false)}
        rounds={rounds}
        totals={totals}
      />
    </div>
  );
}
