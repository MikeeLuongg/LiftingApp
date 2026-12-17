// Holds the app's data in React state and saves every change to the phone (AsyncStorage).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { EMPTY_DATA, parseStoredData, reducer, type Action, type AppData } from './reducer';

const STORAGE_KEY = 'liftlog:data:v1';

interface Store {
  data: AppData;
  dispatch: (action: Action) => void;
  ready: boolean;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, EMPTY_DATA);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load saved data once at startup.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const saved = parseStoredData(raw);
        if (!cancelled && saved) dispatch({ type: 'hydrate', data: saved });
      })
      .catch((e) => console.warn('Could not load saved data', e))
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, []);

  // Save after every change (debounced), but never before the saved data has loaded,
  // so an empty startup state can't overwrite your data.
  useEffect(() => {
    if (!ready) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch((e) => console.warn('Could not save data', e));
    }, 300);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [data, ready]);

  // Save right away when the app goes to the background, so a change made just before
  // leaving the app can't be lost if iOS closes it within the save delay.
  const latest = useRef(data);
  useEffect(() => { latest.current = data; }, [data]);
  useEffect(() => {
    if (!ready) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') {
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(latest.current)).catch((e) => console.warn('Could not save data', e));
      }
    });
    return () => sub.remove();
  }, [ready]);

  return <StoreContext.Provider value={{ data, dispatch, ready }}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** Convenience lookups used by several screens. */
export function useActiveProgram() {
  const { data } = useStore();
  return data.programs.find((p) => p.id === data.activeProgramId) ?? null;
}
