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
              传牌：每局发牌完毕、出牌之前，四家同时各选 3 张牌传给指定方位；
              第 1 局传左边、第 2 局传右边、第 3 局传对面、第 4 局不传牌，
              按这 4 局循环。四家是同时选牌的，别人传来的牌不会被再传出去。
              传牌完成后，手牌中标出的 3 张就是你收到的牌，确认后才开始出牌。
              首墩由持有草花 2 的玩家领出，且必须出草花 2。
              跟牌时，若手中有领出者的花色，必须出该花色；若没有，可出任意一张。
              首墩不可出黑桃 Q 或任意红桃，除非别无选择。
              有人领出或垫过红桃后进入 heartbreak；未发生前不可领出红桃，除非别无选择。
              与领出者同花色（包括领出者自己）的牌中点数最大者赢得本墩，
              并成为下一墩的领出者。
              计分（penalty point）：每张红心计 1 分，黑桃 Q 计 13 分，其余牌不计分；
              赢下一墩的人获得该墩的全部 penalty point。
              特例：若某人赢下黑桃 Q 与全部 13 张红心，其得 0 分，其余三家各得 26 分。
              可选规则 Jack of Diamonds（「新的一场」里勾选，默认不开启）：
              开启后方块 J 不再是 0 分而是 -10 分；它不算罚分牌，因此可在首墩打出；
              即使触发了「全收」特例，方块 J 的 -10 分也照样计入。
              每局结束后各家的 penalty point 会逐局累计：「查看 → 计分版」按局列出本局分与
              该局结束时的累计得分，方便看谁从何时开始领先或落后。
              「查看 → 计牌器」按花色列出每张牌是否已出、还剩几张，
              可按视角排除某家手牌（默认本方南家，即可见对手手中还剩哪些牌）。
              整场：开始前先选「终局线」（默认 100，可选 150 或自定义，下限 50，不封顶）。
              每局结束时，若任一家的累计 penalty point 达到终局线，整场结束，
              累计最低者获胜（并列则同为赢家）。页面载入时不自动开局。
              支持撤销：点牌桌下方的「撤销」可回到上一次你出牌之前；
              传牌也可撤销：传牌后（收牌确认中）或开始出牌后，撤销可回到传牌阶段重新选牌。
              加快进度：当所有分牌（红心、黑桃 Q，开启 Jack of Diamonds 时含方块 J）都已打出后，
              牌桌下方会出现「结束此局」按钮，可提前结束本局（剩余牌全是 0 分，得分不变）。
            </div>
          </div>
          <div className="rules-dialog__item">
            <div className="rules-dialog__name">暂未实现</div>
            <div className="rules-dialog__text">
              AI 策略目前很朴素：传牌优先传走黑桃 Q 与红心 / 高点数牌，
              出牌只出点数最小的合法牌，尚未按局面做更细的取舍。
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
