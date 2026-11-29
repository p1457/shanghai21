import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { App } from './App.tsx';

vi.mock('./data.ts', () => {
  const settings = {
    theme: 'pub',
    sound: true,
    effects: true,
    vibration: true,
    undoLeft: false,
    keepAwake: true,
  };
  return {
    DEFAULT_SETTINGS: settings,
    MAX_NAME_LENGTH: 12,
    MAX_ACTIVE_PLAYERS: 8,
    requestPersistence: vi.fn(async () => true),
    listPlayers: vi.fn(async () => []),
    getSettings: vi.fn(async () => settings),
    getActiveMatch: vi.fn(async () => null),
    saveSettings: vi.fn(async () => undefined),
    saveActiveMatch: vi.fn(async () => undefined),
    finishMatch: vi.fn(async () => undefined),
    discardActiveMatch: vi.fn(async () => undefined),
    listMatches: vi.fn(async () => []),
    toSaved: vi.fn(),
    newId: () => 'id',
  };
});

describe('App', () => {
  it('visar appnamnet och startmenyn', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Shanghai 21' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Ny match' })).toBeInTheDocument();
    expect(screen.queryByText(/Fortsätt match/)).not.toBeInTheDocument();
  });
});
