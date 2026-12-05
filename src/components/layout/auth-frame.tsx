import type { ReactNode } from "react";
import { Handshake } from "@phosphor-icons/react";


export function AuthFrame({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="pp-auth grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
      <aside className="pp-auth-hatch relative hidden flex-col justify-between overflow-hidden border-r border-border px-12 py-10 lg:flex">
        <a href="/" className="relative z-10 inline-flex items-center gap-3 text-sm font-semibold tracking-[0.08em]">
          <span className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
            <Handshake size={20} weight="bold" aria-hidden />
          </span>
          PayPact
        </a>
        <div className="relative z-10">
          <p className="text-xs uppercase tracking-[0.22em] text-accent">India · freelance projects</p>
          <p className="mt-5 max-w-xl font-serif text-[clamp(2.75rem,4.2vw,3.75rem)] leading-[0.98] tracking-[-0.04em]">
            Fund the work.
            <br />
            <em className="font-normal">Release by milestone.</em>
          </p>
        </div>
        <p className="relative z-10 text-sm text-muted-foreground">2% on each release · 2 revision rounds · 7-day review window</p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-12">
        <div className="flex items-center justify-between lg:justify-end">
          <a href="/" className="inline-flex items-center gap-2 text-sm font-semibold tracking-[0.08em] lg:hidden">
            <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-foreground">
              <Handshake size={17} weight="bold" aria-hidden />
            </span>
            PayPact
          </a>
          <div className="flex items-center gap-2">
            <a href="/" className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground">
              Back to site
            </a>
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <p className="pp-auth-title-sans text-xs font-medium uppercase tracking-[0.22em] text-accent">{kicker}</p>
          <h1 className="mt-3 font-serif text-5xl leading-[0.98] tracking-tight">{title}</h1>
          <div className="mt-8 rounded-sm border border-border bg-card p-5 sm:p-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
