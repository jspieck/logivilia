// Types shared by the backend (via JSDoc `import()` types) and the frontend.
// They describe the JSON the API sends and accepts, not the Sequelize models.

import type errorCodes from './errorCodes.json';

// ---------------------------------------------------------------------------
// API errors
// ---------------------------------------------------------------------------

/** Every error code the API can return, e.g. `"AUTH_INVALID_CREDENTIALS"`. */
export type ErrorCode = keyof typeof errorCodes;

/**
 * Body of every non-2xx API response. The frontend translates `code` with
 * vue-i18n (`errors.<code>`); `params` fills placeholders in the message.
 */
export interface ApiError {
  code: ErrorCode;
  params?: Record<string, string | number>;
}

// ---------------------------------------------------------------------------
// Puzzles
//
// Every puzzle is one row of the `Puzzles` table: common columns plus a
// type-specific `data` JSON. The API flattens `data` into the puzzle object,
// so a nonogram arrives as `{ id, type: 'nonogram', name, ..., width, colors,
// rowClues, ... }`. The stored solution never leaves the server.
// ---------------------------------------------------------------------------

export type PuzzleType = 'logical' | 'nonogram' | 'linelog' | 'blocklog' | 'nonogram3d';

/** 1 (easy) to 5 (very hard). Older data stores it as a string. */
export type Difficulty = number | string;

/**
 * Colour grid in the stored encoding: 0 = empty, k = colour k, drawn with
 * `colors[k - 1]`. The last entry of `colors` is the background.
 */
export type ColorGrid = number[][];

/** One clue block: `[colour, length]`, colour in the stored encoding (k >= 1). */
export type ClueBlock = [number, number];

/** Size of the tiles of a mosaic puzzle (tiles on the right and bottom edge may be smaller). */
export interface TileSize {
  width: number;
  height: number;
}

