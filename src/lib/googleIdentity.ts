export interface GoogleCredentialResponse {
  credential: string;
  select_by?: string;
}

export interface GoogleIdInitConfig {
  client_id: string;
  nonce?: string;
  callback: (response: GoogleCredentialResponse) => void;
  ux_mode?: 'popup' | 'redirect';
  context?: 'signin' | 'signup' | 'use';
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  itp_support?: boolean;
  use_fedcm_for_prompt?: boolean;
}

export interface GoogleButtonConfig {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  logo_alignment?: 'left' | 'center';
  width?: number;
  locale?: string;
}

export interface GoogleAccountsId {
  initialize: (config: GoogleIdInitConfig) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonConfig) => void;
  prompt: () => void;
  cancel: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GIS_LOAD_TIMEOUT_MS = 8000;

let gisLoadPromise: Promise<GoogleAccountsId> | null = null;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function generateGoogleNoncePair(): Promise<{
  rawNonce: string;
  hashedNonce: string;
}> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const rawNonce = bytesToHex(randomBytes);

  const encoded = new TextEncoder().encode(rawNonce);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hashedNonce = bytesToHex(new Uint8Array(digest));

  return { rawNonce, hashedNonce };
}

export function isGoogleIdentityAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof crypto !== 'undefined' &&
    Boolean(crypto.subtle) &&
    typeof crypto.getRandomValues === 'function'
  );
}

export function loadGoogleIdentityScript(): Promise<GoogleAccountsId> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment.'));
  }

  const existing = window.google?.accounts?.id;
  if (existing) {
    return Promise.resolve(existing);
  }

  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<GoogleAccountsId>((resolve, reject) => {
    let settled = false;
    const finishOk = (api: GoogleAccountsId) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resolve(api);
    };
    const finishErr = (err: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      gisLoadPromise = null;
      reject(err);
    };

    const timeoutId = window.setTimeout(() => {
      finishErr(new Error('Google Identity Services script load timed out.'));
    }, GIS_LOAD_TIMEOUT_MS);

    let script = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_URL}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = GIS_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => {
      const api = window.google?.accounts?.id;
      if (api) {
        finishOk(api);
      } else {
        finishErr(new Error('Google Identity Services initialized without accounts.id API.'));
      }
    };

    const handleError = () => {
      finishErr(new Error('Failed to load Google Identity Services script.'));
    };

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });

    // Handle race where script already loaded before listeners attached
    const immediate = window.google?.accounts?.id;
    if (immediate) {
      finishOk(immediate);
    }
  });

  return gisLoadPromise;
}
