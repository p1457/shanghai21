import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMatch, type MatchState } from '../../game/index.ts';
import { GameView } from './GameView.tsx';

const SETUP = {
  players: [
    { id: 'a', name: 'Anna' },
    { id: 'b', name: 'Bertil' },
  ],
};
const COLORS = { a: '#E0383E', b: '#2E9E4F' };

function setup(players = SETUP.players) {
  const user = userEvent.setup();
  const changes: MatchState[] = [];
  render(<GameView initial={createMatch({ players })} colors={COLORS} onChange={(s) => changes.push(s)} />);
  const last = () => changes[changes.length - 1]!;
  return { user, changes, last };
}

type U = ReturnType<typeof userEvent.setup>;

async function dart(user: U, n: number, m: 'S' | 'D' | 'T') {
  await user.click(screen.getByTestId(`num-${n}`));
  await user.click(screen.getByTestId(`sdt-${m}`));
}

async function sector(user: U, n: number, m: 'S' | 'D' | 'T' = 'S') {
  const board = screen.getByTestId('ladder-board');
  await user.click(within(board).getByRole('button', { name: new RegExp(`^${n}(,|$)`) }));
  await user.click(screen.getByTestId(`sdt-${m}`));
}

const activeRow = () => document.querySelector('tr[aria-current="true"]');

describe('GameView – inmatning', () => {
  it('siffra → S/D/T registrerar en pil, och siffran ligger kvar förvald', async () => {
    const { user, last } = setup();
    expect(screen.queryByTestId('sdt-S')).toBeNull();
    await user.click(screen.getByTestId('num-20'));
    expect(screen.getByRole('dialog', { name: 'Pil 1 av 3: 20' })).toBeInTheDocument();
    expect(screen.getByTestId('num-20')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('sdt-T')).toHaveAccessibleName('Trippel 20, 60 poäng');
    await user.click(screen.getByTestId('sdt-T'));
    expect(screen.getByTestId('slot-1')).toHaveTextContent('T20');
    // Kortet ligger kvar med samma siffra.
    expect(screen.getByRole('dialog', { name: 'Pil 2 av 3: 20' })).toBeInTheDocument();
    expect(last().events).toHaveLength(1);
  });

  it('ett tryck per pil när flera pilar går på samma siffra', async () => {
    const { user } = setup();
    await user.click(screen.getByTestId('num-20'));
    await user.click(screen.getByTestId('sdt-S'));
    await user.click(screen.getByTestId('sdt-T'));
    expect(screen.getByTestId('slot-2')).toHaveTextContent('T20');
    await user.click(screen.getByTestId('miss'));
    // S20 T20 M: bara 20 är möjligt -> automatiskt val och turbyte.
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('80');
    expect(activeRow()).toHaveTextContent('Bertil');
    // Ny spelare: ingen siffra förvald.
    expect(screen.getByTestId('num-20')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('sdt-S')).toBeNull();
  });

  it('byte av siffra mitt i rundan', async () => {
    const { user } = setup();
    await user.click(screen.getByTestId('num-20'));
    await user.click(screen.getByTestId('sdt-S'));
    // "Byt siffra" stänger kortet och visar rutnätet.
    await user.click(screen.getByTestId('byt-siffra'));
    expect(screen.queryByTestId('sdt-S')).toBeNull();
    expect(screen.getByTestId('num-20')).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByTestId('num-5'));
    expect(screen.getByRole('dialog', { name: 'Pil 2 av 3: 5' })).toBeInTheDocument();
    await user.click(screen.getByTestId('sdt-D'));
    expect(screen.getByTestId('slot-2')).toHaveTextContent('D5');
  });

  it('Miss registrerar med ett tryck och behåller den valda siffran', async () => {
    const { user } = setup();
    await user.click(screen.getByTestId('num-7'));
    await user.click(screen.getByTestId('miss'));
    expect(screen.getByTestId('slot-1')).toHaveTextContent('Miss');
    expect(screen.getByTestId('num-7')).toHaveAttribute('aria-pressed', 'true');
  });

  it('Ångra en pil nollställer inte den valda siffran', async () => {
    const { user } = setup();
    await dart(user, 20, 'S');
    await user.click(screen.getByTestId('sdt-S'));
    await user.click(screen.getByTestId('undo'));
    expect(screen.getByTestId('slot-2')).toHaveTextContent('·');
    expect(screen.getByTestId('num-20')).toHaveAttribute('aria-pressed', 'true');
  });

  it('ett tryck på en ifylld pilplats rättar den pilen', async () => {
    const { user } = setup();
    await dart(user, 1, 'S');
    await dart(user, 2, 'S');
    await user.click(screen.getByTestId('slot-1'));
    expect(screen.getByTestId('slot-1')).toHaveTextContent('Ändrar pil 1');
    await dart(user, 5, 'D');
    expect(screen.getByTestId('slot-1')).toHaveTextContent('D5');
    expect(screen.getByTestId('slot-2')).toHaveTextContent('S2');
  });
});

