import { BULBS } from './layout.ts';

export const COLUMNS = 24;
export const ROWS = 3;
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const NUMBERS = '0123456789';
export const SYMBOLS = '&!?.,\'":;+-/()#@';
export const CHARACTERS = ALPHABET + NUMBERS + SYMBOLS + ' ';

export interface SignState {
  lines: string[];
  lights: boolean;
  backlit: boolean;
  offBulbs: number[];
}

export interface BoardPosition {
  row: number;
  column: number;
}

export function cleanText(value: string): string {
  return Array.from(value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase())
    .filter((character) => CHARACTERS.includes(character))
    .join('')
    .slice(0, COLUMNS);
}

export function centerLine(value: string): string {
  const text = cleanText(value).trim();
  return text.padStart(text.length + Math.floor((COLUMNS - text.length) / 2), ' ').padEnd(COLUMNS, ' ');
}

export function blankSign(): SignState {
  return { lines: Array.from({ length: ROWS }, () => ' '.repeat(COLUMNS)), lights: true, backlit: true, offBulbs: [] };
}

export function placeLetter(state: SignState, row: number, column: number, character: string): SignState {
  if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || row >= ROWS || column < 0 || column >= COLUMNS) return state;
  const letter = cleanText(character)[0];
  if (letter === undefined) return state;
  return { ...state, lines: state.lines.map((line, index) => index === row ? line.slice(0, column) + letter + line.slice(column + 1) : line) };
}

export function moveLetter(state: SignState, from: BoardPosition, to: BoardPosition): SignState {
  if (![from, to].every(({ row, column }) => Number.isInteger(row) && Number.isInteger(column) && row >= 0 && row < ROWS && column >= 0 && column < COLUMNS)) return state;
  if (from.row === to.row && from.column === to.column) return state;
  const character = state.lines[from.row][from.column];
  if (character === ' ') return state;
  // Swap occupied cells so moving a tile never discards another letter.
  const cleared = placeLetter(state, from.row, from.column, state.lines[to.row][to.column]);
  return placeLetter(cleared, to.row, to.column, character);
}

export function encodeSign(state: SignState): string {
  return '#sign=' + btoa(JSON.stringify({ v: 1, l: state.lines, b: state.lights, g: state.backlit, o: state.offBulbs }));
}

export function decodeSign(hash: string): SignState | null {
  if (!hash.startsWith('#sign=') || hash.length > 1800) return null;
  try {
    const value = JSON.parse(atob(hash.slice(6)));
    if (value.v !== 1 || !Array.isArray(value.l) || value.l.length !== ROWS || typeof value.b !== 'boolean' || typeof value.g !== 'boolean') return null;
    if (!value.l.every((line: unknown) => typeof line === 'string' && line.length === COLUMNS && cleanText(line) === line)) return null;
    const offBulbs = value.o ?? [];
    if (!Array.isArray(offBulbs) || offBulbs.length > BULBS.length || !offBulbs.every((index: unknown) => Number.isInteger(index) && Number(index) >= 0 && Number(index) < BULBS.length)) return null;
    return { lines: value.l, lights: value.b, backlit: value.g, offBulbs: [...new Set<number>(offBulbs)] };
  } catch {
    return null;
  }
}
