import { ArrowRight } from 'lucide-react';
import React from 'react';
import { APP_URL } from '../content';
import { useLanding } from '../language';

interface CtaButtonsProps {
  size?: 'small' | 'large';
  className?: string;
}

export const CtaButtons: React.FC<CtaButtonsProps> = ({ size = 'large', className }) => {
  const { t } = useLanding();
  const small = size === 'small';

  return (
    <div className={`l-cta ${className ?? ''}`}>
      <div className="l-cta__row">
        <a href={APP_URL} className={`l-btn ${small ? 'l-btn--small' : ''}`}>
          {t.cta.start}
          <ArrowRight size={small ? 15 : 18} strokeWidth={2} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
};
