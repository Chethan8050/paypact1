import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { ColdEmailCrowdHero } from "@/components/site/cold-email-crowd-hero";
import { joinWaitlistFn } from "@/lib/paypact/api.functions";

const appUrl = "";

const steps = [
  {
    n: "01",
    title: "Write the pact",
    text: "A client sets the total and splits it into milestones. The sum has to match before the project can be funded.",
  },
  {
    n: "02",
    title: "Fund the whole job",
    text: "Money moves through a payment link before any delivery is due. The freelancer can see that the project is funded.",
  },
  {
    n: "03",
    title: "Release one slice",
    text: "Approve the delivery, ask for a revision, or open a dispute. Silence for the review window releases that milestone.",
  },
];

const faqs = [
  {
    q: "When does the freelancer start?",
    a: "After the project is funded. Both sides can see the funding status and the milestone amounts before work is submitted.",
  },
  {
    q: "What if the delivery needs changes?",
    a: "The client can request a revision with a note, up to two rounds. The request and the resubmission stay on the project log.",
  },
  {
    q: "What if nobody responds?",
    a: "A submitted milestone releases automatically when the review window ends. The default window is seven days.",
  },
  {
    q: "Can either side stop the project?",
    a: "Yes. One party proposes a split for work already done. The other confirms the same amount. Released milestones stay released.",
  },
];

function DemoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const steps = [
    ["Write", "Set the project total and split the work into milestones."],
    ["Fund", "The client funds the full project before delivery starts."],
    ["Deliver", "The freelancer submits a link or file against a milestone."],
    ["Approve", "Approval releases that milestone and updates the shared ledger."],
  ];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="PayPact workflow" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="w-full max-w-xl rounded-sm border border-border bg-card p-6 shadow-lg sm:p-8">
        <div className="flex items-center justify-between">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-accent">Workflow · {step + 1}/4</p>
          <button type="button" className="grid size-11 place-items-center text-muted-foreground hover:text-foreground" onClick={onClose} aria-label="Close workflow">×</button>
        </div>
        <div className="mt-8">
          <p className="font-serif text-5xl italic text-accent">{steps[step]?.[0]}</p>
          <p className="mt-4 max-w-md text-lg text-muted-foreground">{steps[step]?.[1]}</p>
        </div>
        <div className="mt-10 grid grid-cols-4 gap-2" aria-label="Workflow progress">
          {steps.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Go to step ${index + 1}`}
              aria-current={step === index ? "step" : undefined}
              onClick={() => setStep(index)}
              className={index <= step ? "h-1 bg-accent" : "h-1 bg-border"}
            />
          ))}
        </div>
        <div className="mt-6 flex justify-between">
          <button type="button" disabled={step === 0} onClick={() => setStep((value) => value - 1)} className="min-h-11 px-2 text-sm text-muted-foreground disabled:opacity-40">Previous</button>
          {step < steps.length - 1 ? (
            <button type="button" onClick={() => setStep((value) => value + 1)} className="min-h-11 rounded-sm bg-accent px-5 text-sm font-medium text-accent-foreground">Next</button>
          ) : (
            <a href={`${appUrl}/signup`} className="inline-flex min-h-11 items-center rounded-sm bg-accent px-5 text-sm font-medium text-accent-foreground">Create account</a>
          )}
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const [role, setRole] = useState<"CLIENT" | "FREELANCER">("CLIENT");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  async function joinWaitlist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const trimmed = name.trim();
      const result = await joinWaitlistFn({ data: { email, role, ...(trimmed ? { name: trimmed } : {}) } });
      if (!result.ok) throw new Error(result.message);
      setMessage("You’re on the list. We’ll write when early access opens.");
      setEmail("");
      setName("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t submit the form.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground">
        Skip to content
      </a>

      <ColdEmailCrowdHero
        appUrl={appUrl}
        onShowDemo={() => setDemoOpen(true)}
      />

      <main>
        <section id="process" className="mx-auto max-w-7xl px-5 py-24 lg:px-8">
          <div className="flex items-end justify-between gap-6 border-b border-border pb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-accent">The process</p>
              <h2 className="mt-4 max-w-xl text-4xl leading-tight tracking-tight sm:text-5xl">Three moves. No chase.</h2>
            </div>
            <p className="hidden max-w-xs text-sm leading-relaxed text-muted-foreground sm:block">
              The project, the funding, and every review live in one log both people can open.
            </p>
          </div>
          <ol className="mt-8 grid gap-px overflow-hidden rounded-sm border border-border bg-border md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.n} className="group min-h-72 bg-card p-7 transition-colors hover:bg-muted sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-4xl italic text-accent">{step.n}</span>
                  <span className="h-px w-12 bg-border transition-colors group-hover:bg-accent" />
                </div>
                <h3 className="mt-16 text-2xl tracking-tight">{step.title}</h3>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="sides" className="border-y border-border bg-card/30">
          <div className="mx-auto grid max-w-7xl md:grid-cols-2">
            <article className="border-b border-border px-5 py-16 md:border-b-0 md:border-r lg:px-8">
              <p className="text-xs uppercase tracking-[0.22em] text-accent">For clients</p>
              <h2 className="mt-5 max-w-sm text-4xl leading-tight tracking-tight">Approve what you can see.</h2>
              <ul className="mt-8 flex max-w-md flex-col gap-4 text-muted-foreground">
                <li>Milestone totals are checked against the project amount.</li>
                <li>A revision note is attached to the delivery, not lost in chat.</li>
                <li>A reject opens a dispute. It does not silently refund.</li>
              </ul>
              <a href={`${appUrl}/signup`} className="mt-10 inline-flex h-11 items-center gap-2 border-b border-accent text-sm text-accent">
                Start as a client
                <ArrowUpRight aria-hidden />
              </a>
            </article>
            <article className="px-5 py-16 lg:px-12">
              <p className="text-xs uppercase tracking-[0.22em] text-accent">For freelancers</p>
              <h2 className="mt-5 max-w-sm text-4xl leading-tight tracking-tight">See the money before the file.</h2>
              <ul className="mt-8 flex max-w-md flex-col gap-4 text-muted-foreground">
                <li>Submit a file or a link against a funded milestone.</li>
                <li>Two revision rounds, counted on the milestone.</li>
                <li>Payout goes to the bank details you add in the app.</li>
              </ul>
              <a href={`${appUrl}/signup`} className="mt-10 inline-flex h-11 items-center gap-2 border-b border-accent text-sm text-accent">
                Start as a freelancer
                <ArrowUpRight aria-hidden />
              </a>
            </article>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-px border-x border-border bg-border px-0 md:grid-cols-3">
          {[
            ["2%", "Kept on each release"],
            ["7 days", "Then the slice releases"],
            ["2 rounds", "Revisions, then a decision"],
          ].map(([figure, label]) => (
            <div key={figure} className="group bg-background px-5 py-14 transition-colors hover:bg-card">
              <p className="font-serif text-6xl italic tracking-tight text-accent">{figure}</p>
              <p className="mt-3 text-sm text-muted-foreground">{label}</p>
            </div>
          ))}
        </section>

        <section id="access" className="mx-auto grid max-w-7xl gap-12 px-5 py-24 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-accent">Early access</p>
            <h2 className="mt-5 max-w-md text-5xl leading-[0.95] tracking-tight">Get the first note.</h2>
            <p className="mt-6 max-w-md text-muted-foreground">
              Early access is a short list. Tell us which side of the project you are on.
            </p>
          </div>
          <form className="flex flex-col gap-5 rounded-sm border border-border bg-card p-6 sm:p-8" onSubmit={joinWaitlist}>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Role">
              {(["CLIENT", "FREELANCER"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={role === item}
                  className={
                    role === item
                      ? "h-12 rounded-sm bg-accent text-sm font-medium text-accent-foreground"
                      : "h-12 rounded-sm border border-border bg-background text-sm text-muted-foreground hover:border-accent"
                  }
                  onClick={() => setRole(item)}
                >
                  {item === "CLIENT" ? "Client" : "Freelancer"}
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-2 text-sm" htmlFor="waitlist-email">
              Email
              <input
                id="waitlist-email"
                required
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12 rounded-sm border border-border bg-background px-4 text-base outline-none transition-colors focus:border-accent"
              />
            </label>
            <label className="flex flex-col gap-2 text-sm" htmlFor="waitlist-name">
              Name, optional
              <input
                id="waitlist-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-12 rounded-sm border border-border bg-background px-4 text-base outline-none transition-colors focus:border-accent"
              />
            </label>
            {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
            {message ? <p className="text-sm text-accent" role="status">{message}</p> : null}
            <button type="submit" disabled={pending} className="mt-2 h-12 rounded-sm bg-foreground text-sm font-medium text-background transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-60">
              {pending ? "Saving…" : "Join the early access list"}
            </button>
          </form>
        </section>

        <section id="faq" className="border-t border-border">
          <div className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
            <p className="text-xs uppercase tracking-[0.22em] text-accent">Questions</p>
            <h2 className="mt-4 text-4xl tracking-tight">Clear before you start.</h2>
            <div className="mt-8 divide-y divide-border">
              {faqs.map((item) => (
                <details key={item.q} className="group py-2">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-base md:text-lg">
                    {item.q}
                    <span className="text-accent transition-transform group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="max-w-2xl pb-5 text-sm leading-relaxed text-muted-foreground md:ml-[41.666%]">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm text-muted-foreground">
          <p>Funded before work starts. Released per approved milestone.</p>
          <a href="#main">Back to top</a>
        </div>
      </footer>
      <DemoDialog open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}
