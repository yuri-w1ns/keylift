type KeyInfo = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey'>;

const isAlt = (code: string) => code === 'AltLeft' || code === 'AltRight';
const isShift = (code: string) => code === 'ShiftLeft' || code === 'ShiftRight';

/**
 * Recognises the "Alt+Shift" layout switch: both keys go down, one goes up,
 * and nothing else is pressed in between. So Alt+Shift+Tab does not count.
 * Codes are used instead of `key`, because Linux reports Alt as "Meta" while Shift is held.
 */
export function createAltShiftDetector(onSwitch: () => void) {
  let alt = false;
  let shift = false;
  let armed = false;

  return {
    keydown(e: KeyInfo) {
      if (isAlt(e.code)) alt = true;
      else if (isShift(e.code)) shift = true;
      else {
        armed = false;
        alt = false;
        shift = false;
        return;
      }
      // Ctrl is also "held" by AltGr on Windows, which is not a layout switch
      armed = alt && shift && !e.ctrlKey;
    },
    keyup(e: KeyInfo) {
      if (!isAlt(e.code) && !isShift(e.code)) return;
      const fire = armed;
      armed = false;
      if (isAlt(e.code)) alt = false;
      else shift = false;
      if (fire) onSwitch();
    },
    reset() {
      alt = false;
      shift = false;
      armed = false;
    },
  };
}
