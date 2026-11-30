/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_DEV_LABS?: string;
  readonly VITE_DISABLE_DEV_LABS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