describe('GameView – Nästa', () => {
  it('Nästa efter 1 pil ger 2 missar och avslutar rundan', async () => {
    const { user, last } = setup();
    await dart(user, 3, 'T');
    await user.click(screen.getByTestId('next'));
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('9');
    expect(activeRow()).toHaveTextContent('Bertil');
    const r = last().players[0]!.rounds[0]!;
    expect(r.input).toMatchObject({ kind: 'normal', darts: [{ section: 3, mult: 'T' }, { section: 'miss' }, { section: 'miss' }] });
  });

  it('Nästa utan pilar ger 3 missar och strykning', async () => {
    const { user } = setup();
    await user.click(screen.getByTestId('next'));
    expect(screen.getByText('✗ Inget ledigt fält träffat')).toBeInTheDocument();
    expect(screen.getByTestId('next')).toBeDisabled();
  });

  it('Ångra efter Nästa tar tillbaka rundan i ett steg', async () => {
    const { user, last } = setup();
    await dart(user, 3, 'T');
    await user.click(screen.getByTestId('next'));
    expect(screen.getByTestId('undo')).toHaveAccessibleName('Ångra Nästa');
    await user.click(screen.getByTestId('undo'));
    expect(activeRow()).toHaveTextContent('Anna');
    expect(screen.getByTestId('slot-1')).toHaveTextContent('T3');
    expect(screen.getByTestId('slot-2')).toHaveTextContent('·');
    expect(last().events).toHaveLength(1);
  });

  it('Nästa är avstängd i stegeläget', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'STEGE' }));
    expect(screen.getByTestId('next')).toBeDisabled();
  });
});

describe('GameView – turbyte och ångra', () => {
  it('ett enda möjligt fält ger automatiskt turbyte med toast', async () => {
    const { user } = setup();
    expect(activeRow()).toHaveTextContent('Anna');
    await dart(user, 1, 'S');
    await user.click(screen.getByTestId('miss'));
    await user.click(screen.getByTestId('miss'));
    expect(screen.getByRole('status', { name: '' })).toBeDefined();
    expect(screen.getByText('Anna: 1 → 1 p')).toBeInTheDocument();
    expect(activeRow()).toHaveTextContent('Bertil');
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('1');
  });

  it('Ångra tar tillbaka senaste pilen, även över turbyte', async () => {
    const { user, last } = setup();
    await dart(user, 1, 'S');
    await user.click(screen.getByTestId('miss'));
    expect(screen.getByTestId('undo')).toHaveAccessibleName('Ångra Miss');
    await user.click(screen.getByTestId('miss'));
    expect(activeRow()).toHaveTextContent('Bertil');
    await user.click(screen.getByTestId('undo'));
    expect(activeRow()).toHaveTextContent('Anna');
    expect(screen.getByTestId('slot-2')).toHaveTextContent('Miss');
    expect(screen.getByTestId('slot-3')).toHaveTextContent('·');
    expect(last().events).toHaveLength(2);
  });

  it('Ångra i toasten gör samma sak', async () => {
    const { user } = setup();
    await dart(user, 1, 'S');
    await user.click(screen.getByTestId('miss'));
    await user.click(screen.getByTestId('miss'));
    await user.click(screen.getByRole('button', { name: '↶ Ångra' }));
    expect(activeRow()).toHaveTextContent('Anna');
  });

  it('Ångra är inaktiv på matchens första pil', () => {
    setup();
    expect(screen.getByTestId('undo')).toBeDisabled();
  });
});

