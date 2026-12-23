// App state and every change to it. Pure functions only, so it can be unit-tested in Node.
import { findLibraryByName, LIBRARY_BY_ID } from '../engine/library';
import { DEFAULT_LIMITS } from '../engine/locations';
import { dismissDeload, resyncWithMaxes, skipDay, startDeloadNow } from '../engine/program';
import type { Lift, Location, Muscle, Program } from '../engine/types';
import { addExercise, addSet, currentMax, removeExercise, type ExerciseSpec } from './freestyle';
import { completeSet, updateSet, type ActiveWorkout, type SessionRecord, type WorkoutSet } from './workout';

export const DATA_VERSION = 3;

export interface AppData {
  version: number;
  lifts: Lift[];
  locations: Location[];
  programs: Program[];
  activeProgramId: string | null;
  /** Finished workouts, oldest first. */
  sessions: SessionRecord[];
  /** The workout in progress, saved so it survives the app closing. */
  activeWorkout: ActiveWorkout | null;
}

export const EMPTY_DATA: AppData = {
  version: DATA_VERSION, lifts: [], locations: [], programs: [], activeProgramId: null, sessions: [], activeWorkout: null,
};

export type Action =
  | { type: 'hydrate'; data: AppData }
  | { type: 'saveLift'; lift: Lift }
  | { type: 'deleteLift'; liftId: string }
  | { type: 'addProgram'; program: Program; makeActive: boolean }
  | { type: 'updateProgram'; program: Program }
  | { type: 'deleteProgram'; programId: string }
  | { type: 'setActiveProgram'; programId: string }
  | { type: 'resyncProgram'; programId: string }
  | { type: 'startWorkout'; workout: ActiveWorkout }
  | { type: 'updateSet'; groupIndex: number; setIndex: number; patch: Partial<WorkoutSet> }
  | { type: 'completeSet'; groupIndex: number; setIndex: number }
  | { type: 'addExercise'; lift: Lift; isNew: boolean; spec: ExerciseSpec }
  | { type: 'addSet'; groupIndex: number }
  | { type: 'removeExercise'; groupIndex: number }
  | { type: 'finishFreestyle'; session: SessionRecord; lifts: Lift[] }
  | { type: 'setRest'; endsAt: number; durationSec: number }
  | { type: 'clearRest' }
  | { type: 'discardWorkout' }
  | { type: 'finishWorkout'; program: Program; session: SessionRecord; lifts?: Lift[] }
  | { type: 'saveLocation'; location: Location }
  | { type: 'deleteLocation'; locationId: string }
  | { type: 'skipDay'; programId: string }
  | { type: 'startDeload'; programId: string }
  | { type: 'dismissDeload'; programId: string }
  | { type: 'deleteSession'; sessionId: string };

export function locationById(data: AppData, id: string | undefined): Location | undefined {
  return id ? data.locations.find((l) => l.id === id) : undefined;
}

/** Programs that use a lift. A lift in use can't be deleted. */
export function programsUsingLift(data: AppData, liftId: string): Program[] {
  return data.programs.filter((p) => p.days.some((d) => d.slots.some((s) => s.liftId === liftId)));
}

