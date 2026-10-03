import { Check, Minus, X } from "lucide-react";
import type { ReactNode } from "react";

import type { SetupFlags } from "./types";

/* What the server needs before the organiser tools work. Only presence is shown, never a value. */

interface Step {
  /** The flag that says this step is done. Null for a step the site cannot check. */
  flag: keyof SetupFlags | null;
  title: string;
  /** Short name for the compact status row. */
  short: string;
  optional?: boolean;
  text: ReactNode;
}

function Env({ children }: { children: string }) {
  return <code className="rounded-md border-2 border-line bg-well px-1.5 py-px text-[0.86em] font-extrabold">{children}</code>;
}

const STEPS: Step[] = [
  {
    flag: "database",
    title: "Attach Neon Postgres",
    short: "Database",
    text: (
      <>
        Add Neon from the Vercel Marketplace to this project. It sets <Env>DATABASE_URL</Env> for you, and the site creates its own tables on first use.
      </>
    ),
  },
  {
    flag: "adminSecret",
    title: "Set the organiser secret",
    short: "Organiser secret",
    text: (
      <>
        Add <Env>ADMIN_SECRET</Env>, twelve characters or more. It is the password for this page. It also signs every sign-in cookie and locks the Google and WHOOP tokens, so changing it later signs everyone out and disconnects every linked account.
      </>
    ),
  },
  {
    flag: "cronSecret",
    title: "Set the cron secret",
    short: "Cron secret",
    text: (
      <>
        Add <Env>CRON_SECRET</Env>, any long random string. Vercel sends it with the nightly job that re-reads late watch uploads.
      </>
    ),
  },
  {
    flag: "google",
    title: "Add Google Health keys",
    short: "Google Health",
    optional: true,
    text: (
      <>
        Optional. With <Env>GOOGLE_CLIENT_ID</Env> and <Env>GOOGLE_CLIENT_SECRET</Env> the server pulls steps for Fitbit, Pixel Watch and Google Health users by itself.
      </>
    ),
  },
  {
    flag: "whoop",
    title: "Add WHOOP keys",
    short: "WHOOP",
    optional: true,
    text: (
      <>
        Optional. With <Env>WHOOP_CLIENT_ID</Env> and <Env>WHOOP_CLIENT_SECRET</Env> from a WHOOP developer app, the server pulls the band&apos;s own step count for WHOOP wearers. The app&apos;s redirect URL ends in{" "}
        <Env>/api/whoop/callback</Env> and it needs the <Env>read:cycles</Env> and <Env>offline</Env> scopes.
      </>
    ),
  },
  {
    flag: null,
    title: "Redeploy",
    short: "Redeploy",
    text: <>New settings only load on a fresh deployment. Redeploy, then come back to this page to sign in and add your players.</>,
  },
];

/** Present, missing, or (for optional settings) simply not set. Icon and word, never colour alone. */
function StatusChip({ present, optional }: { present: boolean; optional?: boolean }) {
  if (present) {
    return (
      <span className="chip face-go shrink-0">
        <Check size={12} strokeWidth={3.5} aria-hidden="true" />
        Present
      </span>
    );
  }
  if (optional) {
    return (
      <span className="chip shrink-0">
        <Minus size={12} strokeWidth={3.5} aria-hidden="true" />
        Not set
      </span>
    );
  }
  return (
    <span className="chip face-ko shrink-0">
      <X size={12} strokeWidth={3.5} aria-hidden="true" />
      Missing
    </span>
  );
}

/** The first-run checklist, in the order the steps are done. */
export function SetupChecklist({ setup }: { setup: SetupFlags }) {
  return (
    <ol className="plate overflow-hidden">
      {STEPS.map((step, i) => (
        <li key={step.title} className="flex gap-3 border-b-2 border-line px-[var(--card-pad)] py-4 last:border-b-0">
          <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-edge bg-well text-[18px]" aria-hidden="true">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              <h3 className="name">{step.title}</h3>
              {step.flag && <StatusChip present={setup[step.flag]} optional={step.optional} />}
            </div>
            <p className="caption mt-1.5 max-w-[62ch] !leading-[1.5]">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The same checks as one compact row, for the signed-in organiser. */
export function SetupStatus({ setup }: { setup: SetupFlags }) {
  return (
    <ul className="grid gap-[var(--card-gap)] sm:grid-cols-2 lg:grid-cols-3">
      {STEPS.filter((step) => step.flag).map((step) => (
        <li key={step.short} className="plate plate-sm flex items-center justify-between gap-2 px-3 py-2.5">
          <span className="min-w-0 truncate font-extrabold">{step.short}</span>
          <StatusChip present={setup[step.flag!]} optional={step.optional} />
        </li>
      ))}
    </ul>
  );
}
