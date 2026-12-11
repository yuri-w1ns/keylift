import '@fontsource-variable/google-sans-flex';
import '@fontsource-variable/jetbrains-mono';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/tokens.css';
import '../styles/global.css';
import '../styles/keyboard.css';
import { Landing } from './Landing';
import './landing.css';

// Supabase sends OAuth / magic-link users back to the site origin.
// The trainer now lives at /app, so forward any auth callback there untouched.
const { search, hash } = window.location;
const isAuthCallback =
  /[?&](code|error_description)=/.test(search) || /access_token=|error_description=/.test(hash);

if (isAuthCallback) {
  window.location.replace(`/app${search}${hash}`);
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Landing />
    </StrictMode>
  );
}
