// The page's single AI Connect client. It finds AI Wallet (or a web account sign-in) and routes every chat to the
// visitor's own AI account. The site key is public, read from VITE_TENSORPASS_SITE_KEY in .env.local, and is never
// hard-coded here.

import { AiConnect } from '@tensorpass/aiconnect';

const rawKey = import.meta.env.VITE_TENSORPASS_SITE_KEY?.trim();

/** The configured site key, or undefined when .env.local does not set one. */
export const siteKey: string | undefined = rawKey ? rawKey : undefined;

/** True when the key looks like a TensorPass public site key (tpk_…). */
export const siteKeyLooksValid = siteKey === undefined || siteKey.startsWith('tpk_');

export const aiClient = new AiConnect({
  siteKey,
  // Web account sign-ins (OpenRouter, TensorPass plan) return to this small page instead of the whole app.
  signInCallback: '/callback.html',
});
