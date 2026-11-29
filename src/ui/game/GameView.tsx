import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  currentFreeFields,
  numberFieldScore,
  stegePoints,
  stegeDartPoints,
  validateStege,
  isSectionDart,
  ROUNDS_PER_PLAYER,
  type Dart,
  type Field,
  type MatchEvent,
  type MatchState,
  type Mult,
  type RoundResult,
  type Section,
} from '../../game/index.ts';
import { Sheet, Toast } from '../components/common.tsx';
import { keepScreenAwake, motionEnabled, playEffect } from '../effects.ts';
import {
  fieldLabel,
  gameReducer,
  genitive,
  leaderIds,
  outcomeOf,
  undoLabel,
  visibleDarts,
  type Outcome,
  type UiAction,
} from '../gameActions.ts';
import { useSettings } from '../settings.tsx';
import { BottomBar, type StegeButtonState } from './BottomBar.tsx';
import { LadderBoard, ladderCandidates } from './LadderBoard.tsx';
import { NumberGrid } from './NumberGrid.tsx';
import { EditRoundSheet, ProtocolSheet } from './Protocol.tsx';
import { DartSlots, RoundInfo, type FieldStatus } from './RoundInfo.tsx';
import { ScoreBoard } from './ScoreBoard.tsx';
import { BullSheet, FieldChoiceSheet, SdtSheet, StayContinueSheet, StrikeSheet, fieldOptions } from './Sheets.tsx';

export interface GameViewProps {
  initial: MatchState;
  colors: Record<string, string>;
  /** Anropas när händelseloggen ändrats (för att spara). */
  onChange?: (s: MatchState) => void;
  onFinished?: (s: MatchState) => void;
  /** Pausa: matchen är sparad, gå till start. */
  onExit?: () => void;
  /** Avsluta matchen utan att spara den i statistiken. */
  onAbort?: () => void;
  /** Bakåtgest: returnerar true om spelvyn hanterade den. */
  backRef?: MutableRefObject<(() => boolean) | null>;
}

type SdtTarget = { kind: 'number'; n: Section } | { kind: 'bull' } | null;
type ToastState = { id: number; text: string; undo: boolean } | null;

const INVALID_STEGE = 'Ingen giltig stege – pilarna är inte tre grannar på tavlan.';

function roundToast(name: string, r: RoundResult, invalidStege: boolean): string {
  const prefix = invalidStege ? 'Ingen stege. ' : '';
  if (r.input.kind === 'stege') {
    if (r.score === 0) return 'Stegen bröts – 0 p';
    if (r.input.omgangar.length === 7) return `Klart! ${r.score} p`;
    return `${name}: Stege → ${r.score} p`;
  }
  if (r.struck) return `${prefix}${name} strök ${fieldLabel(r.field)} (0 p)`;
  return `${prefix}${name}: ${fieldLabel(r.field)} → ${r.score} p${r.shanghai ? ' (Shanghai!)' : ''}`;
}

