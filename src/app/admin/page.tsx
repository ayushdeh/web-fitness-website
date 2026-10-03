import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { adminLogoutAction } from "@/app/actions";
import { Console, type ConnectionView, type SuspectHour } from "@/components/admin/Console";
import { LoginForm } from "@/components/admin/forms";
import { SetupChecklist } from "@/components/admin/Setup";
import type { SetupFlags } from "@/components/admin/types";
import { Button } from "@/components/kit/ui";
import { getDataset, getSeason } from "@/lib/data";
import { googleConfigured } from "@/lib/google-health";
import { adminConfigured, isAdmin } from "@/lib/session";
import { hasDatabase, listChanges, listConnections, listSuspectBuckets, type StepChange } from "@/lib/store";
import { whoopConfigured } from "@/lib/whoop";

export const metadata: Metadata = {
  title: "Organiser",
  robots: { index: false, follow: false },
};

function Header({ sub, action }: { sub: string; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <p className="label mb-2 text-text-2">Organiser</p>
        <h1 className="display title-xl">Operator menu</h1>
        <p className="mt-2 max-w-[52ch] font-extrabold leading-snug">{sub}</p>
      </div>
      {action}
    </header>
  );
}

export default async function AdminPage() {
  const setup: SetupFlags = {
    database: hasDatabase(),
    adminSecret: adminConfigured(),
    // Presence only; the value is never read into the page.
    cronSecret: Boolean(process.env.CRON_SECRET),
    google: googleConfigured(),
    whoop: whoopConfigured(),
  };

  // (a) Not configured yet: nothing here can work, so show what is missing.
  if (!setup.database || !setup.adminSecret) {
    return (
      <section className="section">
        <div className="wrap">
          <div className="stack mx-auto max-w-[760px] !gap-6">
            <Header sub="Players, corrections and checks live here. A few settings are needed on the server first." />
            {!setup.database && (
              <div className="plate pad flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="chip face-fire">Sample data</span>
                <p className="min-w-0 flex-1 basis-[220px] font-extrabold leading-snug">The site is running on sample data. The steps are made up and nothing typed here is saved until a database is attached.</p>
              </div>
            )}
            {setup.database && !setup.adminSecret && (
              <div className="plate pad">
                <p className="font-extrabold leading-snug">The database is attached, but there is no organiser secret yet, so nobody can sign in to this page.</p>
              </div>
            )}
            <div>
              <h2 className="label mb-3 text-text-2">Setup checklist</h2>
              <SetupChecklist setup={setup} />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // (b) Configured, but this browser has not proved it is the organiser.
  if (!(await isAdmin())) {
    return (
      <section className="section">
        <div className="wrap">
          <div className="stack mx-auto max-w-[480px] !gap-6">
            <Header sub="Sign in with the organiser secret to manage players and corrections." />
            <div className="plate pad">
              <h2 className="sr-only">Sign in</h2>
              <LoginForm />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // (c) Signed in.
  const failed = () => null;
  const [season, dataset, changes, suspects, connections] = await Promise.all([
    getSeason(),
    getDataset(),
    listChanges(40).catch<StepChange[] | null>(failed),
    listSuspectBuckets().catch<SuspectHour[] | null>(failed),
    // The token column stays on the server: only the fields the page shows are copied out.
    Promise.all([listConnections("google-health"), listConnections("whoop")])
      .then<ConnectionView[] | null>((lists) =>
        lists.flat().map(({ participantId, provider, connectedAt, lastSyncAt, lastError }) => ({ participantId, provider, connectedAt, lastSyncAt, lastError })),
      )
      .catch<ConnectionView[] | null>(failed),
  ]);

  return (
    <>
      <section className="section">
        <div className="wrap">
          <Header
            sub="Players, corrections and checks. Everything that touches a step count is written to the public ledger."
            action={
              <form action={adminLogoutAction} className="pl-1">
                <Button type="submit">
                  <LogOut size={16} strokeWidth={2.5} aria-hidden="true" />
                  Sign out
                </Button>
              </form>
            }
          />
        </div>
      </section>
      <Console season={season} entries={dataset.days} changes={changes} suspects={suspects} connections={connections} setup={setup} />
    </>
  );
}
