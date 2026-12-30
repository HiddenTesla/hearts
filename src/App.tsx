// ============================================================
// 根组件 —— 红心大战主界面
// 已实现发牌、传牌（3 张，按局数循环方向）与收牌确认、出牌合法性
// （首墩 2♣、必须跟花色、首墩禁红桃/黑桃 Q、heartbreak）、
// 墩大小判定、计分（penalty point）、累计得分与整场终局（达到终局线）。
// 页面载入时不自动开局：点「新的一场」选终局线后才发牌。
// ============================================================

import { type MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aiChooseCard, aiChoosePass } from "./core/ai.ts";
import { deal } from "./core/deck.ts";
import {
  PASS_COUNT,
  PASS_DIRECTION_NAME_ZH,
  applyPass,
  passDirectionForRound,
  passReceiver,
} from "./core/pass.ts";
import {
  type PlayState,
  TRICK_COUNT,
  collectTrick,
  createPlayState,
  endRoundEarly,
  isTrickComplete,
  legalCards,
  playCard,
} from "./core/play.ts";
import {
  type RoundRecord,
  type ScoringRules,
  DEFAULT_TARGET_PENALTY,
  allScoringCardsPlayed,
  computePenaltyPoints,
  lowestPenaltyPlayers,
  minPenalty,
  reachedTarget,
  sumPenaltyPoints,
} from "./core/score.ts";
import {
  type Card,
  type Hands,
  HUMAN,
  PlayerPosition as Pos,
  POSITION_NAME_ZH,
  RANK_NAME,
  SUIT_SYMBOL,
} from "./core/types.ts";
import { useUiScale } from "./hooks/useUiScale.ts";
import { SPEED_MULTIPLIERS } from "./utils/speed.ts";
import { type PassPhase, type ReceivedPhase, type UndoSnapshot } from "./app/types.ts";
import { animatePlayedCards, animateTrickToWinner } from "./app/cardAnimation.ts";
import MenuBar from "./components/MenuBar.tsx";
import StatusPanel from "./components/StatusPanel.tsx";
import OpponentHand from "./components/OpponentHand.tsx";
import PlayerHand from "./components/PlayerHand.tsx";
import TrickArea from "./components/TrickArea.tsx";
import PlayBar from "./components/PlayBar.tsx";
import PassPanel from "./components/PassPanel.tsx";
import ReceivedPanel from "./components/ReceivedPanel.tsx";
import ScoreBoard from "./components/ScoreBoard.tsx";
import RulesDialog from "./components/RulesDialog.tsx";
import ScoreHistoryDialog from "./components/ScoreHistoryDialog.tsx";
import CardTrackerDialog from "./components/CardTrackerDialog.tsx";
import NewGameDialog from "./components/NewGameDialog.tsx";

/** AI 出牌间隔（ms） */
const AI_DELAY_MS = 650;

/** 尚未开局时的空手牌（保持引用稳定，避免 useMemo 依赖每次变化） */
const EMPTY_HAND: Card[] = [];

/** 尚未开局时的空手牌（计牌器用，保持引用稳定） */
const EMPTY_HANDS: Hands = {
  [Pos.South]: [],
  [Pos.West]: [],
  [Pos.North]: [],
  [Pos.East]: [],
};

