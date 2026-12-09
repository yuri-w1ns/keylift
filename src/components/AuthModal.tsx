import { motion } from 'framer-motion';
import {
  CheckCircle2,
  CloudOff,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  generateGoogleNoncePair,
  isGoogleIdentityAvailable,
  loadGoogleIdentityScript,
} from '../lib/googleIdentity';
import { googleClientId } from '../lib/supabaseClient';
import { useApp } from '../store/AppContext';
import { LogoMark } from './LogoMark';
import { UserAvatar } from './UserAvatar';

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

function formatProviderLabel(provider?: string): string | null {
  if (!provider) return null;
  if (provider === 'google') return 'Google';
  if (provider === 'github') return 'GitHub';
  if (provider === 'email') return 'Email';
  return provider;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const {
    activeProfile,
    settings,
    cloudConfigured,
    cloudUser,
    cloudSyncStatus,
    lastSyncedAt,
    cloudSyncError,
    sendEmailOtp,
    verifyEmailOtp,
    signInWithOAuth,
    signInWithGoogleIdToken,
    signOutCloud,
    syncCloudNow,
    clearActiveProfileHistory,
  } = useApp();

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [gisFallback, setGisFallback] = useState(false);
  const [gisRetryNonce, setGisRetryNonce] = useState(0);

  const googleBtnRef = useRef<HTMLDivElement>(null);

  const gisEnabled =
    cloudConfigured &&
    !cloudUser &&
    Boolean(googleClientId) &&
    isGoogleIdentityAvailable() &&
    !gisFallback;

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

  useEffect(() => {
    if (!gisEnabled) return;
    const container = googleBtnRef.current;
    if (!container) return;

    let cancelled = false;

    void (async () => {
      try {
        const [gsi, { rawNonce, hashedNonce }] = await Promise.all([
          loadGoogleIdentityScript(),
          generateGoogleNoncePair(),
        ]);
        if (cancelled || !googleBtnRef.current) return;

        googleBtnRef.current.innerHTML = '';
        const containerWidth = googleBtnRef.current.clientWidth || 380;
        const widthPx = Math.max(240, Math.min(400, Math.round(containerWidth)));

        gsi.initialize({
          client_id: googleClientId,
          nonce: hashedNonce,
          ux_mode: 'popup',
          use_fedcm_for_prompt: false,
          callback: (response) => {
            if (!response.credential) {
              setErrorMsg('Google не передал токен входа. Попробуйте ещё раз.');
              setGisRetryNonce((n) => n + 1);
              return;
            }
            setErrorMsg(null);
            setInfoMsg(null);
            setBusy(true);
            void signInWithGoogleIdToken(response.credential, rawNonce).then((res) => {
              setBusy(false);
              if (!res.ok) {
                setErrorMsg(res.error ?? 'Не удалось войти через Google.');
                setGisRetryNonce((n) => n + 1);
                return;
              }
              onClose();
            });
          },
        });

        gsi.renderButton(googleBtnRef.current, {
          type: 'standard',
          theme: settings.theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'left',
          width: widthPx,
          locale: 'ru',
        });
      } catch {
        if (!cancelled) {
          setGisFallback(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      container.innerHTML = '';
    };
  }, [gisEnabled, settings.theme, gisRetryNonce, signInWithGoogleIdToken, onClose]);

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

  const handleConfirmReset = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setResetting(true);
    const res = await clearActiveProfileHistory();
    setResetting(false);
    setConfirmReset(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Не удалось сбросить прогресс в облаке.');
      return;
    }
    setInfoMsg('Прогресс сброшен локально и в облаке.');
  };

  const providerLabel = cloudUser ? formatProviderLabel(cloudUser.provider) : null;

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
                      Добавьте <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code> и
                      опционально <code>VITE_GOOGLE_CLIENT_ID</code> для входа через Google на вашем
                      домене, затем сделайте Redeploy.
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
                <div className="auth-account-head">
                  <UserAvatar
                    size={46}
                    avatarUrl={cloudUser.avatarUrl}
                    name={cloudUser.fullName ?? activeProfile.name}
                    email={cloudUser.email}
                    accentColor={activeProfile.accentColor}
                  />

                  <div className="auth-account-meta">
                    <div className="auth-account-name">
                      {cloudUser.fullName || 'Аккаунт Keylift'}
                    </div>
                    {cloudUser.email && (
                      <div className="auth-account-email">{cloudUser.email}</div>
                    )}
                    <div className="auth-account-badges">
                      {providerLabel && (
                        <span className="profile-identity__provider">{providerLabel}</span>
                      )}
                      {cloudUser.emailVerified && (
                        <span className="step-badge step-badge--passed">
                          <ShieldCheck size={11} />
                          <span>Почта подтверждена</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="auth-account-sync-bar">
                  <span
                    className={`cloud-status-dot ${
                      cloudSyncStatus === 'synced'
                        ? 'cloud-status-dot--synced'
                        : cloudSyncStatus === 'syncing'
                          ? 'cloud-status-dot--syncing'
                          : cloudSyncStatus === 'error'
                            ? 'cloud-status-dot--error'
                            : ''
                    }`}
                  />
                  <span>
                    {cloudSyncStatus === 'syncing'
                      ? 'Синхронизация прогресса…'
                      : cloudSyncStatus === 'error'
                        ? 'Ошибка синхронизации'
                        : `Синхронизировано${lastSyncedAt ? ` · ${formatSyncTime(lastSyncedAt)}` : ''}`}
                  </span>
                </div>

                {cloudSyncError && (
                  <div className="auth-status-msg auth-status-msg--error" style={{ marginTop: 10 }}>
                    {cloudSyncError}
                  </div>
                )}
              </div>

              {infoMsg && (
                <div className="auth-status-msg auth-status-msg--ok">
                  <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
                  <span>{infoMsg}</span>
                </div>
              )}
              {errorMsg && <div className="auth-status-msg auth-status-msg--error">{errorMsg}</div>}

              {/* Clean 2-step reset (local + cloud) */}
              <div className="auth-reset-row">
                <div>
                  <div className="auth-reset-row__title">Сбросить прогресс</div>
                  <div className="auth-reset-row__desc">
                    Очистит уроки и статистику локально и в облаке
                  </div>
                </div>

                {!confirmReset ? (
                  <button
                    type="button"
                    id="auth-reset-progress-btn"
                    className="btn-ghost"
                    disabled={busy || resetting}
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={14} />
                    <span>Сбросить</span>
                  </button>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={resetting}
                      onClick={() => setConfirmReset(false)}
                    >
                      Отмена
                    </button>
                    <button
                      type="button"
                      id="auth-confirm-reset-btn"
                      className="btn-danger"
                      style={{ height: 32, fontSize: '0.78rem', padding: '0 12px' }}
                      disabled={resetting}
                      onClick={() => void handleConfirmReset()}
                    >
                      {resetting ? 'Сбрасываем…' : 'Да, сбросить'}
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  id="auth-signout-btn"
                  className="btn-secondary"
                  disabled={busy || resetting}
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
                  disabled={busy || resetting || cloudSyncStatus === 'syncing'}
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

              {gisEnabled ? (
                <div className="auth-oauth-stack">
                  <div ref={googleBtnRef} id="auth-google-gis-slot" className="auth-gis-slot" />
                  <button
                    type="button"
                    id="auth-github-btn"
                    className="btn-secondary auth-oauth-btn"
                    disabled={busy}
                    onClick={() => void handleOAuth('github')}
                  >
                    <span>Продолжить с GitHub</span>
                  </button>
                </div>
              ) : (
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
              )}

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
