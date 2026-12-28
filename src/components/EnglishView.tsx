import { ArrowRight } from 'lucide-react';
import React, { useState } from 'react';
import { ALL_PHRASES, PHRASE_PACKS, type Phrase } from '../data/phrases';
import {
  buildPhraseSteps,
  getDuePhrases,
  LEARNED_STAGE,
  type PhraseStep,
  SESSION_SIZE,
} from '../engine/phrases';
import { useApp } from '../store/AppContext';
import { PhraseTrainer } from './PhraseTrainer';

interface EnglishViewProps {
  disableCapture?: boolean;
}

interface Session {
  key: number;
  title: string;
  phrases: Phrase[];
  steps: PhraseStep[];
}

export const EnglishView: React.FC<EnglishViewProps> = ({ disableCapture }) => {
  const { activeProfile, daily, continueDaily } = useApp();
  const progress = activeProfile.phraseProgress ?? {};
  // Inside the "today" session the phrases are picked and opened right away
  const [session, setSession] = useState<Session | null>(() => {
    if (daily?.current !== 'phrases' || daily.done.includes('phrases')) return null;
    const time = new Date();
    const steps = buildPhraseSteps(ALL_PHRASES, progress, time);
    return steps.length > 0
      ? { key: time.getTime(), title: 'Фразы на сегодня', phrases: ALL_PHRASES, steps }
      : null;
  });
  const [now, setNow] = useState(() => new Date());

  const start = (title: string, phrases: Phrase[]) => {
    const time = new Date();
    const steps = buildPhraseSteps(phrases, progress, time);
    setNow(time);
    setSession(steps.length > 0 ? { key: time.getTime(), title, phrases, steps } : null);
  };

  if (session) {
    return (
      <PhraseTrainer
        key={session.key}
        title={session.title}
        steps={session.steps}
        disableCapture={disableCapture}
        onContinue={daily ? continueDaily : undefined}
        onAgain={() => start(session.title, session.phrases)}
        onExit={() => {
          setNow(new Date());
          setSession(null);
        }}
      />
    );
  }

  const due = getDuePhrases(ALL_PHRASES, progress, now);

  return (
    <div className="curriculum-container">
      <div>
        <h1 style={{ fontSize: '1.55rem' }}>Английский через печать</h1>
        <p className="page-subtitle">
          Сначала перепечатываешь фразу, потом вспоминаешь её по переводу. {SESSION_SIZE} фраз за раз.
        </p>
      </div>

      {due.length > 0 && (
        <div className="curriculum-hero">
          <div className="curriculum-hero__body">
            <h2 className="curriculum-hero__title">Пора повторить: {due.length}</h2>
            <p className="curriculum-hero__meta">Пока фразы не забылись</p>
          </div>
          <button
            type="button"
            id="english-review-btn"
            className="btn-primary"
            onClick={() => start('Повторение', due)}
          >
            <span>Повторить</span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}

      <div className="phrase-packs">
        {PHRASE_PACKS.map((pack) => {
          const started = pack.phrases.filter((p) => progress[p.id]).length;
          const learned = pack.phrases.filter(
            (p) => (progress[p.id]?.stage ?? 0) >= LEARNED_STAGE
          ).length;
          const nothingToDo =
            started === pack.phrases.length && getDuePhrases(pack.phrases, progress, now).length === 0;

          return (
            <button
              key={pack.id}
              type="button"
              id={`english-pack-${pack.id}`}
              className="phrase-pack"
              disabled={nothingToDo}
              onClick={() => start(pack.title, pack.phrases)}
            >
              <span className="phrase-pack__main">
                <span className="phrase-pack__title">{pack.title}</span>
                <span className="phrase-pack__desc">{pack.description}</span>
              </span>
              <span className="phrase-pack__side tabular">
                <span>{pack.level}</span>
                <span>
                  {nothingToDo
                    ? 'Повтор позже'
                    : started === 0
                      ? `${pack.phrases.length} фраз`
                      : `Начато ${started} · выучено ${learned}`}
                </span>
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