export default function App() {
  const uiStyle = useUiScale();
  /** 当前这一局；null = 还没开局（或正在传牌阶段） */
  const [playState, setPlayState] = useState<PlayState | null>(null);
  /** 传牌阶段：发牌后、出牌前等待本方选 3 张牌；null = 不在传牌阶段 */
  const [passPhase, setPassPhase] = useState<PassPhase | null>(null);
  /** 传牌阶段本方选中的牌 id（最多 PASS_COUNT 张，按点击顺序） */
  const [passSelection, setPassSelection] = useState<string[]>([]);
  /** 收牌确认阶段：传牌完成后标出收到的 3 张牌，确认后才开始出牌 */
  const [receivedPhase, setReceivedPhase] = useState<ReceivedPhase | null>(null);
  /** 终局线：任一家的累计 penalty point 达到它，整场结束 */
  const [targetScore, setTargetScore] = useState(DEFAULT_TARGET_PENALTY);
  /** 「新的一场」弹窗是否打开 */
  const [newGameOpen, setNewGameOpen] = useState(false);
  /** 撤销栈（玩家与 AI 的出牌都会压栈） */
  const [history, setHistory] = useState<UndoSnapshot[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  /** 计分版弹窗（查看 → 计分版）是否打开 */
  const [scoreHistoryOpen, setScoreHistoryOpen] = useState(false);
  /** 计牌器弹窗（查看 → 计牌器）是否打开 */
  const [trackerOpen, setTrackerOpen] = useState(false);
  /** 已翻篇的各局计分记录（累计得分的来源） */
  const [roundRecords, setRoundRecords] = useState<RoundRecord[]>([]);
  /** 正在播放收墩飞行动画的牌 id */
  const [animatingCardIds, setAnimatingCardIds] = useState<Set<string>>(new Set());
  /** 游戏速度档位（1..5）：越小倍率越快，控制 AI 出牌间隔 */
  const [gameSpeed, setGameSpeed] = useState(3);
  /** 增强鼠标右键：右键 = 点「出牌」，同时屏蔽浏览器右键菜单 */
  const [rightClickConfirm, setRightClickConfirm] = useState(true);
  /** 可选规则 Jack of Diamonds：开启后方块 J 计 -10 分（不算 penalty card，首墩可出） */
  const [jackOfDiamonds, setJackOfDiamonds] = useState(false);
  /** 当前计分规则（传给计分 / AI / 界面） */
  const scoringRules = useMemo<ScoringRules>(() => ({ jackOfDiamonds }), [jackOfDiamonds]);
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

  const trickComplete = playState !== null && isTrickComplete(playState);

  /**
   * 所有分牌（红心 + 黑桃 Q，开启 Jack of Diamonds 时含方块 J）都已打出且已收入已完成的墩，
   * 且不在收墩动画中：此时可提前结束本局（剩余牌全 0 分，得分不变）。
   */
  const canEndRoundEarly = playState !== null
    && !playState.over
    && !trickComplete
    && allScoringCardsPlayed(playState, scoringRules);

  /**
   * 已结算的墩：已收走的墩 + 本墩已出齐但还在收墩动画中的那一墩。
   * 一局结束时 playState.trick 就是最后一墩（已在 tricks 里），不重复计入。
   */
  const scoredTricks = useMemo(() => {
    if (!playState) return [];
    const tricks = playState.tricks;
    if (trickComplete && tricks[tricks.length - 1] !== playState.trick) {
      return [...tricks, playState.trick];
    }
    return tricks;
  }, [playState, trickComplete]);

  /** 本局各家的 penalty point（红心 1 分 / 黑桃 Q 13 分；开启 Jack of Diamonds 时方块 J 为 -10 分） */
  const penalty = useMemo(
    () => computePenaltyPoints(scoredTricks, scoringRules),
    [scoredTricks, scoringRules],
  );

  /**
   * 计分版：各局的计分记录。
   * 已翻篇的记在 roundRecords；当前这局结束后（尚未点「下一局」）也会临时算作一局，
   * 这样结算浮层与计分版都能看到本局，且撤回到局中时它会自动消失（不会重复计分）。
   */
  const rounds = useMemo<RoundRecord[]>(() => {
    if (!playState || !playState.over) return roundRecords;
    return [
      ...roundRecords,
      {
        round: roundRecords.length + 1,
        points: penalty.points,
        sweep: penalty.sweep,
        sweepPlayer: penalty.sweepPlayer,
      },
    ];
  }, [roundRecords, playState, penalty]);

  /** 各家累计 penalty point（含当前这局） */
  const totals = useMemo(() => sumPenaltyPoints(rounds), [rounds]);

  /** 各家累计得分（不含本局）：本场已归档各局之和（左上角面板用） */
  const archivedTotals = useMemo(
    () => sumPenaltyPoints(roundRecords),
    [roundRecords],
  );

  /** 各家累计得分（含本局）：累计（不含本局）+ 本局已得分（左上角面板用） */
  const liveTotals = useMemo(() => ({
    [Pos.South]: archivedTotals[Pos.South] + penalty.points[Pos.South],
    [Pos.West]: archivedTotals[Pos.West] + penalty.points[Pos.West],
    [Pos.North]: archivedTotals[Pos.North] + penalty.points[Pos.North],
    [Pos.East]: archivedTotals[Pos.East] + penalty.points[Pos.East],
  }), [archivedTotals, penalty]);

  /**
   * 整场是否结束：只在一局结束时判定（不是一局的过程中）。
   * 有任一家的累计达到终局线即结束，累计最低者为赢家。
   */
  const matchOver = playState !== null
    && playState.over
    && reachedTarget(totals, targetScore);

  /** 整场赢家（累计最低，可并列） */
  const matchWinners = useMemo(
    () => (matchOver ? lowestPenaltyPlayers(totals) : []),
    [matchOver, totals],
  );

  /** 开始一局：发牌；本局需要传牌则先进入传牌阶段，否则直接开始出牌 */
  const beginRound = useCallback((roundNumber: number) => {
    const hands = deal();
    const direction = passDirectionForRound(roundNumber);
    setHistory([]);
    setSelectedCardId(null);
    setPassSelection([]);
    setReceivedPhase(null);
    setAnimatingCardIds(new Set());
    if (direction === null) {
      setPassPhase(null);
      setPlayState(createPlayState(hands));
      return;
    }
    setPlayState(null);
    setPassPhase({ round: roundNumber, direction, hands });
  }, []);

  /** 开始新的一场：清空计分版、采用新的终局线与可选规则，从第 1 局重新开始 */
  const startMatch = useCallback((target: number, jack: boolean) => {
    setTargetScore(target);
    setJackOfDiamonds(jack);
    setRoundRecords([]);
    setNewGameOpen(false);
    beginRound(1);
  }, [beginRound]);

  /** 下一局：本局归档进计分版，同场继续（累计不清零） */
  const nextRound = useCallback(() => {
    if (playState?.over) {
      const { points, sweep, sweepPlayer } = penalty;
      setRoundRecords(prev => [
        ...prev,
        { round: prev.length + 1, points, sweep, sweepPlayer },
      ]);
    }
    // 当前局已归档进 roundRecords，下一局是本场的第 roundRecords.length + 2 局
    beginRound(roundRecords.length + 2);
  }, [playState, penalty, roundRecords.length, beginRound]);

  // ---- AI 出牌：轮到非本方时自动打一张 ----
  useEffect(() => {
    if (!playState || playState.over || trickComplete || playState.turn === HUMAN) return;
    const player = playState.turn;
    const timer = window.setTimeout(() => {
      if (playState.hands[player].length === 0) return;
      const card = aiChooseCard(playState, player, scoringRules);
      // 压入撤销点（AI 出牌前的状态）
      setHistory(prev => [...prev, { kind: "play", manual: false, state: playState }]);
      animatePlayedCards(player, [card], setAnimatingCardIds);
      setPlayState(prev => (prev ? playCard(prev, player, card) : prev));
    }, gameDelay(AI_DELAY_MS));
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playState, gameSpeed, scoringRules]);

  // ---- 收墩：本墩出齐后稍等，再把 4 张牌飞往赢墩者手中，动画结束后开下一墩 ----
  useEffect(() => {
    if (!playState || !trickComplete || playState.over) return;
    const winner = playState.trick.winner;
    if (!winner) {
      setPlayState(prev => (prev && isTrickComplete(prev) ? collectTrick(prev) : prev));
      return;
    }
    let cancelled = false;
    const cards = playState.trick.plays.map(play => play.card);
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void animateTrickToWinner(cards, winner, setAnimatingCardIds).then(() => {
        if (cancelled) return;
        setPlayState(prev => (prev && isTrickComplete(prev) ? collectTrick(prev) : prev));
      });
    }, gameDelay(1100));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playState, trickComplete, gameSpeed]);

  /** 当前展示的四家手牌：传牌 / 收牌确认阶段用手牌快照，出牌阶段用 playState 的手牌 */
  const shownHands = playState
    ? playState.hands
    : passPhase
      ? passPhase.hands
      : receivedPhase
        ? receivedPhase.hands
        : null;
  const hand = shownHands ? shownHands[HUMAN] : EMPTY_HAND;
  const selectedCard = useMemo(
    () => hand.find(card => card.id === selectedCardId) ?? null,
    [hand, selectedCardId],
  );

  const humanTurn = playState !== null
    && !playState.over
    && !trickComplete
    && playState.turn === HUMAN;

  /** 本方当前可出的牌；非本方回合为 null（不做限制） */
  const legalCardIds = useMemo<ReadonlySet<string> | null>(() => {
    if (!humanTurn || !playState) return null;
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

  /** 提示：让 AI 替本方选牌（只选中，不自动出牌 / 传牌） */
  const handleHint = () => {
    if (passPhase) {
      setPassSelection(aiChoosePass(passPhase.hands[HUMAN], scoringRules).map(card => card.id));
      return;
    }
    if (playState && humanTurn) {
      const card = aiChooseCard(playState, HUMAN, scoringRules);
      setSelectedCardId(card.id);
    }
  };

  const handlePlay = () => {
    if (!playState || !selectedCard || !canPlay) return;
    // 压入撤销点（玩家出牌前的状态）；记录打出的牌，撤销后自动选中
    setHistory(prev => [...prev, {
      kind: "play",
      manual: true,
      played: [selectedCard],
      state: playState,
    }]);
    animatePlayedCards(HUMAN, [selectedCard], setAnimatingCardIds);
    setPlayState(prev => (prev ? playCard(prev, HUMAN, selectedCard) : prev));
    setSelectedCardId(null);
  };

  /**
   * 提前结束本局（按钮只在所有分牌都已打出时出现）：
   * 清空剩余手牌、标记 over，得分不变（剩余牌全 0 分）。
   */
  const handleEndRoundEarly = () => {
    if (!playState || playState.over) return;
    setSelectedCardId(null);
    setPlayState(prev => (prev && !prev.over ? endRoundEarly(prev) : prev));
  };

  /** 传牌阶段：点击手牌选中 / 取消选中，最多选 PASS_COUNT 张 */
  const handlePassSelect = (card: Card) => {
    setPassSelection(prev => {
      if (prev.includes(card.id)) return prev.filter(id => id !== card.id);
      if (prev.length >= PASS_COUNT) return prev;
      return [...prev, card.id];
    });
  };

  /**
   * 确认传牌：四家同时各选出 3 张牌交换。
   * 本方按选中的 3 张；其余三家由 AI 从各自发到的手牌里挑。
   * 因为四家都是同时选的，别人传来的牌不会再被传出去。
   */
  const handlePass = () => {
    if (!passPhase || passSelection.length !== PASS_COUNT) return;
    const humanCards = passPhase.hands[HUMAN];
    const humanPicks = passSelection
      .map(id => humanCards.find(card => card.id === id))
      .filter((card): card is Card => card !== undefined);
    if (humanPicks.length !== PASS_COUNT) return;

    const picks = {
      [Pos.South]: humanPicks,
      [Pos.West]: aiChoosePass(passPhase.hands[Pos.West], scoringRules),
      [Pos.North]: aiChoosePass(passPhase.hands[Pos.North], scoringRules),
      [Pos.East]: aiChoosePass(passPhase.hands[Pos.East], scoringRules),
    };
    const passedHands = applyPass(passPhase.hands, picks, passPhase.direction);
    // 压入撤销点（传牌前的状态）：撤销后回到传牌阶段，可重新选 3 张牌
    setHistory(prev => [...prev, { kind: "pass", state: passPhase }]);
    // 收到的牌 = 传牌后拿到、传牌前不在自己手里的牌
    const beforeIds = new Set(passPhase.hands[HUMAN].map(card => card.id));
    const receivedIds = passedHands[HUMAN]
      .filter(card => !beforeIds.has(card.id))
      .map(card => card.id);
    setPassPhase(null);
    setPassSelection([]);
    setReceivedPhase({ hands: passedHands, receivedIds });
  };

  /** 收牌确认：看过并确认收到的 3 张牌后，才开始出牌 */
  const handleConfirmReceived = () => {
    if (!receivedPhase) return;
    setReceivedPhase(null);
    setPlayState(createPlayState(receivedPhase.hands));
  };

  /**
   * 撤销点：恢复到该快照后是一个由本方决策的阶段：
   * - 传牌快照（回到重新选 3 张牌）；
   * - 本方回合的出牌快照（回到上一次本方出牌之前，中间 AI 的出牌一并撤回）。
   */
  function isUndoTargetSnapshot(snap: UndoSnapshot): boolean {
    if (snap.kind === "pass") return true;
    return snap.state.turn === HUMAN;
  }

  /** 撤销目标：从 history 末尾向前找最近一个撤销点 */
  function resolveUndo(): { idx: number; steps: number } | null {
    for (let i = history.length - 1; i >= 0; i--) {
      if (isUndoTargetSnapshot(history[i])) {
        return { idx: i, steps: history.length - i };
      }
    }
    return null;
  }

  const undoTarget = resolveUndo();
  const undoTargetSnap = undoTarget ? history[undoTarget.idx] : null;
  const undoTitle = !undoTarget || !undoTargetSnap
    ? "暂无可撤销的操作"
    : undoTargetSnap.kind === "pass"
      ? `撤销 ${undoTarget.steps} 步，回到传牌（重新选 3 张牌）`
      : `撤销 ${undoTarget.steps} 步，回到上一次你出牌之前`;

  /** 撤销：回到最近的决策点（传牌 / 上一次本方出牌之前，见 resolveUndo） */
  function undo() {
    if (!undoTarget) return;
    const snap = history[undoTarget.idx];
    if (!snap) return;
    setHistory(prev => prev.slice(0, undoTarget.idx));
    if (snap.kind === "pass") {
      // 撤销传牌：回到传牌阶段重新选牌（清空已选的 3 张）
      setPlayState(null);
      setReceivedPhase(null);
      setPassPhase(snap.state);
      setPassSelection([]);
      setSelectedCardId(null);
      return;
    }
    setPassPhase(null);
    setReceivedPhase(null);
    setPlayState(snap.state);
    // 撤销回到出牌前：把刚打出的牌放回手牌后保持选中
    if (snap.manual && snap.played && snap.played.length > 0) {
      setSelectedCardId(snap.played[0].id);
    }
    else {
      setSelectedCardId(null);
    }
  }

  /**
   * 上一墩（「显示上墩」开关与「上墩赢家」提示的数据源）。
   * 第 13 墩收完时 playState.trick 就是最后一墩（已在 tricks 里），
   * 此时上一墩应取倒数第二墩，避免把本墩当成上一墩重复显示。
   */
  const lastTrick = useMemo(() => {
    if (!playState) return null;
    const { tricks, trick } = playState;
    if (tricks.length === 0) return null;
    const last = tricks[tricks.length - 1];
    if (last === trick) {
      return tricks.length > 1 ? tricks[tricks.length - 2] : null;
    }
    return last;
  }, [playState]);

  /**
   * 计牌器：本局已经出的牌（已收的墩 + 当前墩已出的牌）。
   * 第 13 墩收完后 playState.trick 就是最后一墩（已在 tricks 里），不重复计入。
   */
  const playedCards = useMemo(() => {
    if (!playState) return [];
    const { tricks, trick } = playState;
    const cards = tricks.flatMap(t => t.plays.map(play => play.card));
    if (tricks.length === 0 || tricks[tricks.length - 1] !== trick) {
      cards.push(...trick.plays.map(play => play.card));
    }
    return cards;
  }, [playState]);

  const selectedLabel = selectedCard
    ? `${SUIT_SYMBOL[selectedCard.suit]} ${RANK_NAME[selectedCard.rank]}`
    : null;

  // ---- 传牌阶段派生值 ----
  /** 本方（南家）本局把牌传给谁 */
  const passTarget = passPhase ? passReceiver(HUMAN, passPhase.direction) : null;
  /** 本方是否已选满 PASS_COUNT 张牌，可以确认传牌 */
  const canPass = passPhase !== null && passSelection.length === PASS_COUNT;
  /** 传牌阶段选中的牌 id 集合（多选高亮） */
  const passSelectedIds = useMemo(() => new Set(passSelection), [passSelection]);

  /** 收牌确认阶段：收到的 3 张牌（中央面板展示用） */
  const receivedCards = useMemo(() => {
    if (!receivedPhase) return [];
    const receivedHand = receivedPhase.hands[HUMAN];
    return receivedPhase.receivedIds
      .map(id => receivedHand.find(card => card.id === id))
      .filter((card): card is Card => card !== undefined);
  }, [receivedPhase]);
  /** 收牌确认阶段高亮的牌 id 集合（手牌里标出收到的 3 张） */
  const receivedSelectedIds = useMemo(
    () => new Set(receivedPhase ? receivedPhase.receivedIds : []),
    [receivedPhase],
  );

  /** 底部出牌栏的标题 / 提示（传牌 / 收牌确认 / 出牌阶段切换） */
  let barTitle: string;
  let barHint: string;
  if (passPhase && passTarget) {
    barTitle = "传牌";
    barHint = passSelection.length === PASS_COUNT
      ? `已选 ${PASS_COUNT} 张，点「传牌」交给${POSITION_NAME_ZH[passTarget]}家`
      : `请选 ${PASS_COUNT} 张牌传给${PASS_DIRECTION_NAME_ZH[passPhase.direction]}的`
        + `${POSITION_NAME_ZH[passTarget]}家（已选 ${passSelection.length} / ${PASS_COUNT}）`;
  }
  else if (receivedPhase) {
    barTitle = "收牌完成";
    barHint = `这是你收到的 ${PASS_COUNT} 张牌（已标出），确认后开始出牌`;
  }
  else if (playState?.over) {
    barTitle = matchOver ? "整场结束" : "本局结束";
    barHint = matchOver ? "点击「新的一场」重新开始" : "点击「下一局」继续本场";
  }
  else if (trickComplete) {
    barTitle = "收墩中…";
    barHint = "本墩已出齐，牌飞向赢墩者…";
  }
  else if (humanTurn) {
    barTitle = "轮到你出牌";
    barHint = selectedLabel ? `已选：${selectedLabel}` : "点击下方手牌选择一张牌";
  }
  else {
    barTitle = `${POSITION_NAME_ZH[playState ? playState.turn : HUMAN]}出牌中…`;
    barHint = "等待其他玩家出牌…";
  }

  /**
   * 增强鼠标右键：右键 = 点「出牌」（传牌阶段 = 点「传牌」，收牌确认阶段 = 点「开始出牌」）。
   * 开关打开时屏蔽浏览器右键菜单（弹窗里也只屏蔽，不触发动作）；
   * 只在轮到自己且已选牌（或已选满 3 张传牌 / 收牌确认）时生效，其余时候右键什么也不做。
   */
  function handleContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    if (!rightClickConfirm) return;
    event.preventDefault();
    const target = event.target;
    if (target instanceof Element && target.closest(".dialog-mask")) {
      return;
    }
    if (passPhase) {
      if (canPass) handlePass();
      return;
    }
    if (receivedPhase) {
      handleConfirmReceived();
      return;
    }
    if (humanTurn && selectedCard) {
      handlePlay();
    }
  }

  return (
    <div className="app" style={uiStyle} onContextMenu={handleContextMenu}>
      <MenuBar
        onNewGame={() => setNewGameOpen(true)}
        onViewRules={() => setRulesOpen(true)}
        onViewScores={() => setScoreHistoryOpen(true)}
        onViewTracker={() => setTrackerOpen(true)}
        trackerDisabled={!playState}
        gameSpeed={gameSpeed}
        onChangeSpeed={setGameSpeed}
        rightClickConfirm={rightClickConfirm}
        onChangeRightClick={setRightClickConfirm}
      />

      {shownHands
        ? (
          <>
            <div className="stage">
              {/* ---- 顶部：北家 + 左上角状态面板（面板在流内，不盖住西家手牌） ---- */}
              <div className="stage__north">
                <StatusPanel
                  trickNumber={playState ? playState.trick.number : 1}
                  turn={playState ? playState.turn : null}
                  phaseLabel={passPhase ? "传牌中" : receivedPhase ? "收牌确认" : null}
                  over={playState?.over ?? false}
                  trickComplete={trickComplete}
                  target={targetScore}
                  totals={archivedTotals}
                  liveTotals={liveTotals}
                  penalty={penalty.points}
                />
                <div className="stage__north-hand">
                  <OpponentHand
                    position={Pos.North}
                    cards={shownHands[Pos.North]}
                    faceUp={visibility[Pos.North]}
                    onToggleVisibility={() => toggleVisibility(Pos.North)}
                  />
                </div>
              </div>

              {/* ---- 中部：西家 + 牌桌 + 东家 ---- */}
              <div className="table">
                <div className="table__west">
                  <OpponentHand
                    position={Pos.West}
                    cards={shownHands[Pos.West]}
                    faceUp={visibility[Pos.West]}
                    onToggleVisibility={() => toggleVisibility(Pos.West)}
                  />
                </div>

                <div className="table__center">
                  {playState
                    ? (
                      <TrickArea
                        trick={playState.trick}
                        turn={playState.turn}
                        over={playState.over}
                        lastTrick={lastTrick}
                        rules={scoringRules}
                        animatingCardIds={animatingCardIds}
                      />
                    )
                    : passPhase && passTarget
                      ? (
                        <PassPanel
                          round={passPhase.round}
                          direction={passPhase.direction}
                          receiver={passTarget}
                          selectedCount={passSelection.length}
                        />
                      )
                      : receivedPhase && (
                        <ReceivedPanel received={receivedCards} />
                      )}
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
                    {canEndRoundEarly && (
                      <div className="end-round">
                        <button
                          type="button"
                          className="end-round__button"
                          onClick={handleEndRoundEarly}
                        >
                          结束此局
                        </button>
                        <span
                          className="end-round__help"
                          tabIndex={0}
                          role="img"
                          aria-label="提前结束本局说明"
                        >
                          ?
                          <span className="end-round__tip" role="tooltip">
                            {`所有分牌（${jackOfDiamonds
                              ? "13 张红心、黑桃 Q 与方块 J"
                              : "13 张红心与黑桃 Q"}）都已打出，剩余的牌全是 0 分，`
                              + "直接结束本局不会改变得分。"}
                          </span>
                        </span>
                      </div>
                    )}
                  </div>
                  {playState && playState.over && (
                    <div className="game-over">
                      {matchOver
                        ? (
                          <>
                            <div className="game-over__title">整场结束</div>
                            <div className="game-over__winner">
                              {matchWinners.map(pos => POSITION_NAME_ZH[pos]).join("、")}
                              {" 赢下整场（累计 "}
                              {minPenalty(totals)}
                              {" 分）"}
                            </div>
                            <div className="game-over__text">
                              有人达到终局线 {targetScore}
                            </div>
                          </>
                        )
                        : (
                          <>
                            <div className="game-over__title">本局结束</div>
                            <div className="game-over__text">
                              {playState.tricks.length < TRICK_COUNT
                                ? `提前结束（已打 ${playState.tricks.length} 墩） · 终局线 ${targetScore}`
                                : `共 ${playState.tricks.length} 墩 · 终局线 ${targetScore}`}
                            </div>
                          </>
                        )}
                      <ScoreBoard
                        points={penalty.points}
                        totals={totals}
                        sweep={penalty.sweep}
                        sweepPlayer={penalty.sweepPlayer}
                      />
                      {matchOver
                        ? (
                          <button
                            type="button"
                            className="game-over__button"
                            onClick={() => setNewGameOpen(true)}
                          >
                            新的一场…
                          </button>
                        )
                        : (
                          <button
                            type="button"
                            className="game-over__button"
                            onClick={nextRound}
                          >
                            下一局
                          </button>
                        )}
                    </div>
                  )}
                </div>

                <div className="table__east">
                  <OpponentHand
                    position={Pos.East}
                    cards={shownHands[Pos.East]}
                    faceUp={visibility[Pos.East]}
                    onToggleVisibility={() => toggleVisibility(Pos.East)}
                  />
                </div>
              </div>

              {/* ---- 底部：南家（玩家） ---- */}
              <div className="bottom-area" ref={bottomRef}>
                <div className="center-row center-row--playbar">
                  <PlayBar
                    title={barTitle}
                    hint={barHint}
                    canPlay={passPhase ? canPass : receivedPhase ? true : canPlay}
                    playLabel={passPhase ? "传牌" : receivedPhase ? "开始出牌" : "出牌"}
                    canClear={!receivedPhase}
                    canHint={passPhase !== null || humanTurn}
                    onHint={handleHint}
                    onPlay={passPhase ? handlePass : receivedPhase ? handleConfirmReceived : handlePlay}
                    onClear={passPhase
                      ? () => setPassSelection([])
                      : () => setSelectedCardId(null)}
                  />
                </div>
                <div className="hand-row" data-player-hand={HUMAN}>
                  <PlayerHand
                    cards={hand}
                    selectedCardId={passPhase || receivedPhase ? null : selectedCardId}
                    selectedCardIds={passPhase
                      ? passSelectedIds
                      : receivedPhase
                        ? receivedSelectedIds
                        : undefined}
                    legalCardIds={passPhase || receivedPhase ? null : legalCardIds}
                    onSelectCard={passPhase
                      ? handlePassSelect
                      : receivedPhase
                        ? undefined
                        : handleSelectCard}
                    fitWidth={handWidth}
                  />
                </div>
              </div>
            </div>
          </>
        )
        : (
          <>
            <StatusPanel
              overlay={true}
              trickNumber={null}
              turn={null}
              over={false}
              target={targetScore}
              totals={archivedTotals}
              liveTotals={liveTotals}
              penalty={penalty.points}
            />
            <div className="start-screen">
              <div className="start-screen__title">红心大战</div>
              <div className="start-screen__text">
                {"一副牌、四个人、26 分 penalty point。红心与黑桃 Q 都是罚分，"
                  + "谁先到达终局线谁就出局，累计最低者赢下整场。"}
              </div>
              <button
                type="button"
                className="start-screen__button"
                onClick={() => setNewGameOpen(true)}
              >
                新的一场…
              </button>
            </div>
          </>
        )}

      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ScoreHistoryDialog
        open={scoreHistoryOpen}
        onClose={() => setScoreHistoryOpen(false)}
        rounds={rounds}
        totals={totals}
      />
      <CardTrackerDialog
        open={trackerOpen}
        plays={playedCards}
        hands={playState ? playState.hands : EMPTY_HANDS}
        jackOfDiamonds={jackOfDiamonds}
        onClose={() => setTrackerOpen(false)}
      />
      <NewGameDialog
        open={newGameOpen}
        initialTarget={targetScore}
        initialJackOfDiamonds={jackOfDiamonds}
        hasProgress={rounds.length > 0
          || passPhase !== null
          || receivedPhase !== null
          || (playState !== null && !playState.over)}
        onCancel={() => setNewGameOpen(false)}
        onStart={startMatch}
      />
    </div>
  );
}
