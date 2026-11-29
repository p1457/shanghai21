// Validering och utvärdering av en avslutad runda.
import {
  isShanghai,
  isStartStege,
  legalFields,
  numberFieldScore,
  stegeRoundScore,
  validateStege,
} from './scoring.ts';
import { roundStats } from './stats.ts';
import type { Field, RoundInput, RoundResult } from './types.ts';

/** Fältet som rundan förs in på. */
export function roundField(input: RoundInput): Field {
  return input.kind === 'normal' ? input.field : 'stege';
}

/** Returnerar ett felmeddelande om rundan inte är laglig med de lediga fälten, annars null. */
export function checkRoundInput(input: RoundInput, freeFields: readonly Field[]): string | null {
  const field = roundField(input);
  if (!freeFields.includes(field)) return `Fältet ${String(field)} är inte ledigt`;
  if (input.kind === 'normal') {
    if (input.darts.length !== 3) return 'En runda har exakt 3 pilar';
    const legal = legalFields(input.darts, freeFields);
    if (legal.length === 0) return null; // strykning: valfritt ledigt fält
    if (field === 'stege') return 'Stege väljs som en stegerunda, inte som vanlig runda';
    if (!legal.includes(field)) return `Fältet ${String(field)} är inte ett lagligt val`;
    return null;
  }
  const first = input.omgangar[0];
  if (!first || !isStartStege(first)) return 'Stegens första omgång är ingen startstege';
  let v;
  try {
    v = validateStege(input.omgangar);
  } catch (e) {
    return (e as Error).message;
  }
  if (v.status === 'ok') return 'Stegens sista omgång är inte färdigkastad';
  return null;
}

/** Utvärderar en laglig runda. Kastar fel om rundan är olaglig. */
export function evaluateRound(input: RoundInput, freeFields: readonly Field[]): RoundResult {
  const error = checkRoundInput(input, freeFields);
  if (error) throw new Error(error);
  const field = roundField(input);
  if (input.kind === 'stege') {
    return {
      input,
      field,
      score: stegeRoundScore(input.omgangar),
      shanghai: false,
      struck: false,
      stats: roundStats(input, field, false),
    };
  }
  const struck = legalFields(input.darts, freeFields).length === 0;
  const score = struck || field === 'stege' ? 0 : numberFieldScore(input.darts, field);
  const shanghai = !struck && field !== 'stege' && isShanghai(input.darts, field);
  return { input, field, score, shanghai, struck, stats: roundStats(input, field, struck) };
}