describe('GameView – fältval och strykning', () => {
  it('flera möjliga fält visar fältval sorterat bäst först', async () => {
    const { user, last } = setup();
    await dart(user, 20, 'S');
    await dart(user, 20, 'T');
    await dart(user, 5, 'S');
    const options = screen.getAllByRole('button').filter((b) => b.dataset.testid?.startsWith('choose-'));
    expect(options.map((o) => o.dataset.testid)).toEqual(['choose-20', 'choose-5']);
    expect(options[0]).toHaveTextContent('80 p');
    await user.click(screen.getByTestId('choose-20'));
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('80');
    expect(activeRow()).toHaveTextContent('Bertil');
    expect(last().players[0]!.rounds[0]!.score).toBe(80);
  });

  it('Shanghai visas med guldbricka i fältvalet', async () => {
    const { user } = setup();
    await dart(user, 20, 'S');
    await dart(user, 20, 'D');
    await dart(user, 20, 'T');
    // Bara 20 är lagligt → automatiskt val med Shanghai-bonus
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('170');
  });

  it('Ändra pilar tar bort sista pilen och stänger fältvalet', async () => {
    const { user } = setup();
    await dart(user, 20, 'S');
    await dart(user, 5, 'S');
    await dart(user, 6, 'S');
    await user.click(screen.getByRole('button', { name: '‹ Ändra pilar' }));
    expect(screen.queryByText('Välj fält för rundan')).not.toBeInTheDocument();
    expect(screen.getByTestId('slot-3')).toHaveTextContent('·');
  });

  it('inga träffade lediga fält ger strykning med förslag', async () => {
    const { user } = setup();
    for (let i = 0; i < 3; i++) await user.click(screen.getByTestId('miss'));
    expect(screen.getByText('✗ Inget ledigt fält träffat')).toBeInTheDocument();
    expect(screen.getByTestId('strike-1')).toHaveAccessibleName('Stryk 1, förslag');
    await user.click(screen.getByTestId('strike-7'));
    expect(screen.getByText('Anna strök 7 (0 p)')).toBeInTheDocument();
    expect(activeRow()).toHaveTextContent('Bertil');
  });
});

