// App state and every change to it. Pure functions only, so it can be unit-tested in Node.
import { resyncWithMaxes } from '../engine/program';
import type { Lift, Program } from '../engine/types';

export const DATA_VERSION = 1;

export interface AppData {
  version: number;
  lifts: Lift[];
  programs: Program[];
  activeProgramId: string | null;
}

export const EMPTY_DATA: AppData = { version: DATA_VERSION, lifts: [], programs: [], activeProgramId: null };

export type Action =
  | { type: 'hydrate'; data: AppData }
  | { type: 'saveLift'; lift: Lift }
  | { type: 'deleteLift'; liftId: string }
  | { type: 'addProgram'; program: Program; makeActive: boolean }
  | { type: 'updateProgram'; program: Program }
  | { type: 'deleteProgram'; programId: string }
  | { type: 'setActiveProgram'; programId: string }
  | { type: 'resyncProgram'; programId: string };

/** Programs that use a lift. A lift in use can't be deleted. */
export function programsUsingLift(data: AppData, liftId: string): Program[] {
  return data.programs.filter((p) => p.days.some((d) => d.slots.some((s) => s.liftId === liftId)));
}

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'hydrate':
      return action.data;

    case 'saveLift': {
      const exists = state.lifts.some((l) => l.id === action.lift.id);
      const lifts = exists
        ? state.lifts.map((l) => (l.id === action.lift.id ? action.lift : l))
        : [...state.lifts, action.lift];
      return { ...state, lifts };
    }

    case 'deleteLift':
      if (programsUsingLift(state, action.liftId).length > 0) return state;
      return { ...state, lifts: state.lifts.filter((l) => l.id !== action.liftId) };

    case 'addProgram':
      return {
        ...state,
        programs: [...state.programs, action.program],
        activeProgramId: action.makeActive || !state.activeProgramId ? action.program.id : state.activeProgramId,
      };

    case 'updateProgram':
      return { ...state, programs: state.programs.map((p) => (p.id === action.program.id ? action.program : p)) };

    case 'deleteProgram': {
      const programs = state.programs.filter((p) => p.id !== action.programId);
      const activeProgramId = state.activeProgramId === action.programId
        ? (programs[0]?.id ?? null)
        : state.activeProgramId;
      return { ...state, programs, activeProgramId };
    }

    case 'setActiveProgram':
      if (!state.programs.some((p) => p.id === action.programId)) return state;
      return { ...state, activeProgramId: action.programId };

    case 'resyncProgram':
      return {
        ...state,
        programs: state.programs.map((p) => (p.id === action.programId ? resyncWithMaxes(p, state.lifts) : p)),
      };
  }
}

/**
 * Check stored data before using it, so a corrupted or older save can't crash the app.
 * Returns null if the data isn't usable.
 */
export function parseStoredData(raw: string | null): AppData | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<AppData>;
    if (typeof d !== 'object' || d === null) return null;
    if (!Array.isArray(d.lifts) || !Array.isArray(d.programs)) return null;
    return {
      version: DATA_VERSION,
      lifts: d.lifts,
      programs: d.programs,
      activeProgramId: typeof d.activeProgramId === 'string' ? d.activeProgramId : null,
    };
  } catch {
    return null;
  }
}
