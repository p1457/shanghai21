import { render, screen } from '@testing-library/react';
import { App } from './App.tsx';

describe('App', () => {
  it('visar appnamnet', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Shanghai 21' })).toBeInTheDocument();
  });
});
