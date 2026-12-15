/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_MODE: 'thesis' | 'full';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
