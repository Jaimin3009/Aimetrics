/// <reference types="vite/client" />
/// <reference types="@tauri-apps/api" />

declare module '*.css' {
  const content: string;
  export default content;
}
