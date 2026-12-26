# Dependencies

This file records every dependency added to the project with its version and justification.

## Root Workspace Dependencies

| Package                            | Version | Reason                                                                                       |
| ---------------------------------- | ------- | -------------------------------------------------------------------------------------------- |
| `typescript`                       | 5.9.3   | TypeScript compiler for strict type checking (TS 7.x not yet supported by typescript-eslint) |
| `eslint`                           | 10.17.0 | Linting for JavaScript/TypeScript                                                            |
| `prettier`                         | 3.10.3  | Code formatting                                                                              |
| `@typescript-eslint/eslint-plugin` | 8.76.0  | TypeScript-specific ESLint rules                                                             |
| `@typescript-eslint/parser`        | 8.76.0  | TypeScript parser for ESLint                                                                 |
| `eslint-plugin-react-hooks`        | 7.1.1   | React hooks linting rules                                                                    |
| `eslint-plugin-tailwindcss`        | 4.4.0   | Tailwind CSS linting                                                                         |
| `vitest`                           | 5.1.2   | Unit test runner                                                                             |
| `@vitest/coverage-v8`              | 5.1.2   | Code coverage for Vitest                                                                     |
| `@playwright/test`                 | 1.66.1  | E2E testing                                                                                  |
| `fast-check`                       | 5.0.1   | Property-based testing for unit tests                                                        |

## packages/core Dependencies

| Package   | Version | Reason                                                                            |
| --------- | ------- | --------------------------------------------------------------------------------- |
| `valibot` | 1.6.0   | Schema validation for data models (smaller unpacked size: ~1.9 MB vs zod ~6.1 MB) |

## packages/engine Dependencies

| Package               | Version     | Reason                                                          |
| --------------------- | ----------- | --------------------------------------------------------------- |
| `@valo-sens-lab/core` | workspace:* | Core math, formulas, metrics, PRNG (internal workspace package) |

## apps/desktop Dependencies

| Package                        | Version     | Reason                                                                  |
| ------------------------------ | ----------- | ----------------------------------------------------------------------- |
| `react`                        | 19.3.1      | UI framework                                                            |
| `react-dom`                    | 19.3.1      | React DOM renderer                                                      |
| `react-router-dom`             | 7.18.8      | Client-side routing (HashRouter)                                        |
| `zustand`                      | 5.1.0       | Lightweight state management                                            |
| `vite`                         | 8.4.4       | Build tool and dev server                                               |
| `@vitejs/plugin-react`         | 6.3.1       | Vite plugin for React                                                   |
| `typescript`                   | 5.9.3       | TypeScript compiler (TS 7.x not yet supported by typescript-eslint)     |
| `@types/react`                 | 19.3.4      | React type definitions                                                  |
| `@types/react-dom`             | 19.3.0      | React DOM type definitions                                              |
| `@types/node`                  | 26.6.12     | Node.js type definitions                                                |
| `tailwindcss`                  | 4.3.5       | Utility-first CSS framework                                             |
| `@tailwindcss/vite`            | 4.3.5       | Vite plugin for Tailwind CSS v4                                         |
| `postcss`                      | 8.5.35      | CSS post-processor (required by Tailwind)                               |
| `autoprefixer`                 | 10.7.1      | Vendor prefix automation (required by Tailwind)                         |
| `@tauri-apps/api`              | 2.13.0      | Tauri JavaScript API for the desktop shell                              |
| `@tauri-apps/cli`              | 2.13.1      | Tauri CLI for desktop dev and build                                     |
| `@tauri-apps/plugin-sql`       | 2.7.0       | Tauri SQL plugin JavaScript guest bindings (SQLite via Rust plugin)     |
| `@valo-sens-lab/core`          | workspace:* | Pure core library (formulas: eDPI, cmPer360; reused by data layer)      |
| `@valo-sens-lab/engine`        | workspace:* | Pure aim engine: session state machine + Gridshot mode (arena runner)   |
| `@fontsource/rajdhani`         | 5.3.1       | Locally bundled heading & tabular-stat font (offline CSP safe)          |
| `@fontsource/inter`            | 6.0.0       | Locally bundled sans-serif body font (offline CSP safe)                 |
| `gsap`                         | 3.15.1      | Signature slash reveal, scroll-linked slides, and pinned showcase       |
| `valibot`                      | 1.6.0       | Schema validation for DB rows and import/export JSON (smaller than zod) |
| `@supabase/supabase-js`        | 2.121.0     | Supabase Auth client (PKCE OAuth + persistent sessions)                 |
| `@tauri-apps/plugin-deep-link` | 2.6.3       | Handles `fpsapp://auth/callback` deep-link callbacks                    |
| `@tauri-apps/plugin-opener`    | 2.7.3       | Opens OAuth URLs in the system browser                                  |

