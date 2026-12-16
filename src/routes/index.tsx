import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GENOVA — Jogo descontinuado" },
      { name: "description", content: "O GENOVA foi descontinuado em 16 de dezembro de 2026. Acesse o repositório do projeto no GitHub." },
      { property: "og:title", content: "GENOVA — Jogo descontinuado" },
      { property: "og:description", content: "O GENOVA foi descontinuado em 16 de dezembro de 2026. Acesse o repositório do projeto no GitHub." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="dark flex min-h-dvh items-center justify-center bg-background px-6 py-12 text-foreground">
      <section aria-labelledby="retirement-title" className="w-full max-w-lg rounded-3xl border border-border bg-card p-7 text-center shadow-xl sm:p-10">
        <p className="font-display text-xs font-bold uppercase tracking-[0.24em] text-muted-foreground">Aviso importante</p>
        <h1 id="retirement-title" className="mt-5 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">GENOVA descontinuado</h1>
        <p className="mt-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          O GENOVA foi descontinuado em 16 de dezembro de 2026. O jogo não está mais disponível nesta página.
        </p>
        <a
          href="https://github.com/leydivanedu-source/genovarb-app"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Acessar o repositório no GitHub
        </a>
      </section>
    </main>
  );
}