function mapProgram(state: AppData, id: string, f: (p: Program) => Program): AppData {
  return { ...state, programs: state.programs.map((p) => (p.id === id ? f(p) : p)) };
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
      return mapProgram(state, action.program.id, () => action.program);

    case 'deleteProgram': {
      const programs = state.programs.filter((p) => p.id !== action.programId);
      const activeProgramId = state.activeProgramId === action.programId
        ? (programs[0]?.id ?? null)
        : state.activeProgramId;
      const activeWorkout = state.activeWorkout?.programId === action.programId ? null : state.activeWorkout;
      return { ...state, programs, activeProgramId, activeWorkout };
    }

    case 'setActiveProgram':
      if (!state.programs.some((p) => p.id === action.programId)) return state;
      return { ...state, activeProgramId: action.programId };

    case 'resyncProgram':
      return mapProgram(state, action.programId, (p) => resyncWithMaxes(p, state.lifts, locationById(state, p.locationId)));

    case 'saveLocation': {
      const exists = state.locations.some((l) => l.id === action.location.id);
      const locations = exists
        ? state.locations.map((l) => (l.id === action.location.id ? action.location : l))
        : [...state.locations, action.location];
      return { ...state, locations };
    }

    case 'deleteLocation':
      // Programs planned for it keep their weights and simply stop filtering by it.
      return {
        ...state,
        locations: state.locations.filter((l) => l.id !== action.locationId),
        programs: state.programs.map((p) => (p.locationId === action.locationId ? { ...p, locationId: undefined } : p)),
      };

    case 'startWorkout':
      if (state.activeWorkout) return state; // one workout at a time
      return { ...state, activeWorkout: action.workout };

    case 'updateSet':
      if (!state.activeWorkout) return state;
      return { ...state, activeWorkout: updateSet(state.activeWorkout, action.groupIndex, action.setIndex, action.patch) };

    case 'completeSet':
      if (!state.activeWorkout) return state;
      return {
        ...state,
        activeWorkout: completeSet(state.activeWorkout, action.groupIndex, action.setIndex, state.lifts,
          locationById(state, state.activeWorkout.locationId)),
      };

    case 'addExercise': {
      const w = state.activeWorkout;
      if (!w?.freestyle) return state; // program workouts follow the program
      const lifts = action.isNew && !state.lifts.some((l) => l.id === action.lift.id) ? [...state.lifts, action.lift] : state.lifts;
      const max = currentMax(action.lift, state.programs, state.activeProgramId);
      return { ...state, lifts, activeWorkout: addExercise(w, action.lift, action.spec, max, locationById(state, w.locationId)) };
    }

    case 'addSet':
      if (!state.activeWorkout?.freestyle) return state;
      return { ...state, activeWorkout: addSet(state.activeWorkout, action.groupIndex) };

    case 'removeExercise':
      if (!state.activeWorkout?.freestyle) return state;
      return { ...state, activeWorkout: removeExercise(state.activeWorkout, action.groupIndex) };

    case 'finishFreestyle':
      return { ...state, lifts: action.lifts, sessions: [...state.sessions, action.session], activeWorkout: null };

    case 'setRest':
      if (!state.activeWorkout) return state;
      return { ...state, activeWorkout: { ...state.activeWorkout, rest: { endsAt: action.endsAt, durationSec: action.durationSec } } };

    case 'clearRest':
      if (!state.activeWorkout) return state;
      return { ...state, activeWorkout: { ...state.activeWorkout, rest: null } };

    case 'discardWorkout':
      return { ...state, activeWorkout: null };

    case 'finishWorkout':
      return {
        ...mapProgram(state, action.program.id, () => action.program),
        lifts: action.lifts ?? state.lifts,
        sessions: [...state.sessions, action.session],
        activeWorkout: null,
      };

    case 'skipDay':
      if (state.activeWorkout?.programId === action.programId) return state; // finish or discard first
      return mapProgram(state, action.programId, skipDay);

    case 'startDeload':
      if (state.activeWorkout?.programId === action.programId) return state;
      return mapProgram(state, action.programId, startDeloadNow);

    case 'dismissDeload':
      return mapProgram(state, action.programId, dismissDeload);

    case 'deleteSession':
      // Removes the workout from history. Weight changes it already made to the program stay.
      return { ...state, sessions: state.sessions.filter((s) => s.id !== action.sessionId) };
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
      lifts: d.lifts.map(migrateLift).map(migrateMuscles),
      locations: Array.isArray(d.locations) ? d.locations.map(migrateLocation) : [],
      programs: d.programs,
      activeProgramId: typeof d.activeProgramId === 'string' ? d.activeProgramId : null,
      sessions: Array.isArray(d.sessions) ? d.sessions : [],
      activeWorkout: d.activeWorkout && typeof d.activeWorkout === 'object' ? d.activeWorkout : null,
    };
  } catch {
    return null;
  }
}

/** Version 1 lifts have no equipment info: fill it in from the library when the name matches. */
function migrateLift(l: Lift): Lift {
  if (l.libraryId || l.loading) return l;
  const e = findLibraryByName(l.name);
  if (!e) return l;
  return { ...l, libraryId: e.id, loading: e.loading, equipment: [...e.equipment], pattern: e.pattern };
}

/** Version 3 split "back" into lats and upper back, and "shoulders" into front, side and rear delts. */
const OLD_GROUPS: Record<string, Muscle[]> = {
  back: ['lats', 'upperBack'],
  shoulders: ['frontDelts', 'sideDelts', 'rearDelts'],
};
/** For custom lifts, where we can't tell which part was meant. */
const OLD_DEFAULT: Record<string, Muscle[]> = { back: ['lats', 'upperBack'], shoulders: ['frontDelts', 'sideDelts'] };

function migrateMuscles(l: Lift): Lift {
  const all = [...l.primary, ...l.secondary] as string[];
  if (!all.some((m) => m in OLD_GROUPS)) return l;
  const lib = l.libraryId ? LIBRARY_BY_ID.get(l.libraryId) : undefined;
  const split = (list: string[], libList: Muscle[] | undefined): Muscle[] => {
    const out: Muscle[] = [];
    for (const m of list) {
      const family = OLD_GROUPS[m];
      if (!family) out.push(m as Muscle);
      else if (!lib) out.push(...OLD_DEFAULT[m]);
    }
    // Library lifts: take the new groups from the library entry, in the same role.
    if (lib && libList) out.push(...libList.filter((x) => Object.values(OLD_GROUPS).some((f) => f.includes(x))));
    return [...new Set(out)];
  };
  const primary = split(l.primary as string[], lib?.primary);
  const secondary = split(l.secondary as string[], lib?.secondary).filter((m) => !primary.includes(m));
  return { ...l, primary: primary.length > 0 ? primary : secondary.splice(0, 1), secondary };
}

function migrateLocation(l: Location): Location {
  return { ...l, equipment: Array.isArray(l.equipment) ? l.equipment : [], limits: { ...DEFAULT_LIMITS, ...l.limits } };
}
