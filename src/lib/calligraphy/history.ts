/**
 * The way back and the way forward for something laid out in layers (the glyph panel). A reducer, so every step is
 * pure: React may run one twice (it does in development) and the history comes out the same.
 */

/** A layer that can be dragged. */
export interface Draggable {
  id: number;
  x: number;
  y: number;
}

export interface History<T extends Draggable> {
  layers: T[];
  past: T[][];
  future: T[][];
  /** What the last edit was, and when, so a slider's run of edits is one step. */
  key: string;
  at: number;
}

export type HistoryAction<T extends Draggable> =
  | { type: "commit"; change: (layers: T[]) => T[]; key: string; now: number }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "drag"; id: number; x: number; y: number }
  | { type: "endDrag"; before: T[] };

/** How long a run of edits with one key goes on being one step, in milliseconds. */
export const JOIN_WITHIN = 600;
const KEEP = 100;

export function reduceHistory<T extends Draggable>(state: History<T>, action: HistoryAction<T>): History<T> {
  switch (action.type) {
    case "commit": {
      const layers = action.change(state.layers);
      if (layers === state.layers) return state;
      const joins = action.key !== "" && state.key === action.key && action.now - state.at < JOIN_WITHIN;
      return { layers, past: joins ? state.past : [...state.past.slice(-(KEEP - 1)), state.layers], future: joins ? state.future : [], key: action.key, at: action.now };
    }
    case "undo":
      return state.past.length ? { layers: state.past[state.past.length - 1], past: state.past.slice(0, -1), future: [...state.future, state.layers], key: "", at: 0 } : state;
    case "redo":
      return state.future.length ? { layers: state.future[state.future.length - 1], past: [...state.past, state.layers], future: state.future.slice(0, -1), key: "", at: 0 } : state;
    case "drag":
      return { ...state, layers: state.layers.map((layer) => (layer.id === action.id ? { ...layer, x: action.x, y: action.y } : layer)) };
    case "endDrag": {
      // The drag is one step: what it started from goes to the history, unless nothing moved.
      const moved = state.layers !== action.before && state.layers.some((layer, index) => layer !== action.before[index]);
      return moved ? { ...state, past: [...state.past.slice(-(KEEP - 1)), action.before], future: [], key: "", at: 0 } : state;
    }
  }
}
