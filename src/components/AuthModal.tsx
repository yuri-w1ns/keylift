import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { LogoMark } from './LogoMark';

interface AuthModalProps {
  onClose: () => void;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const {
    cloudConfigured,
    cloudUser,
    cloudSyncStatus,
    lastSyncedAt,
    cloudSyncError,
    sendEmailOtp,
    verifyEmailOtp,
    signInWithOAuth,
    signOutCloud,
    syncCloudNow,
  } = useApp();

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await sendEmailOtp(email);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Не удалось отправить код подтверждения.');
      return;
    }
    setStep('otp');
    setInfoMsg(`Код и ссылка подтверждения отправлены на ${email.trim().toLowerCase()}`);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await verifyEmailOtp(email, otp);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Неверный или просроченный код.');
      return;
    }
    onClose();
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await signInWithOAuth(provider);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? `Не удалось открыть вход через ${provider}.`);
    }
  };

  const handleResend = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await sendEmailOtp(email);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Не удалось повторно отправить код.');
      return;
    }
    setInfoMsg('Повторное письмо отправлено.');
  };

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="modal-card"
        style={{ maxWidth: 460 }}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <LogoMark size={28} />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 id="auth-modal-title" style={{ fontSize: '1.25rem' }}>
                    Облачный аккаунт
                  </h2>
                  {!cloudConfigured && (
                    <span className="step-badge" style={{ height: 22, fontSize: '0.7rem' }}>
                      Локальный режим
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
              <X size={18} />
            </button>
          </div>

          {/* Branch 1: Supabase env vars not configured yet */}
          {!cloudConfigured ? (
            <>
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-body)', lineHeight: 1.5 }}>
                Весь ваш прогресс сейчас надёжно сохраняется локально в этом браузере. Чтобы
                включить вход с верификацией (Email-код, Google, GitHub) и перенос прогресса между
                устройствами, подключите бесплатный проект Supabase:
              </p>

              <div className="auth-setup-steps">
                <div className="auth-setup-step">
                  <span className="auth-setup-num">1</span>
                  <div>
                    <strong>SQL-таблица и RLS</strong>
                    <div className="auth-setup-desc">
                      Выполните <code>supabase/schema.sql</code> в Supabase → SQL Editor.
                    </div>
                  </div>
                </div>
                <div className="auth-setup-step">
                  <span className="auth-setup-num">2</span>
                  <div>
                    <strong>Методы входа</strong>
                    <div className="auth-setup-desc">
                      Укажите Site URL сайта и включите Email OTP / Google / GitHub в Authentication.
                    </div>
                  </div>
                </div>
                <div className="auth-setup-step">
                  <span className="auth-setup-num">3</span>
                  <div>
                    <strong>Ключи в Vercel</strong>
                    <div className="auth-setup-desc">
                      Добавьте <code>VITE_SUPABASE_URL</code> и <code>VITE_SUPABASE_ANON_KEY</code> и
                      сделайте Redeploy.
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  id="auth-close-local-btn"
                  className="btn-primary"
                  onClick={onClose}
                >
                  Понятно
                </button>
              </div>
            </>
          ) : cloudUser ? (
            /* Branch 2: Signed in user */
            <>
              <div className="auth-account-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span className="cloud-icon-badge">
                      <Cloud size={16} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.92rem',
                          fontWeight: 560,
                          color: 'var(--ink-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {cloudUser.email}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                        {cloudSyncStatus === 'syncing'
                          ? 'Синхронизация прогресса…'
                          : cloudSyncStatus === 'error'
                            ? 'Ошибка синхронизации'
                            : `Синхронизировано${lastSyncedAt ? ` · ${formatSyncTime(lastSyncedAt)}` : ''}`}
                      </div>
                    </div>
                  </div>

                  {cloudUser.emailVerified && (
                    <span className="step-badge step-badge--passed" style={{ flexShrink: 0 }}>
                      <ShieldCheck size={12} />
                      <span>Почта подтверждена</span>
                    </span>
                  )}
                </div>

                {cloudSyncError && (
                  <div className="auth-status-msg auth-status-msg--error" style={{ marginTop: 10 }}>
                    {cloudSyncError}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  id="auth-signout-btn"
                  className="btn-secondary"
                  disabled={busy}
                  onClick={() => {
                    void signOutCloud();
                  }}
                >
                  <LogOut size={15} />
                  <span>Выйти</span>
                </button>

                <button
                  type="button"
                  id="auth-sync-now-btn"
                  className="btn-primary"
                  disabled={busy || cloudSyncStatus === 'syncing'}
                  onClick={() => {
                    void syncCloudNow();
                  }}
                >
                  <RefreshCw size={15} />
                  <span>Синхронизировать сейчас</span>
                </button>
              </div>
            </>
          ) : (
            /* Branch 3: Cloud configured, Guest can sign in */
            <>
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                Войдите, чтобы сохранить текущий прогресс и синхронизировать его между устройствами.
              </p>

              <div className="auth-oauth-row">
                <button
                  type="button"
                  id="auth-google-btn"
                  className="btn-secondary auth-oauth-btn"
                  disabled={busy}
                  onClick={() => void handleOAuth('google')}
                >
                  <span>Google</span>
                </button>
                <button
                  type="button"
                  id="auth-github-btn"
                  className="btn-secondary auth-oauth-btn"
                  disabled={busy}
                  onClick={() => void handleOAuth('github')}
                >
                  <span>GitHub</span>
                </button>
              </div>

              <div className="auth-divider">
                <span>или по Email с подтверждением</span>
              </div>

              {step === 'email' ? (
                <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="form-field">
                    <label className="form-label" htmlFor="auth-email-input">
                      Электронная почта
                    </label>
                    <input
                      id="auth-email-input"
                      type="email"
                      className="form-input"
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoFocus
                    />
                  </div>

                  {errorMsg && <div className="auth-status-msg auth-status-msg--error">{errorMsg}</div>}

                  <button
                    type="submit"
                    id="auth-send-code-btn"
                    className="btn-primary"
                    disabled={busy || !email.trim()}
                    style={{ width: '100%' }}
                  >
                    <Mail size={15} />
                    <span>{busy ? 'Отправляем…' : 'Отправить код подтверждения'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {infoMsg && (
                    <div className="auth-status-msg auth-status-msg--ok">
                      <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
                      <span>{infoMsg}</span>
                    </div>
                  )}

                  <div className="form-field">
                    <label className="form-label" htmlFor="auth-otp-input">
                      Код подтверждения из письма
                    </label>
                    <input
                      id="auth-otp-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="form-input auth-otp-input"
                      placeholder="000000"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                      autoFocus
                    />
                  </div>

                  {errorMsg && <div className="auth-status-msg auth-status-msg--error">{errorMsg}</div>}

                  <button
                    type="submit"
                    id="auth-verify-code-btn"
                    className="btn-primary"
                    disabled={busy || otp.trim().length < 6}
                    style={{ width: '100%' }}
                  >
                    <span>{busy ? 'Проверяем…' : 'Подтвердить и войти'}</span>
                  </button>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <button
                      type="button"
                      className="text-footer-btn"
                      disabled={busy}
                      onClick={() => void handleResend()}
                    >
                      Отправить повторно
                    </button>
                    <button
                      type="button"
                      className="text-footer-btn"
                      disabled={busy}
                      onClick={() => {
                        setStep('email');
                        setOtp('');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                    >
                      Другой email
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {!cloudConfigured && cloudSyncStatus === 'unconfigured' && (
            <div style={{ display: 'none' }} aria-hidden="true">
              <CloudOff size={12} />
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
