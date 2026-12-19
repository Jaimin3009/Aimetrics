function App() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      <main className="max-w-2xl text-center space-y-6">
        <header className="space-y-4">
          <h1 className="text-5xl font-bold tracking-tight">
            <span className="text-[var(--color-accent)]">Valo</span>
            <span className="text-[var(--color-text)]"> Sens </span>
            <span className="text-[var(--color-accent)]">Lab</span>
          </h1>
          <p className="text-xl text-[var(--color-muted)]">
            Offline-first aim trainer &amp; sensitivity lab
          </p>
        </header>

        <section className="text-[var(--color-muted)] space-y-3">
          <p>Stage 1: Offline Core — Scaffold Complete</p>
          <p className="text-sm">
            Pure core ({'@valo-sens-lab/core'}), Engine ({'@valo-sens-lab/engine'}), Desktop shell (React + Vite + Tailwind)
          </p>
        </section>

        <footer className="pt-8 text-sm text-[var(--color-muted)]">
          <p>No network access • No telemetry • MIT Licensed</p>
        </footer>
      </main>
    </div>
  );
}

export default App;