/** Columns every puzzle has, whatever its type. */
export interface PuzzleBase {
  id: number;
  type: PuzzleType;
  name: string;
  difficulty: Difficulty;
  date: string | null;
  author: string | null;
  UserId: number | null;
  /** The puzzle's ID in the old per-type table (before 2026-11), if any. */
  legacyId?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface LogicalAttribute {
  name: string;
  /** Unordered categories: sorted alphabetically. Ordered: in their order. */
  values: string[];
  /**
   * Values have an order clues can use: 'numeric' (first number in the
   * value), 'list' (the stored order, i.e. the author's row order) or
   * 'alpha' (alphabetical).
   */
  ordered?: 'numeric' | 'list' | 'alpha' | boolean;
}

/** A value of a logic puzzle: category index and value text. */
export interface LogicalRef {
  attr: number;
  value: string;
}

/** Inside an `exists` rule: the entity it is about. */
export interface LogicalVarRef {
  var: string;
}

/** A clue in formal form (shared/puzzles/logicalSolver.js). */
export interface LogicalRule {
  /** Index of the clue in `clues` this rule formalises (top-level rules only). */
  clue?: number;
  type: 'same' | 'notSame' | 'eitherOr' | 'note' |
    'before' | 'after' | 'directlyBefore' | 'directlyAfter' | 'nextTo' | 'differsBy' | 'times' | 'sum' | 'total' |
    'anyOf' | 'allOf' | 'exists' | 'not';
  a?: LogicalRef | LogicalVarRef;
  b?: LogicalRef | LogicalVarRef;
  /** eitherOr: a belongs to b or to c, not both. sum: a + b = c. */
  c?: LogicalRef | LogicalVarRef;
  /** Ordered relations: index of the ordered category compared. */
  by?: number;
  /** differsBy: a's value = b's value + offset. total: added to the target. */
  offset?: number;
  /** total: the numeric categories whose values are added up per entity. */
  over?: number[];
  /** total: a's total = value + offset (instead of b's total). */
  value?: number;
  /** total: a's total = the smallest / largest total of all + offset. */
  extreme?: 'min' | 'max';
  /** differsBy: the difference may go either way. */
  abs?: boolean;
  /** times: a's value = b's value x factor. */
  factor?: number;
  /** Groups: anyOf, allOf, exists (all must hold for X), not (one rule). */
  rules?: LogicalRule[];
  /** exists: the name used in { var } references. */
  var?: string;
}

/** Stored `data` of each type (what creators send, including the solution). */
export interface PuzzleData {
  nonogram: {
    width: number;
    height: number;
    numColor?: number | string;
    /** Hex colours: colour k is `colors[k - 1]`; the last one is the background. */
    colors: string[];
    solution: ColorGrid;
    /** Mosaic: the picture is cut into tiles of this size, each solved on its own (puzzles/tiles.js). */
    tiles?: TileSize | null;
    /** Mosaic: each tile's background as a stored colour value (0 = the puzzle's background); see puzzles/tiles.js. */
    tileBackgrounds?: number[] | null;
  };
  linelog: {
    width: number | string;
    height: number | string;
    numColor?: number | string;
    colors: string[];
    /** The given numbers shown to the player, 0 elsewhere. */
    information: number[][];
    solution: ColorGrid;
    /** Mosaic: tiles of this size; no path crosses a tile border (puzzles/tiles.js). */
    tiles?: TileSize | null;
  };
  blocklog: {
    width: number | string;
    height: number | string;
    numColor?: number | string;
    colors: string[];
    /** One number per rectangle (its area, in cells), 0 elsewhere. */
    information: number[][];
    solution: ColorGrid;
  };
  nonogram3d: {
    /** Cubes along x (left to right), y (top to bottom) and z (front to back), 2-10 each. */
    width: number;
    height: number;
    depth: number;
    numColor?: number | string;
    colors: string[];
    /** solution[z][y][x]: 0 = no cube, k = a cube in colour k. */
    solution: ColorGrid[];
    /** Which lines show their clue (1/0); missing = all. Shape: puzzles/nonogram3dSolver.js linesOf. */
    shown?: { x: number[][]; y: number[][]; z: number[][] } | null;
  };
  logical: {
    description: string;
    question: string;
    clues: string[];
    attributes: LogicalAttribute[];
    /** One row per value of the first attribute, that value in column 0. */
    solution: string[][];
    image?: string | null;
    /** Formal clues (optional, not sent to players). */
    rules?: LogicalRule[];
    /** Categories only the rules use, e.g. seats (index after `attributes`; not sent to players). */
    hiddenAttributes?: LogicalAttribute[];
    /** The texts in other languages, keyed by locale (puzzles/logicalTranslation.js). */
    translations?: Record<string, LogicalTranslation>;
  };
}

/** A Logikrätsel in another language, in the order of the German original. */
export interface LogicalTranslation {
  name?: string;
  description?: string;
  question?: string;
  clues?: string[];
  attributes?: { name?: string; values?: string[] }[];
}

/** What players get for each type instead of the solution. */
export interface PublicPuzzleData {
  nonogram: Omit<PuzzleData['nonogram'], 'solution'> & {
    /** Clues per row, top to bottom. */
    rowClues: ClueBlock[][];
    /** Clues per column, left to right. */
    columnClues: ClueBlock[][];
    /** Mosaic: the clues of each tile, row by row (rowClues and columnClues are then empty). */
    tileClues?: { rowClues: ClueBlock[][]; columnClues: ClueBlock[][] }[];
  };
  linelog: Omit<PuzzleData['linelog'], 'solution'> & {
    /** Colour of every numbered cell (stored encoding), 0 elsewhere. */
    informationColors: ColorGrid;
  };
  blocklog: Omit<PuzzleData['blocklog'], 'solution'> & {
    /** Colour of every numbered cell (stored encoding), 0 elsewhere. */
    informationColors: ColorGrid;
  };
  nonogram3d: Omit<PuzzleData['nonogram3d'], 'solution' | 'shown'> & {
    /** [cubes, groups (3 = three or more)] per line, null without a clue. */
    clues: Record<'x' | 'y' | 'z', ([number, number] | null)[][]>;
    /** A colour for every cube of the box, also those not in the model. */
    paint: number[];
  };
  logical: Omit<PuzzleData['logical'], 'solution' | 'rules'> & {
    /** The plain rules shown as relations under the clues (logical.js publicRelations). */
    relations?: LogicalRule[];
  };
}

/** What each type accepts as an answer (`{ answer }` in the request body). */
export interface PuzzleAnswer {
  /** A colour grid in the stored encoding. */
  nonogram: ColorGrid;
  linelog: ColorGrid;
  blocklog: ColorGrid;
  /** One entry per cube, 1 = stays, 0 = removed. */
  nonogram3d: number[];
  /** The filled table, same shape as the solution. */
  logical: string[][];
}

/** A puzzle as the API sends it. */
export type PublicPuzzle<T extends PuzzleType = PuzzleType> = PuzzleBase & { type: T } & PublicPuzzleData[T] & {
  /** Average rating 1-5, or null if nobody rated it (list endpoint only). */
  avgRating?: number | null;
  ratingCount?: number;
};

export type PublicNonogram = PublicPuzzle<'nonogram'>;
export type PublicLinelog = PublicPuzzle<'linelog'>;
export type PublicLogical = PublicPuzzle<'logical'>;
export type PublicBlocklog = PublicPuzzle<'blocklog'>;
export type PublicNonogram3d = PublicPuzzle<'nonogram3d'>;

/**
 * What `POST /puzzles` and `PUT /puzzles/:id` accept: the common columns
 * plus the type's data fields, flat. `id`, `UserId` and timestamps are set
 * by the server.
 */
export type PuzzleInput<T extends PuzzleType = PuzzleType> =
  Partial<Pick<PuzzleBase, 'name' | 'difficulty' | 'date' | 'author'>> & { type: T } & Partial<PuzzleData[T]>;

/** Answer of `POST /puzzles/:id/check` and `POST /puzzles/:id/solve`. */
export interface CheckResult {
  solved: boolean;
}

// ---------------------------------------------------------------------------
// Puzzle-type plugins (shared/puzzles/*.js)
// ---------------------------------------------------------------------------

/**
 * Everything about a puzzle type that both backend and frontend need.
 * The frontend registry adds the Vue component that renders the type.
 */
export interface PuzzleTypePlugin<T extends PuzzleType> {
  type: T;
  /** The keys of `data`. Request fields outside these and the common columns are ignored. */
  dataFields: readonly (keyof PuzzleData[T] & string)[];
  /** Checks creator input. Returns null if usable, otherwise the reason. */
  checkData(data: Partial<PuzzleData[T]>): string | null;
  /**
   * Checks that the puzzle has exactly one solution (runs the solver, so it
   * can take up to a few seconds). Called after `checkData` when puzzle
   * data is saved. Returns null if fine, otherwise an API error.
   */
  checkSolvable?(data: PuzzleData[T], maxMillis?: number): ApiError | null;
  /** What players see: `data` without the solution, plus derived clues. */
  computeClues(data: PuzzleData[T]): PublicPuzzleData[T];
  /** True when `answer` solves the puzzle. Runs on the server. */
  validate(data: PuzzleData[T], answer: unknown): boolean;
  /**
   * How far a saved game (the board's own save object, PuzzleProgress.state)
   * got, 0-100. Shown on the user's overview; never trusts the shape.
   */
  progressPercent(state: any): number;
  /**
   * Finds the solutions of a puzzle from its clues alone (audit B6; nonogram
   * so far). `solutions` stops at `limit` (default 2, enough to prove
   * uniqueness); `maxNodes` and `maxMillis` bound the work.
   */
  solve?(clues: PublicPuzzleData[T], options?: { limit?: number, maxNodes?: number, maxMillis?: number }): SolveResult<T>;
  /** Planned (audit B8): the next logical step from a partly solved state. */
  hint?(clues: PublicPuzzleData[T], state: PuzzleAnswer[T]): Hint | null;
  /**
   * Player help that needs the solution, so it runs on the server
   * (POST /puzzles/:id/assist; linelog and logical). `kind` 'check' lists
   * mistakes, 'hint' gives the next step; `state` is what the board sends.
   * Returns null if `state` does not fit the puzzle. See linelogPlay.js and
   * logicalPlay.js for the result shapes.
   */
  assist?(data: PuzzleData[T], kind: 'check' | 'hint', state: unknown): ({ kind: string } & Record<string, unknown>) | null;
}

/**
 * How hard a puzzle is to solve: 'line' = each row and column alone,
 * 'elimination' = logic puzzles: plain elimination from the rules,
 * 'contradiction' = assume one cell and follow the lines until a clash,
 * 'search' = needs guessing (or has no or several solutions).
 */
export type SolveTechnique = 'line' | 'elimination' | 'contradiction' | 'search';

export interface SolveResult<T extends PuzzleType> {
  solutions: PuzzleAnswer[T][];
  /** True if it can be solved without guessing (`technique` is not 'search'). */
  logicalOnly: boolean;
  /** The hardest technique needed, the basis for automatic difficulty (audit B7). */
  technique: SolveTechnique;
  /** Steps of plain logic (nonogram: moves within one line). */
  steps: number;
  /**
   * False if the node or time budget ran out before finding `limit`
   * solutions or exhausting the search, so `solutions` may be incomplete.
   */
  complete: boolean;
  /** Nonogram: what all its moves cost together, the basis of its difficulty (COST in nonogramSolver.js). */
  work?: number;
  /** Nonogram: moves of each kind; chain: lines followed inside all contradictions. */
  moves?: Record<'fill' | 'overlap' | 'line' | 'edge' | 'clash' | 'agree' | 'chain', number>;
  /** Nonogram: search nodes (0 when no guessing was needed). */
  nodes?: number;
}

export interface Hint {
  /** Cells or table entries the hint is about, in type-specific form. */
  target: unknown;
  /** Short reason, as an i18n key plus parameters. */
  reason: { key: string; params?: Record<string, string | number> };
}

// ---------------------------------------------------------------------------
// Users, ratings, rankings
// ---------------------------------------------------------------------------

/** Counts per puzzle type, e.g. on a user profile. */
export type CountsByType = Record<PuzzleType, number>;

export interface UserStats {
  solved: CountsByType;
  created: CountsByType;
}

export interface RankingEntry {
  id: number;
  username: string;
  /** Avatar key from userSettings.json; null = default */
  avatar: string | null;
  solvedCount: number;
  /** Period "all" only: places gained since a week ago (negative = lost); null = new in the list. */
  trend?: number | null;
}

export type RankingPeriod = 'all' | 'month' | 'week';

/** The logged-in viewer's own place, also when hidden from the public list. */
export interface OwnRank {
  rank: number;
  solvedCount: number;
  /** The viewer turned off "In der Bestenliste erscheinen". */
  hidden: boolean;
  /** The player one place up, or null on place 1. */
  next: { rank: number; username: string; solvedCount: number } | null;
}

/** `GET /rankings?period=`: top 10 per type, plus `me` for logged-in viewers. */
export type Rankings = Record<PuzzleType, RankingEntry[]> & {
  period: RankingPeriod;
  /** null for guests; per type null without solves in the period. */
  me: Record<PuzzleType, OwnRank | null> | null;
};
