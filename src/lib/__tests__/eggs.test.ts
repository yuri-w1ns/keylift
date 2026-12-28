import { describe, expect, it, vi } from 'vitest';
import { createAltShiftDetector } from '../altShift';
import { createSequenceMatcher } from '../codeSequence';
import { coolDown, glow, heatUp } from '../heat';

const key = (code: string, ctrlKey = false) => ({ code, ctrlKey, metaKey: false });

describe('Alt+Shift detector', () => {
  const setup = () => {
    const onSwitch = vi.fn();
    return { onSwitch, d: createAltShiftDetector(onSwitch) };
  };

  it('fires once per press, in either order', () => {
    const { onSwitch, d } = setup();
    d.keydown(key('AltLeft'));
    d.keydown(key('ShiftLeft'));
    expect(onSwitch).not.toHaveBeenCalled();
    d.keyup(key('AltLeft'));
    d.keyup(key('ShiftLeft'));
    expect(onSwitch).toHaveBeenCalledTimes(1);

    d.keydown(key('ShiftLeft'));
    d.keydown(key('AltLeft'));
    d.keyup(key('ShiftLeft'));
    d.keyup(key('AltLeft'));
    expect(onSwitch).toHaveBeenCalledTimes(2);
  });

  it('switches again when Alt stays down and Shift is tapped', () => {
    const { onSwitch, d } = setup();
    d.keydown(key('AltLeft'));
    for (let i = 0; i < 2; i++) {
      d.keydown(key('ShiftLeft'));
      d.keyup(key('ShiftLeft'));
    }
    expect(onSwitch).toHaveBeenCalledTimes(2);
  });

  it('ignores other shortcuts, AltGr, single keys and a lost window focus', () => {
    const { onSwitch, d } = setup();
    d.keydown(key('AltLeft'));
    d.keydown(key('ShiftLeft'));
    d.keydown(key('Tab'));
    d.keyup(key('ShiftLeft'));
    d.keyup(key('AltLeft'));

    d.keydown(key('ShiftLeft'));
    d.keydown(key('AltRight', true));
    d.keyup(key('AltRight'));
    d.keyup(key('ShiftLeft'));

    d.keydown(key('ShiftLeft'));
    d.keyup(key('ShiftLeft'));

    d.keydown(key('AltLeft'));
    d.reset();
    d.keydown(key('ShiftLeft'));
    d.keyup(key('ShiftLeft'));
    expect(onSwitch).not.toHaveBeenCalled();
  });
});

describe('code sequence', () => {
  it('matches anywhere in the stream and starts over after a hit', () => {
    const push = createSequenceMatcher(['KeyW', 'Digit1', 'KeyN', 'KeyS']);
    const results = ['KeyW', 'KeyW', 'Digit1', 'KeyN', 'KeyS', 'KeyS'].map(push);
    expect(results).toEqual([false, false, false, false, true, false]);
  });
});

describe('logo heat', () => {
  it('stays invisible for a double click, glows after many, then cools', () => {
    let heat = heatUp(heatUp(0));
    expect(glow(heat)).toBe(0);
    for (let i = 0; i < 20; i++) heat = heatUp(coolDown(heat, 150));
    expect(glow(heat)).toBeGreaterThan(0.9);
    expect(glow(coolDown(heat, 6000))).toBe(0);
  });
});
