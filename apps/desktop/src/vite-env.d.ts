/// <reference types="vite/client" />
/// <reference types="@tauri-apps/api" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_TEST_INJECTOR?: string;
}

declare module '*.css' {
  const content: string;
  export default content;
}
