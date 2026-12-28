import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../types';
import { BeatMachine, type Voice } from './beat';
import './beatPad.css';

interface Pad {
  code: string;
  cap: string;
  voice: Voice;
  freq?: number;
  label: string;
}

const PADS: Pad[] = [
  { code: 'KeyQ', cap: 'Q', voice: 'lead', freq: 523.25, label: 'Lead C' },
  { code: 'KeyW', cap: 'W', voice: 'lead', freq: 622.25, label: 'Lead D#' },
  { code: 'KeyE', cap: 'E', voice: 'lead', freq: 698.46, label: 'Lead F' },
  { code: 'KeyR', cap: 'R', voice: 'lead', freq: 830.61, label: 'Lead G#' },
  { code: 'KeyA', cap: 'A', voice: 'bass', freq: 34.65, label: '808 C#' },
  { code: 'KeyS', cap: 'S', voice: 'bass', freq: 43.65, label: '808 F' },
  { code: 'KeyD', cap: 'D', voice: 'bass', freq: 51.91, label: '808 G#' },
  { code: 'KeyF', cap: 'F', voice: 'bass', freq: 65.41, label: '808 C' },
  { code: 'KeyZ', cap: 'Z', voice: 'kick', label: 'Kick' },
  { code: 'KeyX', cap: 'X', voice: 'clap', label: 'Clap' },
  { code: 'KeyC', cap: 'C', voice: 'hat', label: 'Hat' },
  { code: 'KeyV', cap: 'V', voice: 'open', label: 'Open hat' },
];
const PAD_BY_CODE = new Map(PADS.map((p) => [p.code, p]));

const TEXT = {
  ru: { title: 'Ты нашёл студию W1ns.', hint: 'Играй на клавишах поверх бита.', play: 'Включить бит', stop: 'Остановить бит', space: 'Пробел', close: 'Закрыть' },
  en: { title: 'You found the W1ns studio.', hint: 'Play the keys over the beat.', play: 'Play the beat', stop: 'Stop the beat', space: 'Space', close: 'Close' },
};

interface BeatPadProps {
  lang: Language;
  autoplay: boolean;
  onClose: () => void;
}

const BeatPad: React.FC<BeatPadProps> = ({ lang, autoplay, onClose }) => {
  const t = TEXT[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const padRefs = useRef(new Map<string, HTMLButtonElement>());
  const machineRef = useRef<BeatMachine | null>(null);
  const [playing, setPlaying] = useState(autoplay);

  // Hits come up to 20 times a second, so they are animated directly, without React renders
  const showHit = useCallback((voice: Voice) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (voice === 'kick' || voice === 'bass') {
      wordRef.current?.animate(
        [{ transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
        { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    } else if (voice === 'clap') {
      wordRef.current?.animate(
        [{ color: '#ea4335' }, { color: '#ffffff' }],
        { duration: 320, easing: 'ease-out' }
      );
    }
  }, []);

  const hitPad = useCallback(
    (pad: Pad) => {
      machineRef.current?.hit(pad.voice, pad.freq);
      showHit(pad.voice);
      const el = padRefs.current.get(pad.code);
      el?.classList.remove('is-hit');
      void el?.offsetWidth; // restarts the CSS animation
      el?.classList.add('is-hit');
    },
    [showHit]
  );

  const setBeat = useCallback((on: boolean) => {
    if (on) machineRef.current?.start();
    else machineRef.current?.stop();
    setPlaying(on);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const machine = new BeatMachine(showHit);
    machineRef.current = machine;
    if (autoplay) machine.start();
    // Background tabs slow timers down and the beat would stumble
    const onVisibility = () => document.hidden && setBeat(false);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      machine.dispose();
      machineRef.current = null;
      dialog?.close();
    };
  }, [autoplay, setBeat, showHit]);

  // Capture phase: while the pad is open, the page below must not react to keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const pad = PAD_BY_CODE.get(e.code);
      if (pad) {
        e.preventDefault();
        if (!e.repeat) hitPad(pad);
      } else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (!e.repeat) setBeat(!machineRef.current?.playing);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [hitPad, setBeat]);

  return (
    <dialog
      ref={dialogRef}
      className="beatpad"
      aria-labelledby="beatpad-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {/* Focus starts here and not on a button, so Space controls the beat */}
      <div className="beatpad__inner" tabIndex={-1} autoFocus>
        <div ref={wordRef} className="beatpad__word" aria-hidden="true">
          W1NS
        </div>
        <h2 id="beatpad-title" className="beatpad__title">
          {t.title}
        </h2>
        <p className="beatpad__hint">{t.hint}</p>

        <div className="beatpad__pads">
          {PADS.map((pad) => (
            <button
              key={pad.code}
              ref={(el) => {
                if (el) padRefs.current.set(pad.code, el);
                else padRefs.current.delete(pad.code);
              }}
              type="button"
              className={`beatpad__pad beatpad__pad--${pad.voice}`}
              onPointerDown={(e) => {
                e.preventDefault();
                hitPad(pad);
              }}
              onClick={(e) => {
                // Enter or Space on a focused pad; a mouse or a finger has already played it
                if (e.detail === 0) hitPad(pad);
              }}
            >
              <span className="beatpad__cap">{pad.cap}</span>
              <span className="beatpad__label">{pad.label}</span>
            </button>
          ))}
        </div>

        <div className="beatpad__controls">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setBeat(!playing)}
          >
            <kbd>{t.space}</kbd>
            {playing ? t.stop : t.play}
          </button>
          <button type="button" onClick={onClose}>
            <kbd>Esc</kbd>
            {t.close}
          </button>
        </div>
      </div>
    </dialog>
  );
};

export default BeatPad;