## Development Dependencies (Root)

| Package                       | Version | Reason                                           |
| ----------------------------- | ------- | ------------------------------------------------ |
| `@eslint/js`                  | 10.0.1  | ESLint core rules (required by ESLint 10+)       |
| `typescript-eslint`           | 8.76.0  | TypeScript ESLint integration (flat config)      |
| `eslint-config-prettier`      | 10.2.0  | Disable ESLint rules that conflict with Prettier |
| `prettier-plugin-tailwindcss` | ^0.8.1  | Prettier plugin for Tailwind CSS class sorting   |
| `pnpm`                        | 12.30.1 | Package manager (recorded here for reference)    |

## apps/desktop Additional Dependencies

| Package                     | Version | Reason                                                                                     |
| --------------------------- | ------- | ------------------------------------------------------------------------------------------ |
| `esbuild`                   | 0.28.2  | Required by Vite 8.x for esbuild transformer (deprecated but needed for @tailwindcss/vite) |
| `@testing-library/react`    | 16.3.3  | React testing utilities                                                                    |
| `@testing-library/jest-dom` | 8.0.0   | Jest DOM matchers for testing (includes types)                                             |
| `jsdom`                     | 31.3.0  | DOM implementation for Node.js testing                                                     |
| `@types/jsdom`              | 21.1.7  | Type definitions for jsdom                                                                 |
| `vitest`                    | 5.1.2   | Unit/component test runner (also declared at root)                                         |

## apps/desktop/src-tauri Rust Dependencies

| Crate                          | Version | Reason                                                                                   |
| ------------------------------ | ------- | ---------------------------------------------------------------------------------------- |
| `tauri`                        | 2.13.1  | Tauri 2 framework for desktop app shell (matches @tauri-apps/cli 2.13.1)                 |
| `@tauri-apps/plugin-sql`       | 2.7.0   | Tauri SQL Rust plugin with `sqlite` feature (matches @tauri-apps/plugin-sql 2.7.0)       |
| `tauri-plugin-single-instance` | 2.x     | Routes Windows `fpsapp://` OAuth callbacks to the existing running app window            |
| `tauri-plugin-deep-link`       | 2.6.3   | Handles `fpsapp://auth/callback` OAuth deep links (matches @tauri-apps/plugin-deep-link) |
| `tauri-plugin-opener`          | 2.7.3   | Opens Supabase OAuth URLs in the system browser (matches @tauri-apps/plugin-opener)      |
| `tauri-build`                  | 2.8.1   | Build-time code generation for Tauri 2                                                   |
| `serde`                        | 1.0.230 | Serialization framework (with derive feature)                                            |
| `serde_json`                   | 1.0.157 | JSON serialization support                                                               |

## Stage 2 Workspace Packages (Zero External Runtime Dependencies)

| Package                          | Version | Reason                                                                                           |
| -------------------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| `@valo-sens-lab/metric-registry` | 0.1.0   | Internal pure package: tracker metric registry, derived calculators, and coach facts (zero deps) |
| `@valo-sens-lab/riot-adapter`    | 0.1.0   | Internal pure package: `RiotAdapter` interface, `MockRiotAdapter`, `RealRiotAdapter` stubs, sync |

_(Both reuse workspace root devDependencies: `typescript 5.9.3`, `vitest 5.1.2`.)_

## apps/backend Dependencies (Stage 2)

| Package     | Version | License | Reason                                                                 |
| ----------- | ------- | ------- | ---------------------------------------------------------------------- |
| `fastify`   | 5.12.10 | MIT     | HTTP server, structured Pino logging, and `inject()` integration tests |
| `pg`        | 8.23.1  | MIT     | PostgreSQL client pool                                                 |
| `valibot`   | 1.6.0   | MIT     | Request and environment schema validation (reused from lockfile)       |
| `@types/pg` | 8.23.1  | MIT     | TypeScript type definitions for `pg` (devDependency)                   |

_(Also reuses workspace devDependencies: `@types/node 26.6.12`, `typescript 5.9.3`, `vitest 5.1.2`.)_
