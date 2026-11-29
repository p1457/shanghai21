import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createMatch, replay, type MatchState, type PlayerRef } from '../game/index.ts';
import { colorHex } from './colors.ts';
import * as data from './data.ts';
import type { PlayerProfile, SavedMatch } from './data.ts';
import { installAudioUnlock, setEffectSettings } from './effects.ts';
import { GameView } from './game/GameView.tsx';
import { MatchEndScreen } from './screens/MatchEndScreen.tsx';
import { MatchSetupScreen } from './screens/MatchSetupScreen.tsx';
import { PlayersScreen } from './screens/PlayersScreen.tsx';
import { SettingsScreen } from './screens/SettingsScreen.tsx';
import { StartScreen } from './screens/StartScreen.tsx';
import { StatsScreen } from './screens/StatsScreen.tsx';
import { SettingsContext, UI_DEFAULT_SETTINGS, applyDocumentSettings, type UiSettings } from './settings.tsx';

export type Route = 'start' | 'spelare' | 'ny' | 'spel' | 'slut' | 'statistik' | 'installningar';
const ROUTES: Route[] = ['start', 'spelare', 'ny', 'spel', 'slut', 'statistik', 'installningar'];

function routeFromHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES as string[]).includes(h) ? (h as Route) : 'start';
}

function hashOf(r: Route): string {
  return r === 'start' ? '#/' : `#/${r}`;
}

function historyIdx(): number {
  return (window.history.state as { idx?: number } | null)?.idx ?? 0;
}

interface Active {
  saved: SavedMatch;
  state: MatchState;
}

function resumable(act: SavedMatch | null): Active | null {
  if (!act) return null;
  try {
    const st = replay(act.setup, act.events);
    return st.finished ? null : { saved: act, state: st };
  } catch (e) {
    console.error('Den sparade matchen kunde inte läsas', e);
    return null;
  }
}

