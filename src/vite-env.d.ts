/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public TensorPass site key (tpk_…), set in .env.local. Optional: AI Wallet works without it. */
  readonly VITE_TENSORPASS_SITE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