describe('GameView – stegeläget', () => {
  it('Stege låser och visar tavlan; giltig start väljer Stege automatiskt', async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole('button', { name: 'STEGE' }));
    expect(screen.getByTestId('ladder-board')).toBeInTheDocument();
    expect(screen.queryByTestId('num-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('stege-avbryt')).toHaveTextContent('AVBRYT');
    await sector(user, 20, 'T');
    await sector(user, 1);
    await sector(user, 18, 'D');
    // Inget fältval: direkt Stanna/Fortsätt
    expect(screen.queryByText('Välj fält för rundan')).not.toBeInTheDocument();
    expect(screen.getByTestId('stege-stanna')).toHaveTextContent('STANNA (97 p)'); // T20 + S1 + D18
    expect(screen.getByTestId('stege-fortsatt')).toHaveTextContent('riskerar 97 p');
    expect(screen.getByRole('button', { name: /STEGE · LÅST/ })).toHaveAttribute('aria-pressed', 'true');
    expect(last().turn?.phase).toBe('stege');
  });

  it('Ångra från Stanna/Fortsätt ger tillbaka två stegpilar i stegeläget', async () => {
    const { user, last } = setup();
    await user.click(screen.getByRole('button', { name: 'STEGE' }));
    await sector(user, 20);
    await sector(user, 1);
    await sector(user, 18);
    await user.click(screen.getByTestId('undo'));
    expect(screen.queryByTestId('stege-stanna')).not.toBeInTheDocument();
    expect(screen.getByTestId('ladder-board')).toBeInTheDocument();
    expect(last().inputMode).toBe('stege');
    expect(last().turn).toEqual({ phase: 'throwing', darts: [{ section: 20, mult: 'S' }, { section: 1, mult: 'S' }] });
  });

  it('Fortsätt och Stanna ger summan av pilarna (62 p) och turen går vidare', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'STEGE' }));
    await sector(user, 20);
    await sector(user, 1);
    await sector(user, 18);
    await user.click(screen.getByTestId('stege-fortsatt'));
    expect(screen.getByText(/STEGE · omgång 2/)).toBeInTheDocument();
    await sector(user, 6);
    expect(screen.getByTestId('stege-avbryt')).toHaveTextContent('Avbryt (kastat)');
    await sector(user, 4);
    await sector(user, 13);
    await user.click(screen.getByTestId('stege-stanna'));
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('62');
    expect(activeRow()).toHaveTextContent('Bertil');
  });

  it('misslyckad förlängning ger 0 p', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'STEGE' }));
    await sector(user, 20);
    await sector(user, 1);
    await sector(user, 18);
    await user.click(screen.getByTestId('stege-fortsatt'));
    await sector(user, 4);
    await sector(user, 13);
    await user.click(screen.getByTestId('miss'));
    expect(screen.getAllByText(/Stegen bröts – 0 p/).length).toBeGreaterThan(0);
    expect(activeRow()).toHaveTextContent('Bertil');
  });

  it('ogiltig start visar meddelande och vanligt fältval', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'STEGE' }));
    await sector(user, 20);
    await sector(user, 1);
    expect(screen.getByTestId('ladder-status')).toHaveTextContent('Möjlig: ja');
    await sector(user, 4);
    expect(screen.getByText(/Ingen giltig stege/)).toBeInTheDocument();
    expect(screen.queryByTestId('choose-stege')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '‹ Ändra pilar' }));
    expect(screen.getByTestId('ladder-board')).toBeInTheDocument();
    // Avbryt tillbaka till vanlig inmatning; pilarna finns kvar
    await user.click(screen.getByTestId('stege-avbryt'));
    expect(screen.getByTestId('num-1')).toBeInTheDocument();
    expect(screen.getByTestId('slot-1')).toHaveTextContent('S20');
    expect(screen.getByTestId('slot-2')).toHaveTextContent('S1');
  });

  it('Bull i omgång 1 registrerar inget och visar hjälptext', async () => {
    const { user, changes } = setup();
    await user.click(screen.getByRole('button', { name: 'STEGE' }));
    const n = changes.length;
    await user.click(screen.getByTestId('ladder-bull'));
    expect(screen.getByTestId('ladder-status')).toHaveTextContent('Bull räknas bara i 7:e omgången');
    expect(changes).toHaveLength(n);
  });
});

describe('GameView – rätta tidigare runda', () => {
  it('protokollet rättar en avslutad runda (editRound) och Ångra tar tillbaka den', async () => {
    const { user } = setup();
    await dart(user, 1, 'S');
    await user.click(screen.getByTestId('miss'));
    await user.click(screen.getByTestId('miss'));
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('1');
    await user.click(screen.getByRole('button', { name: 'Protokoll' }));
    await user.click(screen.getByRole('button', { name: /^Anna, 1:/ }));
    await user.selectOptions(screen.getByLabelText('Pil 1'), 'D1');
    await user.click(screen.getByRole('button', { name: 'Spara rättning' }));
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('2');
    expect(activeRow()).toHaveTextContent('Bertil');
    await user.click(screen.getByTestId('undo'));
    expect(screen.getByTestId('score-Anna')).toHaveTextContent('1');
  });
});