export function App() {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<UiSettings>(UI_DEFAULT_SETTINGS);
  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [active, setActive] = useState<Active | null>(null);
  const [ended, setEnded] = useState<Active | null>(null);
  const [route, setRoute] = useState<Route>('start');
  const [gameKey, setGameKey] = useState(0);
  const [playersNotice, setPlayersNotice] = useState<string | null>(null);
  const routeRef = useRef<Route>('start');
  const activeRef = useRef<Active | null>(null);
  const backRef = useRef<(() => boolean) | null>(null);
  activeRef.current = active;
  routeRef.current = route;

  const navigate = useCallback((r: Route, replace = false) => {
    const idx = historyIdx();
    if (replace) window.history.replaceState({ idx }, '', hashOf(r));
    else window.history.pushState({ idx: idx + 1 }, '', hashOf(r));
    routeRef.current = r;
    setRoute(r);
  }, []);

  const goBack = useCallback(() => {
    if (historyIdx() > 0) window.history.back();
    else navigate('start', true);
  }, [navigate]);

  const reloadProfiles = useCallback(async () => {
    setProfiles(await data.listPlayers(true));
  }, []);

  // ---------- Start ----------
  useEffect(() => {
    installAudioUnlock();
    void data.requestPersistence();
    let cancelled = false;
    (async () => {
      try {
        const [s, ps, act] = await Promise.all([data.getSettings(), data.listPlayers(true), data.getActiveMatch()]);
        if (cancelled) return;
        setSettings(s);
        setProfiles(ps);
        // En färdigspelad match som inte hann sparas i historiken sparas nu.
        if (act) {
          try {
            if (replay(act.setup, act.events).finished) await data.finishMatch(act).catch(() => undefined);
          } catch {
            /* hanteras av resumable */
          }
        }
        const a = resumable(act);
        setActive(a);
        activeRef.current = a;
        let r = routeFromHash();
        if (r === 'spel' && !a) r = 'start';
        if (r === 'slut') r = 'start';
        if (r === 'spel') {
          // Lägg start under spelvyn så att bakåtknappen inte stänger appen mitt i en match.
          window.history.replaceState({ idx: 0 }, '', hashOf('start'));
          window.history.pushState({ idx: 1 }, '', hashOf('spel'));
        } else {
          window.history.replaceState({ idx: 0 }, '', hashOf(r));
        }
        routeRef.current = r;
        setRoute(r);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applyDocumentSettings(settings);
    setEffectSettings(settings);
  }, [settings]);

  // ---------- Bakåtknappen (Android) ----------
  useEffect(() => {
    const onPop = () => {
      const a = activeRef.current;
      if (routeRef.current === 'spel' && a && !a.state.finished) {
        // Lämna inte matchen: stäng ark eller visa menyn, och stanna kvar.
        backRef.current?.();
        window.history.pushState({ idx: historyIdx() + 1 }, '', hashOf('spel'));
        return;
      }
      if (routeRef.current === 'slut') {
        window.history.replaceState(window.history.state, '', hashOf('start'));
        routeRef.current = 'start';
        setRoute('start');
        return;
      }
      let r = routeFromHash();
      if ((r === 'spel' && !a) || r === 'slut') r = 'start';
      routeRef.current = r;
      setRoute(r);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const colors = useMemo(() => {
    const map: Record<string, string> = {};
    profiles.forEach((p, i) => (map[p.id] = colorHex(p.color, i)));
    const setupPlayers = (active ?? ended)?.saved.setup.players ?? [];
    setupPlayers.forEach((p, i) => (map[p.id] ??= colorHex(undefined, i)));
    return map;
  }, [profiles, active, ended]);

  // ---------- Match ----------
  const startMatch = useCallback(
    (players: PlayerRef[]) => {
      const setup = { players };
      const state = createMatch(setup);
      const now = Date.now();
      const saved: SavedMatch = { id: data.newId(), setup, events: [], startedAt: now, updatedAt: now, finishedAt: null };
      const a = { saved, state };
      activeRef.current = a;
      setActive(a);
      setEnded(null);
      setGameKey((k) => k + 1);
      void data.saveActiveMatch(saved);
      navigate('spel', routeRef.current === 'slut' || routeRef.current === 'ny');
    },
    [navigate],
  );

  const onGameChange = useCallback((state: MatchState) => {
    const a = activeRef.current;
    if (!a) return;
    const saved = data.toSaved(a.saved, state);
    const next = { saved, state };
    activeRef.current = next;
    setActive(next);
    void data.saveActiveMatch(saved);
  }, []);

  const onFinished = useCallback(
    (state: MatchState) => {
      const a = activeRef.current;
      if (!a) return;
      const saved = { ...data.toSaved(a.saved, state), finishedAt: Date.now() };
      setEnded({ saved, state });
      navigate('slut', true);
    },
    [navigate],
  );

  const finalizeEnded = useCallback(async (e: Active) => {
    await data.finishMatch(e.saved).catch((err) => console.error(err));
    setActive((a) => (a?.saved.id === e.saved.id ? null : a));
    if (activeRef.current?.saved.id === e.saved.id) activeRef.current = null;
  }, []);

  const undoLastRound = useCallback(
    (e: Active, undone: MatchState) => {
      const saved = { ...data.toSaved(e.saved, undone), finishedAt: null };
      const a = { saved, state: undone };
      activeRef.current = a;
      setEnded(null);
      setActive(a);
      void data.saveActiveMatch(saved);
      setGameKey((k) => k + 1);
      navigate('spel', true);
    },
    [navigate],
  );

  const abortMatch = useCallback(async () => {
    await data.discardActiveMatch();
    activeRef.current = null;
    setActive(null);
    navigate('start', true);
  }, [navigate]);

  const updateSettings = useCallback((s: UiSettings) => {
    setSettings(s);
    void data.saveSettings(s);
  }, []);

  const reloadAll = useCallback(async () => {
    const [s, ps, act] = await Promise.all([data.getSettings(), data.listPlayers(true), data.getActiveMatch()]);
    setSettings(s);
    setProfiles(ps);
    const a = resumable(act);
    activeRef.current = a;
    setActive(a);
  }, []);

  if (!ready) {
    return (
      <main className="app loading">
        <p className="muted">Laddar …</p>
      </main>
    );
  }

  const activeProfiles = profiles.filter((p) => !p.archived);
  let screen = null;
  switch (route) {
    case 'spel':
      if (active) {
        screen = (
          <GameView
            key={gameKey}
            initial={active.state}
            colors={colors}
            onChange={onGameChange}
            onFinished={onFinished}
            onExit={() => navigate('start', true)}
            onAbort={() => void abortMatch()}
            backRef={backRef}
          />
        );
      }
      break;
    case 'slut':
      if (ended) {
        screen = (
          <MatchEndScreen
            key={ended.saved.id}
            state={ended.state}
            colors={colors}
            onFinalize={() => finalizeEnded(ended)}
            onUndo={(undone) => undoLastRound(ended, undone)}
            onHome={() => navigate('start', true)}
            onRematch={() => startMatch(ended.state.setup.players.map((p) => ({ id: p.id, name: p.name })))}
          />
        );
      }
      break;
    case 'spelare':
      screen = (
        <PlayersScreen
          profiles={activeProfiles}
          notice={playersNotice}
          onBack={() => {
            setPlayersNotice(null);
            goBack();
          }}
          onChanged={reloadProfiles}
        />
      );
      break;
    case 'ny':
      screen = (
        <MatchSetupScreen
          profiles={activeProfiles}
          colors={colors}
          onBack={goBack}
          onStart={startMatch}
        />
      );
      break;
    case 'statistik':
      screen = <StatsScreen colors={colors} onBack={goBack} />;
      break;
    case 'installningar':
      screen = <SettingsScreen settings={settings} onChange={updateSettings} onBack={goBack} onDataChanged={reloadAll} />;
      break;
    default:
      break;
  }

  if (!screen) {
    screen = (
      <StartScreen
        active={active?.state ?? null}
        onContinue={() => {
          setGameKey((k) => k + 1);
          navigate('spel');
        }}
        onNewMatch={async (discardFirst) => {
          if (discardFirst) {
            await data.discardActiveMatch();
            activeRef.current = null;
            setActive(null);
          }
          if (activeProfiles.length === 0) {
            setPlayersNotice('Lägg till minst en spelare');
            navigate('spelare');
          } else navigate('ny');
        }}
        onStats={() => navigate('statistik')}
        onPlayers={() => navigate('spelare')}
        onSettings={() => navigate('installningar')}
      />
    );
  }

  return <SettingsContext.Provider value={settings}>{screen}</SettingsContext.Provider>;
}
