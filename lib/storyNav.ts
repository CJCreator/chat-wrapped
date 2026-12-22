export const STORY_CARD_MS = 6000;
/** A press longer than this is a hold (pause), not a tap. */
export const HOLD_MS = 250;

export interface StoryState {
  index: number;
  total: number;
  userPaused: boolean;
  held: boolean;
  hidden: boolean;
}

export type StoryAction =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'toggle' }
  | { type: 'hold' }
  | { type: 'release' }
  | { type: 'tick' }
  | { type: 'visibility'; hidden: boolean };

export interface StoryStep {
  state: StoryState;
  /** True when "next" was asked on the last card: the viewer should close. */
  close: boolean;
}

export const initialStory = (total: number): StoryState => ({ index: 0, total, userPaused: false, held: false, hidden: false });

export const isPaused = (s: StoryState): boolean => s.userPaused || s.held || s.hidden;

export function storyStep(state: StoryState, action: StoryAction): StoryStep {
  const stay = { state, close: false };
  const last = state.index >= state.total - 1;
  switch (action.type) {
    case 'next':
      return last ? { state, close: true } : { state: { ...state, index: state.index + 1 }, close: false };
    case 'prev':
      return state.index <= 0 ? stay : { state: { ...state, index: state.index - 1 }, close: false };
    case 'toggle':
      return { state: { ...state, userPaused: !state.userPaused }, close: false };
    case 'hold':
      return state.held ? stay : { state: { ...state, held: true }, close: false };
    case 'release':
      return state.held ? { state: { ...state, held: false }, close: false } : stay;
    case 'tick':
      // The last card stays on screen once its bar is full.
      return last || isPaused(state) ? stay : { state: { ...state, index: state.index + 1 }, close: false };
    case 'visibility':
      return state.hidden === action.hidden ? stay : { state: { ...state, hidden: action.hidden }, close: false };
  }
}

export type SegmentFill = 'full' | 'active' | 'empty';

/** Past cards are full, the current one fills (or is simply full when motion is reduced), the rest are empty. */
export function segmentFill(segment: number, index: number): SegmentFill {
  if (segment < index) return 'full';
  return segment === index ? 'active' : 'empty';
}

/** Which side of the stage a tap landed on: the left 35 % goes back, the rest goes forward. */
export const tapAction = (x: number, width: number): 'prev' | 'next' => (x < width * 0.35 ? 'prev' : 'next');

/** The largest scale at which a 400 x 711 card still fits inside the stage. */
export function fitScale(stageW: number, stageH: number, cardW = 400, cardH = 711): number {
  if (stageW <= 0 || stageH <= 0) return 0;
  return Math.min(stageW / cardW, stageH / cardH);
}