export function GameView({ initial, colors, onChange, onFinished, onExit, onAbort, backRef }: GameViewProps) {
  const settings = useSettings();
  const [state, setState] = useState(initial);
  const stateRef = useRef(initial);
  const [sdt, setSdt] = useState<SdtTarget>(null);
  const [editing, setEditing] = useState<number | null>(null);
  /** Förvald siffra i vanlig inmatning. Ligger kvar tills rundan eller spelaren byts. */
  const [selection, setSelection] = useState<{ key: string; n: Section } | null>(null);
  /** Senaste "Nästa": händelseintervallet, så att Ångra kan ta bort det i ett steg. */
  const nextBatch = useRef<{ from: number; to: number } | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [announce, setAnnounce] = useState('');
  const [banner, setBanner] = useState<string | null>(null);
  const [ladderHelp, setLadderHelp] = useState<string | null>(null);
  const [fx, setFx] = useState<{ kind: 'shanghai' | 'stegeFail' | 'stegeOk'; id: number } | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [newLeaderId, setNewLeaderId] = useState<string | null>(null);
  const [menu, setMenu] = useState<'none' | 'menu' | 'confirmAbort'>('none');
  const [protocol, setProtocol] = useState(false);
  const [editRound, setEditRound] = useState<{ p: number; r: number; error: string | null } | null>(null);
  const timers = useRef<number[]>([]);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Håll skärmen tänd under match.
  useEffect(() => {
    if (!settings.keepAwake) return;
    return keepScreenAwake();
  }, [settings.keepAwake]);

  const handleOutcome = useCallback(
    (o: Outcome, next: MatchState) => {
      const id = Date.now();
      if (o.finished) {
        const { playerName, result, invalidStegeStart } = o.finished;
        const text = roundToast(playerName, result, invalidStegeStart);
        setToast({ id, text, undo: true });
        later(2500, () => setToast((t) => (t?.id === id ? null : t)));
        if (result.input.kind === 'stege') {
          if (result.score === 0) {
            playEffect('stegeFail');
            setFx({ kind: 'stegeFail', id });
          } else playEffect('stegeStop');
        }
        if (o.shanghai) {
          playEffect('shanghai');
          setFx({ kind: 'shanghai', id });
          setFlashId(next.players[o.finished.playerIndex]!.id);
          later(1500, () => setFlashId(null));
        }
        const np = next.currentPlayerIndex;
        if (np !== null && next.players.length > 1) {
          const name = next.players[np]!.name;
          setBanner(`Tur: ${name}`);
          later(1800, () => setBanner(null));
        }
        setAnnounce(
          `${text}${o.shanghai ? '. Shanghai! 50 bonuspoäng' : ''}${
            np !== null && next.players.length > 1 ? `. Tur: ${next.players[np]!.name}` : ''
          }`,
        );
      }
      if (o.stegeOmgang) {
        playEffect('stegeOk', o.stegeOmgang);
        setFx({ kind: 'stegeOk', id });
        setAnnounce(`Stegen håller! ${o.stegeOmgang * 3} pilar`);
      }
      if (o.newLeader) {
        playEffect('newLeader');
        setNewLeaderId(o.newLeader);
        later(700, () => setNewLeaderId(null));
      }
      later(1500, () => setFx((f) => (f?.id === id ? null : f)));
    },
    [later],
  );

  const act = useCallback(
    (a: UiAction, forward = true) => {
      const prev = stateRef.current;
      const next = gameReducer(prev, a);
      nextBatch.current =
        a.type === 'fillMiss' && !next.error ? { from: prev.events.length, to: next.events.length } : null;
      stateRef.current = next;
      setState(next);
      setLadderHelp(null);
      if (next.error) {
        const id = Date.now();
        setToast({ id, text: `! ${next.error}`, undo: false });
        later(2500, () => setToast((t) => (t?.id === id ? null : t)));
        return;
      }
      if (next.events !== prev.events) onChange?.(next);
      if (forward) handleOutcome(outcomeOf(prev, next), next);
      else setToast(null);
      if (next.finished && !prev.finished) onFinished?.(next);
    },
    [handleOutcome, later, onChange, onFinished],
  );

  const ev = (event: MatchEvent) => act({ type: 'event', event });

  // ---------- Härledning ----------
  const turn = state.turn;
  const pIdx = state.currentPlayerIndex;
  const player = pIdx === null ? null : state.players[pIdx]!;
  const status: FieldStatus = useMemo(() => new Map(player?.rounds.map((r) => [r.field, r]) ?? []), [player]);
  const free = useMemo(() => currentFreeFields(state), [state]);
  const darts = visibleDarts(state);
  const leaders = useMemo(() => leaderIds(state), [state]);
  const uLabelBase = useMemo(() => undoLabel(state), [state]);
  const batchActive = nextBatch.current !== null && nextBatch.current.to === state.events.length;
  const uLabel = batchActive ? 'Ångra Nästa' : uLabelBase;

  // Ny runda eller ny spelare: ingen siffra förvald. Valet hör till turen, så det
  // försvinner direkt i samma rendering när turen byts.
  const turnKey = `${state.currentPlayerIndex ?? '-'}:${state.roundNumber ?? '-'}`;
  const selected = selection && selection.key === turnKey ? selection.n : null;
  const setSelected = (n: Section | null) => setSelection(n === null ? null : { key: turnKey, n });

  const mode =
    !turn
      ? 'done'
      : turn.phase === 'throwing'
        ? state.inputMode === 'stege'
          ? 'throwLadder'
          : 'throwNormal'
        : turn.phase === 'choosing'
          ? 'choosing'
          : turn.awaitingDecision
            ? 'stegeAwait'
            : 'stegeThrow';

  const ladderInfo = useMemo(() => {
    if (!turn) return null;
    if (turn.phase === 'throwing' && state.inputMode === 'stege') {
      return { prev: [] as Section[], k: 1, cur: turn.darts, all: turn.darts, completed: 0, points: 0 };
    }
    if (turn.phase === 'stege') {
      const v = validateStege(turn.omgangar);
      const k = turn.awaitingDecision ? turn.omgangar.length : turn.omgangar.length + 1;
      return {
        prev: v.sections,
        k,
        cur: turn.awaitingDecision ? [] : turn.current,
        all: [...turn.omgangar.flat(), ...turn.current],
        completed: v.completed,
        points: stegePoints(turn.omgangar),
      };
    }
    return null;
  }, [turn, state.inputMode]);

  const ladderMode = mode === 'throwLadder' || mode === 'stegeThrow' || mode === 'stegeAwait';
  // Vid rättning av en pil i stegeläget räknas kandidaterna utan den pilen.
  const ladderCur = ladderInfo
    ? editing !== null && mode !== 'stegeAwait'
      ? ladderInfo.cur.slice(0, editing)
      : ladderInfo.cur
    : [];
  const candidates = useMemo(
    () =>
      ladderInfo
        ? ladderCandidates(ladderInfo.prev, ladderCur, mode === 'stegeAwait' ? Math.min(7, ladderInfo.k + 1) : ladderInfo.k)
        : { sections: new Set<Section>(), bull: false, possible: true },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ladderInfo, ladderCur.length, mode],
  );

  const roundPoints = useMemo(() => {
    if (!turn) return 0;
    if (turn.phase === 'stege') return stegePoints(turn.omgangar);
    const ds = turn.darts;
    let best = 0;
    for (const d of ds) {
      if (isSectionDart(d) && free.includes(d.section)) best = Math.max(best, numberFieldScore(ds, d.section));
    }
    return best;
  }, [turn, free]);

  // ---------- Bakåtgest ----------
  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => {
      if (sdt) setSdt(null);
      else if (editRound) setEditRound(null);
      else if (protocol) setProtocol(false);
      else if (editing !== null) setEditing(null);
      else setMenu((m) => (m === 'none' ? 'menu' : 'none'));
      return true;
    };
    return () => {
      backRef.current = null;
    };
  }, [backRef, sdt, protocol, editing, editRound]);

  // ---------- Handlers ----------
  const inputDart = (dart: Dart) => {
    setSdt(null);
    if (editing !== null) {
      const i = editing;
      setEditing(null);
      act({ type: 'replaceDart', index: i, dart });
    } else {
      act({ type: 'dart', dart });
    }
    playEffect('dart');
  };

  const onPickMult = (m: Mult) => {
    if (sdt?.kind === 'number') inputDart({ section: sdt.n, mult: m });
  };

  const onBull = () => {
    if (ladderInfo && (mode === 'stegeAwait' ? false : ladderInfo.k === 7)) setSdt({ kind: 'bull' });
    else setLadderHelp('Bull räknas bara i 7:e omgången. Tryck MISS om pilen hamnade där.');
  };

  const onUndo = () => {
    setSdt(null);
    setEditing(null);
    const b = nextBatch.current;
    if (b && b.to === stateRef.current.events.length) act({ type: 'truncate', length: b.from }, false);
    else act({ type: 'undo' }, false);
  };

  const onNext = () => {
    setSdt(null);
    setEditing(null);
    act({ type: 'fillMiss' });
  };

  const onPickBar = (m: Mult) => {
    if (selected !== null) inputDart({ section: selected, mult: m });
  };

  const onEditDarts = () => {
    setEditing(null);
    act({ type: 'removeLastDart' }, false);
  };

  const onSlot = (i: number) => {
    setSdt(null);
    setEditing((e) => (e === i ? null : i));
  };

  // Stege-knappen
  let stegeBtn: StegeButtonState;
  const stegeRound = status.get('stege');
  if (stegeRound) {
    stegeBtn = stegeRound.struck || stegeRound.score === 0 ? { kind: 'struck' } : { kind: 'used', score: stegeRound.score };
  } else if (mode === 'throwLadder') {
    stegeBtn = { kind: 'cancel', enabled: true, label: '✕ AVBRYT' };
  } else if (mode === 'stegeThrow') {
    const thrown = turn?.phase === 'stege' && turn.current.length > 0;
    stegeBtn = { kind: 'cancel', enabled: !thrown, label: thrown ? 'Avbryt (kastat)' : '✕ AVBRYT' };
  } else if (mode === 'stegeAwait') {
    stegeBtn = { kind: 'locked' };
  } else {
    stegeBtn = { kind: 'free', enabled: mode === 'throwNormal' && free.includes('stege') };
  }
  const onStegeBtn = () => {
    setSdt(null);
    setEditing(null);
    if (mode === 'throwNormal') ev({ type: 'enterStegeMode' });
    else if (mode === 'throwLadder') ev({ type: 'exitStegeMode' });
    else if (mode === 'stegeThrow') act({ type: 'undo' }, false);
  };

  const inputActive = editing !== null || mode === 'throwNormal' || mode === 'throwLadder' || mode === 'stegeThrow';
  const showGrid = !ladderMode && inputActive && mode !== 'done';
  const isTakenNumber = (n: Section) => status.has(n);
  const dartNo = (editing ?? darts.length) + 1;

  // ---------- Ark för fältval ----------
  let choiceSheet = null;
  if (mode === 'choosing' && editing === null && turn?.phase === 'choosing') {
    const notice = state.inputMode === 'stege' ? INVALID_STEGE : null;
    if (turn.mustStrike) {
      const suggested = free.filter((f) => f !== 'stege')[0] ?? null;
      choiceSheet = (
        <StrikeSheet
          darts={turn.darts}
          free={free}
          suggested={suggested}
          notice={notice}
          onStrike={(f: Field) => ev({ type: 'strike', field: f })}
          onEditDarts={onEditDarts}
        />
      );
    } else {
      choiceSheet = (
        <FieldChoiceSheet
          darts={turn.darts}
          options={fieldOptions(turn.darts, turn.legal)}
          notice={notice}
          onChoose={(f) => ev({ type: 'chooseField', field: f })}
          onEditDarts={onEditDarts}
        />
      );
    }
  }

  const compactBoard = ladderMode;

  const roundNo = state.roundNumber;

  return (
    <div className={`game ${ladderMode ? 'ladder-mode' : ''}`} data-testid="game">
      <header className="game-top">
        <button type="button" className="icon-btn" aria-label="Meny" onClick={() => setMenu('menu')}>
          ☰
        </button>
        <div className="game-title" data-testid="round-title">
          {roundNo === null ? 'Matchen är slut' : `Runda ${roundNo} / ${ROUNDS_PER_PLAYER}`}
        </div>
        <button type="button" className="text-btn small" onClick={() => setProtocol(true)}>
          Protokoll
        </button>
      </header>

      <ScoreBoard
        state={state}
        colors={colors}
        leaders={leaders}
        preliminary={roundPoints}
        compact={compactBoard}
        onOpen={() => setProtocol(true)}
        flashId={flashId}
        newLeaderId={newLeaderId}
      />

      {fx?.kind === 'shanghai' && (
        <div className={`fx-shanghai ${motionEnabled(settings) ? 'animate' : ''}`} aria-hidden="true">
          SHANGHAI +50
        </div>
      )}
      {fx?.kind === 'stegeFail' && (
        <div className={`fx-fail ${motionEnabled(settings) ? 'animate' : ''}`} aria-hidden="true">
          ✗ Stegen bröts – 0 p
        </div>
      )}

      <div className="game-input">
        {ladderMode && ladderInfo ? (
          <div className="ladder-area">
            <div className="ladder-head">
              <div>
                STEGE · omgång {ladderInfo.k} · {ladderInfo.prev.length} pilar i stegen
              </div>
              <div className="muted">
                Stegen nu {ladderInfo.points} p
                {mode !== 'stegeAwait' && (
                  <> · denna omgång +{ladderCur.reduce((n, d) => n + stegeDartPoints(d), 0)} p (räknas om den lyckas)</>
                )}
              </div>
            </div>
            <DartSlots
              darts={mode === 'stegeAwait' ? darts : ladderInfo.cur}
              editingIndex={editing}
              onSlot={onSlot}
              ladder
              label="Stegpil"
            />
            <div className={`ladder-wrap ${fx?.kind === 'stegeOk' && motionEnabled(settings) ? 'ok-anim' : ''}`}>
              <LadderBoard
                ladder={ladderInfo.prev}
                roundDarts={ladderCur}
                allDarts={ladderInfo.all}
                candidates={candidates}
                omgang={mode === 'stegeAwait' ? ladderInfo.k + 1 : ladderInfo.k}
                failed={false}
                onSector={(s) => {
                  if (mode === 'stegeAwait' && editing === null) return;
                  setLadderHelp(null);
                  setSdt({ kind: 'number', n: s });
                }}
                onBull={onBull}
              />
            </div>
            <p className={`live-status ${candidates.possible ? '' : 'bad'}`} role="status" data-testid="ladder-status">
              {ladderHelp ??
                (mode === 'stegeAwait'
                  ? ''
                  : candidates.possible
                    ? 'Möjlig: ja ✓'
                    : ladderInfo.k === 1
                      ? '✗ Möjlig: nej – ingen stege, rundan räknas som vanlig'
                      : '✗ Möjlig: nej – stegen bryts')}
            </p>
          </div>
        ) : (
          mode !== 'done' && (
            <RoundInfo
              target={state.suggestedTarget}
              roundPoints={roundPoints}
              darts={darts}
              editingIndex={editing}
              onSlot={onSlot}
              status={status}
              banner={banner}
            />
          )
        )}

        {showGrid && (
          <NumberGrid
            status={status}
            target={state.suggestedTarget}
            selected={selected}
            onNumber={(n) => {
              setSdt(null);
              setSelected(n);
            }}
          />
        )}
        {showGrid && selected !== null && sdt === null && (
          // S/D/T-kortet ligger kvar med den valda siffran tills rundans tre pilar är inmatade.
          <SdtSheet
            number={selected}
            dartNo={dartNo}
            isTaken={isTakenNumber(selected)}
            ladder={false}
            editing={editing !== null}
            onPick={onPickBar}
            onClose={() => setSelected(null)}
          />
        )}

        {choiceSheet}
        {mode === 'stegeAwait' && editing === null && ladderInfo && (
          <StayContinueSheet
            completed={ladderInfo.completed}
            points={ladderInfo.points}
            onStay={() => ev({ type: 'stegeStop' })}
            onContinue={() => ev({ type: 'stegeContinue' })}
            onEditDarts={onEditDarts}
          />
        )}

        {sdt?.kind === 'number' && (
          <SdtSheet
            number={sdt.n}
            dartNo={dartNo}
            isTaken={isTakenNumber(sdt.n)}
            ladder={ladderMode}
            onPick={onPickMult}
            onClose={() => setSdt(null)}
          />
        )}
        {sdt?.kind === 'bull' && (
          <BullSheet
            dartNo={dartNo}
            onPick={(m) => inputDart({ section: 'bull', mult: m })}
            onClose={() => setSdt(null)}
          />
        )}

        {toast && !protocol && !editRound && menu === 'none' && (
          <Toast
            text={toast.text}
            onUndo={toast.undo ? onUndo : undefined}
          />
        )}
      </div>

      <BottomBar
        missEnabled={inputActive && mode !== 'done'}
        onMiss={() => inputDart({ section: 'miss' })}
        stege={stegeBtn}
        onStege={onStegeBtn}
        undoLabel={uLabel}
        onUndo={onUndo}
        undoLeft={settings.undoLeft}
        nextEnabled={mode === 'throwNormal' && editing === null}
        onNext={onNext}
      />

      <div className="sr-only" aria-live="polite">
        {announce}
      </div>

      {protocol && !editRound && (
        <ProtocolSheet
          state={state}
          colors={colors}
          onClose={() => setProtocol(false)}
          onEdit={(p, r) => setEditRound({ p, r, error: null })}
        />
      )}
      {editRound && (
        <EditRoundSheet
          state={state}
          playerIndex={editRound.p}
          roundIndex={editRound.r}
          error={editRound.error}
          onClose={() => setEditRound(null)}
          onSave={(ds, field) => {
            const p = state.players[editRound.p]!;
            const next = gameReducer(stateRef.current, {
              type: 'event',
              event: { type: 'editRound', playerId: p.id, roundIndex: editRound.r, input: { kind: 'normal', darts: ds, field } },
            });
            if (next.error) {
              setEditRound({ ...editRound, error: next.error });
              return;
            }
            stateRef.current = next;
            setState(next);
            onChange?.(next);
            setEditRound(null);
            setToast({ id: Date.now(), text: `${genitive(p.name)} runda rättad`, undo: true });
          }}
        />
      )}

      {menu === 'menu' && (
        <Sheet title="Meny" onClose={() => setMenu('none')}>
          <div className="menu-list">
            <button type="button" className="big-btn primary" onClick={() => setMenu('none')}>
              Fortsätt spela
            </button>
            <button type="button" className="big-btn" onClick={() => onExit?.()}>
              Pausa – till start
            </button>
            <p className="muted sheet-help">Matchen sparas och kan fortsättas från startsidan.</p>
            <button type="button" className="big-btn danger" onClick={() => setMenu('confirmAbort')}>
              Avsluta match
            </button>
          </div>
        </Sheet>
      )}
      {menu === 'confirmAbort' && (
        <Sheet title="Avsluta matchen?" onClose={() => setMenu('none')}>
          <p>Matchen tas bort och räknas inte i statistiken.</p>
          <div className="btn-row">
            <button type="button" className="big-btn" onClick={() => setMenu('none')}>
              Avbryt
            </button>
            <button type="button" className="big-btn danger" onClick={() => onAbort?.()}>
              Avsluta match
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
