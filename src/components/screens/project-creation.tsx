import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/pp/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/pp/card";
import { Input } from "@/components/pp/input";
import { Label } from "@/components/pp/label";
import { Textarea } from "@/components/pp/textarea";
import { ApiError, api, type Project } from "@/lib/api";
import { rupeesToPaise } from "@/lib/money";

type MilestoneDraft = {
  key: number;
  title: string;
  description: string;
  amount: string;
  dueAt: string;
};

export function ProjectCreationPage() {
  const navigate = useNavigate();
  const errorSummary = useRef<HTMLDivElement>(null);
  const nextKey = useRef(2);
  const [milestones, setMilestones] = useState<MilestoneDraft[]>([
    { key: 1, title: "", description: "", amount: "", dueAt: "" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function updateMilestone(key: number, patch: Partial<MilestoneDraft>) {
    setMilestones((current) =>
      current.map((milestone) =>
        milestone.key === key ? { ...milestone, ...patch } : milestone,
      ),
    );
  }

  function showError(message: string) {
    setError(message);
    requestAnimationFrame(() => errorSummary.current?.focus());
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const totalPaise = rupeesToPaise(String(form.get("totalAmount") ?? ""));
    const amountValues = milestones.map((milestone) => rupeesToPaise(milestone.amount));

    const validAmounts = amountValues.filter((amount): amount is string => amount !== null);
    if (
      !totalPaise ||
      BigInt(totalPaise) <= 0n ||
      validAmounts.length !== amountValues.length ||
      validAmounts.some((amount) => BigInt(amount) <= 0n)
    ) {
      showError("Enter valid INR amounts with up to two decimal places.");
      return;
    }

    const milestoneTotal = validAmounts.reduce(
      (sum, amount) => sum + BigInt(amount),
      0n,
    );
    if (milestoneTotal !== BigInt(totalPaise)) {
      showError("Milestone amounts must add up exactly to the project total.");
      return;
    }

    setPending(true);
    try {
      const { project } = await api<{ project: Project }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          title: String(form.get("title") ?? "").trim(),
          description: String(form.get("description") ?? "").trim() || undefined,
          freelancerEmail: String(form.get("freelancerEmail") ?? "").trim(),
          totalAmountPaise: totalPaise,
          milestones: milestones.map((milestone, index) => ({
            title: milestone.title.trim(),
            description: milestone.description.trim() || undefined,
            amountPaise: validAmounts[index],
            dueAt: milestone.dueAt
              ? new Date(`${milestone.dueAt}T00:00:00.000Z`).toISOString()
              : undefined,
          })),
        }),
      });
      toast.success("Project created");
      navigate({ to: "/projects/$projectId", params: { projectId: project.id } });
    } catch (cause) {
      showError(
        cause instanceof ApiError
          ? cause.message
          : "We couldn’t create the project. Check your connection and try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-7">
      <Link
        className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-accent"
        to="/dashboard"
      >
        <ArrowLeft aria-hidden />
        Back to projects
      </Link>
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">01 / New project</p>
        <h1 className="font-serif text-5xl leading-[0.98] tracking-tight">Set the work up clearly.</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Add the freelancer and split the work into milestones. The client funds
          the full project before work starts.
        </p>
      </header>

      <form className="flex flex-col gap-5" onSubmit={onSubmit}>
        {error ? (
          <div
            ref={errorSummary}
            tabIndex={-1}
            role="alert"
            aria-labelledby="create-project-error-title"
            className="rounded-sm border border-danger/60 bg-danger/10 p-4"
          >
            <h2 id="create-project-error-title" className="text-sm font-semibold">
              Couldn’t create this project
            </h2>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-2xl">Project details</CardTitle>
            <CardDescription>Choose a clear name and the freelancer’s account email.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="title">Project name</Label>
              <Input id="title" name="title" required maxLength={200} placeholder="Brand identity refresh" />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="description">Description <span className="text-muted-foreground">(optional)</span></Label>
              <Textarea id="description" name="description" maxLength={5000} rows={3} placeholder="What does done look like?" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="freelancerEmail">Freelancer email</Label>
              <Input id="freelancerEmail" name="freelancerEmail" type="email" autoComplete="email" required maxLength={255} placeholder="name@example.com" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="totalAmount">Total project budget (INR)</Label>
              <Input id="totalAmount" name="totalAmount" inputMode="decimal" required placeholder="25000.00" />
              <p className="text-xs text-muted-foreground">Enter rupees; amounts are stored as integer paise.</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="font-serif text-2xl">Milestones</CardTitle>
                <CardDescription>Each milestone amount must add up to the project budget.</CardDescription>
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={milestones.length >= 50}
                onClick={() =>
                  setMilestones((current) => [
                    ...current,
                    {
                      key: nextKey.current++,
                      title: "",
                      description: "",
                      amount: "",
                      dueAt: "",
                    },
                  ])
                }
              >
                <Plus aria-hidden />
                {milestones.length >= 50 ? "Maximum reached" : "Add milestone"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {milestones.map((milestone, index) => (
              <fieldset key={milestone.key} className="grid gap-3 rounded-sm border border-border bg-background/60 p-4 sm:grid-cols-2">
                <legend className="px-1 font-mono text-xs uppercase tracking-[0.12em] text-accent">Milestone {String(index + 1).padStart(2, "0")}</legend>
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`milestone-title-${milestone.key}`}>Name</Label>
                  <Input
                    id={`milestone-title-${milestone.key}`}
                    value={milestone.title}
                    onChange={(event) => updateMilestone(milestone.key, { title: event.target.value })}
                    required
                    maxLength={200}
                    placeholder="First draft"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`milestone-amount-${milestone.key}`}>Amount (INR)</Label>
                  <Input
                    id={`milestone-amount-${milestone.key}`}
                    value={milestone.amount}
                    onChange={(event) => updateMilestone(milestone.key, { amount: event.target.value })}
                    inputMode="decimal"
                    required
                    placeholder="10000.00"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`milestone-description-${milestone.key}`}>Deliverable <span className="text-muted-foreground">(optional)</span></Label>
                  <Input
                    id={`milestone-description-${milestone.key}`}
                    value={milestone.description}
                    onChange={(event) => updateMilestone(milestone.key, { description: event.target.value })}
                    maxLength={2000}
                    placeholder="What will be delivered?"
                  />
                </div>
                <div className="flex items-end gap-3">
                  <div className="flex flex-1 flex-col gap-2">
                    <Label htmlFor={`milestone-due-${milestone.key}`}>Target date <span className="text-muted-foreground">(optional)</span></Label>
                    <Input
                      id={`milestone-due-${milestone.key}`}
                      type="date"
                      value={milestone.dueAt}
                      onChange={(event) => updateMilestone(milestone.key, { dueAt: event.target.value })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={milestones.length === 1}
                    aria-label={`Remove milestone ${index + 1}`}
                    onClick={() => setMilestones((current) => current.filter((item) => item.key !== milestone.key))}
                  >
                    <Trash aria-hidden />
                  </Button>
                </div>
              </fieldset>
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button type="button" variant="ghost" onClick={() => navigate({ to: "/dashboard" })}>Cancel</Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Creating project…" : "Create project"}
          </Button>
        </div>
      </form>
    </div>
  );
}
