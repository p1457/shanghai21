import { useEffect, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { PlayerRef } from '../../game/index.ts';
import { PlayerDot, TopBar } from '../components/common.tsx';
import * as data from '../data.ts';
import type { PlayerProfile } from '../data.ts';

function OrderRow({
  profile,
  index,
  count,
  color,
  onMove,
}: {
  profile: PlayerProfile;
  index: number;
  count: number;
  color: string;
  onMove: (from: number, to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: profile.id,
    attributes: { roleDescription: 'flyttbar spelare' },
  });
  return (
    <li
      ref={setNodeRef}
      className={`order-row ${isDragging ? 'dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition, borderLeftColor: color }}
      data-testid={`order-${profile.name}`}
    >
      <span className="order-no num">{index + 1}</span>
      <PlayerDot color={color} />
      <span className="order-name">{profile.name}</span>
      <button
        type="button"
        className="icon-btn"
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
        aria-label={`Flytta upp ${profile.name}`}
      >
        ▲
      </button>
      <button
        type="button"
        className="icon-btn"
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
        aria-label={`Flytta ned ${profile.name}`}
      >
        ▼
      </button>
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="drag-handle"
        aria-label={`Dra för att flytta ${profile.name}`}
        {...attributes}
        {...listeners}
      >
        ≡
      </button>
    </li>
  );
}

export function MatchSetupScreen({
  profiles,
  colors,
  onBack,
  onStart,
}: {
  profiles: PlayerProfile[];
  colors: Record<string, string>;
  onBack: () => void;
  onStart: (players: PlayerRef[]) => void;
}) {
  const [order, setOrder] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Förval: deltagarna i förra matchen, i samma ordning.
  useEffect(() => {
    let cancelled = false;
    data
      .listMatches()
      .then((ms) => {
        if (cancelled) return;
        const last = [...ms].sort((a, b) => (b.finishedAt ?? b.startedAt) - (a.finishedAt ?? a.startedAt))[0];
        const ids = new Set(profiles.map((p) => p.id));
        setOrder(last ? last.setup.players.map((p) => p.id).filter((id) => ids.has(id)) : []);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byId = new Map(profiles.map((p) => [p.id, p]));
  const ordered = order.map((id) => byId.get(id)).filter((p): p is PlayerProfile => !!p);
  const nameOf = (id: string | number) => byId.get(String(id))?.name ?? 'Spelaren';
  const posOf = (id: string | number) => order.indexOf(String(id)) + 1;
  const toggle = (id: string) => setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const move = (from: number, to: number) => setOrder((o) => arrayMove(o, from, to));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    setOrder((o) => arrayMove(o, o.indexOf(String(e.active.id)), o.indexOf(String(e.over!.id))));
  };
  const shuffle = () =>
    setOrder((o) => {
      const a = [...o];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a;
    });

  return (
    <main className="screen">
      <TopBar title="Ny match" onBack={onBack} />
      <div className="screen-body">
        <h2 className="section-title">Välj deltagare (tryck)</h2>
        <div className="chips">
          {profiles.map((p) => {
            const on = order.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`chip-btn ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => toggle(p.id)}
              >
                <PlayerDot color={colors[p.id] ?? 'var(--pc-1)'} />
                {on ? '✓ ' : ''}
                {p.name}
              </button>
            );
          })}
        </div>
        {loaded && ordered.length > 0 && (
          <>
            <h2 className="section-title">Startordning (dra i ≡ eller använd ▲▼)</h2>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={onDragEnd}
              accessibility={{
                screenReaderInstructions: {
                  draggable:
                    'Tryck mellanslag eller Enter för att lyfta spelaren. Flytta med piltangenterna, släpp med mellanslag eller Enter och avbryt med Escape.',
                },
                announcements: {
                  onDragStart: ({ active }) => `${nameOf(active.id)} är lyft, plats ${posOf(active.id)} av ${ordered.length}.`,
                  onDragOver: ({ active, over }) =>
                    over ? `${nameOf(active.id)} flyttas till plats ${posOf(over.id)} av ${ordered.length}.` : `${nameOf(active.id)} är utanför listan.`,
                  onDragEnd: ({ active, over }) =>
                    over ? `${nameOf(active.id)} släpptes på plats ${posOf(over.id)}.` : `${nameOf(active.id)} släpptes.`,
                  onDragCancel: ({ active }) => `Flytten avbröts. ${nameOf(active.id)} ligger kvar.`,
                },
              }}
            >
              <SortableContext items={ordered.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                <ol className="order-list">
                  {ordered.map((p, i) => (
                    <OrderRow
                      key={p.id}
                      profile={p}
                      index={i}
                      count={ordered.length}
                      color={colors[p.id] ?? 'var(--pc-1)'}
                      onMove={move}
                    />
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
            <button type="button" className="big-btn short" onClick={shuffle} disabled={ordered.length < 2}>
              Slumpa ordning
            </button>
          </>
        )}
      </div>
      <footer className="screen-foot">
        <button
          type="button"
          className="big-btn primary"
          disabled={ordered.length === 0}
          onClick={() => onStart(ordered.map((p) => ({ id: p.id, name: p.name })))}
          data-testid="start-match"
        >
          Starta match ({ordered.length} spelare)
        </button>
      </footer>
    </main>
  );
}
