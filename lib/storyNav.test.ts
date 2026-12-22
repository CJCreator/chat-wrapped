import { describe, expect, it } from 'vitest';
import { fitScale, initialStory, isPaused, segmentFill, storyStep, tapAction, type StoryAction, type StoryState } from './storyNav';

const run = (state: StoryState, ...actions: StoryAction[]) => actions.reduce((s, a) => storyStep(s, a).state, state);

describe('storyStep', () => {
  it('next moves forward and closes on the last card', () => {
    const start = initialStory(3);
    expect(storyStep(start, { type: 'next' })).toEqual({ state: { ...start, index: 1 }, close: false });
    const last = run(start, { type: 'next' }, { type: 'next' });
    expect(last.index).toBe(2);
    expect(storyStep(last, { type: 'next' })).toEqual({ state: last, close: true });
  });

  it('prev goes back and stays on the first card', () => {
    const start = initialStory(3);
    expect(storyStep(start, { type: 'prev' })).toEqual({ state: start, close: false });
    expect(run(start, { type: 'next' }, { type: 'prev' }).index).toBe(0);
  });

  it('a single card closes on next and has nowhere to go back', () => {
    const one = initialStory(1);
    expect(storyStep(one, { type: 'next' }).close).toBe(true);
    expect(storyStep(one, { type: 'prev' }).state.index).toBe(0);
  });

  it('tick advances, but never past the last card and never closes', () => {
    const start = initialStory(2);
    const second = storyStep(start, { type: 'tick' });
    expect(second.state.index).toBe(1);
    expect(storyStep(second.state, { type: 'tick' })).toEqual({ state: second.state, close: false });
  });

  it('tick does nothing while paused', () => {
    const start = initialStory(3);
    for (const pause of [{ type: 'toggle' }, { type: 'hold' }, { type: 'visibility', hidden: true }] as const) {
      const paused = run(start, pause);
      expect(isPaused(paused)).toBe(true);
      expect(storyStep(paused, { type: 'tick' }).state.index).toBe(0);
    }
  });

  it('toggle pauses and resumes without changing the card', () => {
    const on = run(run(initialStory(3), { type: 'next' }), { type: 'toggle' });
    expect(on.userPaused).toBe(true);
    expect(on.index).toBe(1);
    const off = run(on, { type: 'toggle' });
    expect(isPaused(off)).toBe(false);
    expect(off.index).toBe(1);
  });

  it('hold then release resumes without navigating', () => {
    const start = run(initialStory(3), { type: 'next' });
    const held = run(start, { type: 'hold' });
    expect(isPaused(held)).toBe(true);
    const released = run(held, { type: 'release' });
    expect(released).toEqual(start);
  });

  it('release without a hold is a no-op and a hold does not undo the user pause', () => {
    const start = initialStory(3);
    expect(storyStep(start, { type: 'release' })).toEqual({ state: start, close: false });
    const both = run(start, { type: 'toggle' }, { type: 'hold' }, { type: 'release' });
    expect(isPaused(both)).toBe(true);
  });

  it('a hidden tab pauses and showing it again resumes', () => {
    const hidden = run(initialStory(3), { type: 'visibility', hidden: true });
    expect(isPaused(hidden)).toBe(true);
    expect(isPaused(run(hidden, { type: 'visibility', hidden: false }))).toBe(false);
  });
});

describe('segmentFill', () => {
  it('marks past, current and future segments', () => {
    expect([0, 1, 2].map((i) => segmentFill(i, 1))).toEqual(['full', 'active', 'empty']);
  });
});

describe('tapAction', () => {
  it('sends the left 35 percent back and the rest forward', () => {
    expect(tapAction(10, 400)).toBe('prev');
    expect(tapAction(139, 400)).toBe('prev');
    expect(tapAction(140, 400)).toBe('next');
    expect(tapAction(390, 400)).toBe('next');
  });
});

describe('fitScale', () => {
  it('fits by the tighter side', () => {
    expect(fitScale(360, 500)).toBeCloseTo(0.7032, 3);
    expect(fitScale(1280, 600)).toBeCloseTo(600 / 711, 5);
  });
  it('is zero before the stage has a size', () => {
    expect(fitScale(0, 0)).toBe(0);
  });
});
