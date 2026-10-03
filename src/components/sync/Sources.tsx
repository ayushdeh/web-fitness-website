import { Activity, Ban, ChevronDown, HeartPulse, KeyRound, Smartphone, SquareTerminal, TriangleAlert, Watch, Webhook, Workflow, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { disconnectGoogleAction, disconnectWhoopAction } from "@/app/actions";
import { Reveal } from "@/components/kit/Reveal";
import { Button, IconCoin } from "@/components/kit/ui";
import { formatInr, timeAgo } from "@/lib/format";

import { CopyButton, KeyField } from "./Copy";
import { AUTOMATION_NAME, healthAutoExportLink, ingestUrl, istStamp, maskKey, suggestSource, type SourceId } from "./lib";
import { AnchorButton, CodeRow, N, Steps, Ui } from "./parts";

/** A server-pulled link as the player may see it. Never includes the token. */
interface LinkInfo {
  connectedAt: string;
  lastSyncAt: string | null;
  lastError: string | null;
}

interface SourcesProps {
  /** Public origin of this deployment, no trailing slash. */
  origin: string;
  /** The signed-in player's sync key, when this browser joined through their link. */
  secret: string | null;
  signedIn: boolean;
  /** The player's declared device, used to suggest a path. */
  device: string;
  /** Sample data: nothing can be connected. */
  demo: boolean;
  /** Google Health is configured on the server and there is a database to store the link in. */
  googleReady: boolean;
  /** The viewer's Google Health link, if they have one. */
  googleConnection: LinkInfo | null;
  /** WHOOP is configured on the server and there is a database to store the link in. */
  whoopReady: boolean;
  /** The viewer's WHOOP link, if they have one. */
  whoopConnection: LinkInfo | null;
  nowMs: number;
  /** A day to use in the script example, YYYY-MM-DD. */
  exampleDay: string;
}

interface SourceCardProps {
  icon: LucideIcon;
  name: string;
  /** Who this path is for, in plain words. */
  who: string;
  chips?: ReactNode;
  open: boolean;
  children: ReactNode;
}

/** One way of getting steps in: a summary row that opens into the honest details. */
function SourceCard({ icon, name, who, chips, open, children }: SourceCardProps) {
  return (
    <details className="plate group" open={open || undefined}>
      <summary className="grid cursor-pointer list-none grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 rounded-[17px] p-3 [&::-webkit-details-marker]:hidden">
        <span className="row-span-3">
          <IconCoin icon={icon} tone="card" size={36} />
        </span>
        <h3 className="name col-start-2">{name}</h3>
        <ChevronDown size={20} strokeWidth={2.75} className="col-start-3 row-start-1 mt-0.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
        <span className="caption col-start-2 block">{who}</span>
        {chips && <span className="col-start-2 mt-1.5 flex flex-wrap gap-1.5">{chips}</span>}
      </summary>
      <div className="stack border-t-2 border-line p-[var(--card-pad)]">{children}</div>
    </details>
  );
}

/** A plain warning inside a card: a fire chip and one or two sentences. */
function HeadsUp({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="chip face-fire mt-0.5 shrink-0">
        <TriangleAlert size={12} strokeWidth={3} aria-hidden="true" />
        Heads up
      </span>
      <p className="min-w-0 font-extrabold leading-snug">{children}</p>
    </div>
  );
}

/** A link the server pulls from, once made: when, how fresh, what went wrong, and the ways out. */
function LinkWell({ link, provider, nowMs, reconnect, disconnect }: { link: LinkInfo; provider: string; nowMs: number; reconnect: ReactNode; disconnect: () => Promise<void> }) {
  return (
    <div className="well stack p-3 text-text">
      <dl className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <dt className="label text-text-2">Connected</dt>
          <dd className="num num-sm mt-1">{istStamp(link.connectedAt)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="label text-text-2">Last sync</dt>
          <dd className="num num-sm mt-1">{link.lastSyncAt ? timeAgo(link.lastSyncAt, nowMs) : "Not yet"}</dd>
        </div>
      </dl>
      {link.lastError && (
        <div className="flex flex-col items-start gap-1.5">
          <span className="chip face-ko">Last sync failed</span>
          <p className="caption [overflow-wrap:anywhere]">
            {provider} said: {link.lastError}
          </p>
        </div>
      )}
      {link.lastError && reconnect}
      <div className="flex flex-wrap items-center gap-3 pl-1 pt-1">
        <form action={disconnect}>
          <Button type="submit" size="sm">
            Disconnect
          </Button>
        </form>
      </div>
    </div>
  );
}

/** A link's state at a glance, for the card's summary row. */
function LinkChip({ link, ready }: { link: LinkInfo | null; ready: boolean }) {
  if (link) return <span className={`chip ${link.lastError ? "face-ko" : "face-go"}`}>{link.lastError ? "Sync failing" : "Connected"}</span>;
  return <span className="chip">{ready ? "Not connected" : "Not set up"}</span>;
}

/**
 * WHOOP's terms ask for a member's clear yes before their data is shown to anyone else, so the
 * Connect button sits behind a box to tick. The connect route refuses to start without it.
 */
function WhoopConsent({ label }: { label: string }) {
  return (
    <form action="/api/whoop/connect" method="get" className="stack">
      <label className="flex cursor-pointer items-start gap-3 font-extrabold leading-snug">
        <input type="checkbox" name="consent" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-arcade" />
        <span>Show my WHOOP step counts on this site (the leaderboard, the race and my profile), where anyone with the site&apos;s address can see them.</span>
      </label>
      <div className="pl-1 pt-1">
        <Button type="submit" tone="arcade" block>
          {label}
        </Button>
      </div>
    </form>
  );
}

/** "Connect your phone": every supported way of getting steps in, and what each one really does. */
export function Sources({ origin, secret, signedIn, device, demo, googleReady, googleConnection, whoopReady, whoopConnection, nowMs, exampleDay }: SourcesProps) {
  const url = ingestUrl(origin);
  const keyShown = secret ? maskKey(secret) : "YOUR_KEY";
  const keyReal = secret ?? "YOUR_KEY";
  const suggested = suggestSource(device);
  const openId: SourceId | null = whoopConnection ? "whoop" : googleConnection ? "google" : suggested;
  const suggestedChip = (id: SourceId) => (suggested === id ? <span className="chip face-frost">Suggested for you</span> : null);
  const whatsAppAutomation = (runs: ReactNode) => (
    <>
      iPhones cannot read Health data while locked. So in the Shortcuts app add a personal automation: <Ui>When WhatsApp is opened</Ui> &gt; {runs} &gt; <Ui>Run Immediately</Ui>.
    </>
  );

  const curlShown = `curl -X POST ${url} \\\n  -H "Authorization: Bearer ${keyShown}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"date":"${exampleDay}","steps":12345}'`;
  const curlReal = `curl -X POST ${url} -H "Authorization: Bearer ${keyReal}" -H "Content-Type: application/json" -d '{"date":"${exampleDay}","steps":12345}'`;

  const cards: { id: SourceId; card: ReactNode }[] = [
    {
      id: "google",
      card: (
        <SourceCard
          icon={HeartPulse}
          name="Google Health"
          who="Android, Fitbit, Pixel Watch, or phone-only tracking"
          open={openId === "google"}
          chips={
            <>
              <LinkChip link={googleConnection} ready={googleReady} />
              <span className="chip">No key needed</span>
              {suggestedChip("google")}
            </>
          }
        >
          <p>The server pulls your daily step totals from your Google account. Your phone never posts anything and there is no key to copy.</p>
          <Steps
            items={[
              <>Install the Google Health app (the former Fitbit app) and sign in.</>,
              <>
                Pick your tracker there. Fitbit and Pixel Watch need nothing more. No wearable: <Ui>Connections &gt; Devices &gt; Phone</Ui>. Samsung, Garmin, Xiaomi or Amazfit: turn on Health Connect sharing in that brand&apos;s app, then in Google Health go to{" "}
                <Ui>Connections &gt; Partner apps</Ui>.
              </>,
              <>
                Tap <Ui>Connect Google Health</Ui> below and allow read-only access to your activity data.
              </>,
            ]}
          />

          {googleConnection ? (
            <LinkWell
              link={googleConnection}
              provider="Google"
              nowMs={nowMs}
              disconnect={disconnectGoogleAction}
              reconnect={
                googleReady && (
                  <div className="pl-1">
                    <AnchorButton href="/api/google/connect" tone="arcade" size="sm">
                      Connect again
                    </AnchorButton>
                  </div>
                )
              }
            />
          ) : googleReady && signedIn ? (
            <div className="pl-1 pt-1">
              <AnchorButton href="/api/google/connect" tone="arcade" block>
                Connect Google Health
              </AnchorButton>
            </div>
          ) : (
            <p className="well p-3 font-extrabold leading-snug text-text">
              {!googleReady ? "The organiser has not set this up yet. Until then, use another path or type your steps in." : "Open your personal join link first. The Connect button appears here once this browser knows who you are."}
            </p>
          )}

          <p className="caption">
            Open the Google Health app once a day so it uploads. The server re-reads your account whenever somebody opens this site (at most every <N>45</N> minutes) and twice a night, so opening the site is how you fetch your latest count.
          </p>
        </SourceCard>
      ),
    },
    {
      id: "whoop",
      card: (
        <SourceCard
          icon={Activity}
          name="WHOOP"
          who="The band's own step count, read from your WHOOP account"
          open={openId === "whoop"}
          chips={
            <>
              <LinkChip link={whoopConnection} ready={whoopReady} />
              <span className="chip">No key needed</span>
              {suggestedChip("whoop")}
            </>
          }
        >
          <p>The server reads your step count from WHOOP. Nothing runs on your phone and there is no key to copy.</p>
          <Steps
            items={[
              <>Wear the band and let the WHOOP app sync it as usual.</>,
              <>Tick the box below to agree that your WHOOP steps are shown on this site.</>,
              <>
                Tap <Ui>Connect WHOOP</Ui>, sign in to WHOOP and allow access to your cycles.
              </>,
              <>Turn off any other step automation on your phone, such as Health Auto Export. Two sources would fight over the same day.</>,
            ]}
          />

          {whoopConnection ? (
            <LinkWell
              link={whoopConnection}
              provider="WHOOP"
              nowMs={nowMs}
              disconnect={disconnectWhoopAction}
              reconnect={whoopReady && <WhoopConsent label="Connect again" />}
            />
          ) : whoopReady && signedIn ? (
            <WhoopConsent label="Connect WHOOP" />
          ) : (
            <p className="well p-3 font-extrabold leading-snug text-text">
              {!whoopReady ? "The organiser has not set this up yet. Until then, use another path or type your steps in." : "Open your personal join link first. The Connect button appears here once this browser knows who you are."}
            </p>
          )}

          <p className="caption">
            WHOOP counts steps from falling asleep to falling asleep, not midnight to midnight. A day here is the day in the WHOOP app, so steps after midnight but before bed count for the day before.
          </p>
          <p className="caption">
            The server re-reads your account whenever somebody opens this site (at most every <N>45</N> minutes) and twice a night. Disconnecting also withdraws the site&apos;s access on WHOOP&apos;s side.
          </p>
        </SourceCard>
      ),
    },
    {
      id: "iphone-auto",
      card: (
        <SourceCard
          icon={Smartphone}
          name="iPhone, automatic"
          who="The Health Auto Export app, reading Apple Health"
          open={openId === "iphone-auto"}
          chips={
            <>
              <span className="chip">Paid app</span>
              {suggestedChip("iphone-auto")}
            </>
          }
        >
          <p>The app posts your hourly step counts from Apple Health to this site, signed with your key.</p>
          <p className="caption">
            Automations need the app&apos;s Premium: about <N>{formatInr(199)}</N> a month or <N>{formatInr(699)}</N> a year, with a <N>7</N>-day trial.
          </p>
          <Steps
            items={[
              <>
                Install <Ui>Health Auto Export - JSON+CSV</Ui> from the App Store and start Premium or the trial.
              </>,
              <>
                On your iPhone, tap each button. It opens the app with the automation already filled in. Live keeps today up to date every hour. Backfill resends the previous <N>7</N> days.
                {secret ? (
                  <div className="mt-3 flex flex-col gap-3 pl-1 pt-1">
                    <AnchorButton href={healthAutoExportLink(origin, secret, "live")} tone="arcade" block>
                      Add the Live automation
                    </AnchorButton>
                    <AnchorButton href={healthAutoExportLink(origin, secret, "backfill")} block>
                      Add the Backfill automation
                    </AnchorButton>
                  </div>
                ) : (
                  <div className="well mt-2 p-3 font-extrabold leading-snug text-text">The two set-up buttons appear here after you open your personal join link on this iPhone. They carry your key.</div>
                )}
              </>,
              <>When the app asks, grant Health access to Steps.</>,
              <>Turn on Background App Refresh for the app.</>,
              <>Add the app&apos;s Automations widget to your Home Screen.</>,
              whatsAppAutomation(
                <>
                  <Ui>Run Automation ({AUTOMATION_NAME.live})</Ui>
                </>,
              ),
              <>After the first run, compare yesterday&apos;s number on this site with the Health app.</>,
            ]}
          />
        </SourceCard>
      ),
    },
    {
      id: "iphone-shortcut",
      card: (
        <SourceCard
          icon={Workflow}
          name="iPhone, free"
          who="An iOS Shortcut you build once"
          open={openId === "iphone-shortcut"}
          chips={<span className="chip">Free</span>}
        >
          <p>
            A Shortcut reads the last few days of steps from Apple Health and posts the daily totals with your key.
          </p>
          <Steps
            items={[
              <>
                In the Shortcuts app, make a new shortcut and add <Ui>Find Health Samples</Ui>: Type is Steps, Start Date is in the last <N>4</N> days, Group by Day, sorted by Start Date (oldest first).
                <span className="caption mt-1 block">
                  Shortcuts counts &quot;the last <N>4</N> days&quot; from this exact time, so the oldest day it returns is only part of a day. The site leaves that first day out and keeps the full days after it.
                </span>
              </>,
              <>Build two text lists from the result, one line per day: the values, and the start dates formatted as ISO 8601.</>,
              <>
                Add <Ui>Get Contents of URL</Ui> with method POST, a JSON request body, and these three things:
                <CodeRow label="URL" display={url} />
                <CodeRow label="Header" display={`Authorization: Bearer ${keyShown}`} value={`Bearer ${keyReal}`} />
                <CodeRow label="JSON body" display={'{"values": <values list>, "dates": <dates list>}'} />
                <p className="caption mt-2">
                  The header is named <Ui>Authorization</Ui>; Copy gives you its value. In the body, <Ui>values</Ui> and <Ui>dates</Ui> are text fields holding your two lists.
                </p>
              </>,
              <>Run it once by hand to allow Health access.</>,
              whatsAppAutomation(<Ui>run this shortcut</Ui>),
              <>The next day, compare yesterday&apos;s number on this site with the Health app. If you wear an Apple Watch as well, they must match; if the site shows more, tell the organiser.</>,
            ]}
          />
        </SourceCard>
      ),
    },
    {
      id: "android-webhook",
      card: (
        <SourceCard
          icon={Webhook}
          name="Android without Google Health"
          who="The HC Webhook app, reading Health Connect"
          open={openId === "android-webhook"}
          chips={<span className="chip">Free</span>}
        >
          <p>
            HC Webhook is free and open source (package <code className="font-mono text-[13px]">com.hcwebhook.app</code>). It reads Health Connect and posts your steps to this site.
          </p>
          <Steps
            items={[
              <>Install HC Webhook and let it read Steps from Health Connect. Add Exercise if you want workouts in the feed.</>,
              <>
                Set the Webhook URL:
                <CodeRow label="Webhook URL" display={url} />
              </>,
              <>
                Add a custom header named <Ui>x-api-key</Ui> with your key as the value:
                <CodeRow label="x-api-key" display={keyShown} value={keyReal} />
              </>,
              <>
                Choose the data type Steps (and Exercise), and an interval of <N>30</N> to <N>60</N> minutes.
              </>,
              <>
                Leave Steps on its default <Ui>Daily</Ui> resolution. That sends Health Connect&apos;s own day total, which already removes double counting between your phone and your watch.
              </>,
              <>Exempt the app from battery optimisation, or Android will stop it running.</>,
              <>The next day, compare yesterday&apos;s number on this site with your watch or phone app.</>,
            ]}
          />
          <HeadsUp>
            It only looks back <N>48</N> hours on each sync. If your phone does not sync for two days, those days need the organiser.
          </HeadsUp>
        </SourceCard>
      ),
    },
    {
      id: "garmin",
      card: (
        <SourceCard icon={Watch} name="Garmin" who="Through Apple Health or Health Connect" open={openId === "garmin"} chips={suggestedChip("garmin")}>
          <p>Garmin&apos;s own API is closed to personal projects, so Garmin steps travel through your phone&apos;s health store.</p>
          <Steps
            items={[
              <>
                In Garmin Connect, turn on sharing. iPhone: <Ui>Settings &gt; Connected Apps &gt; Apple Health</Ui>. Android: <Ui>Settings &gt; Health Connect</Ui>.
              </>,
              <>Then follow an iPhone path or an Android path from this list.</>,
              <>Open Garmin Connect once a day so it writes the steps.</>,
            ]}
          />
          <p className="caption">If the two ever disagree, the number shown in Garmin Connect is your number of record.</p>
        </SourceCard>
      ),
    },
    {
      id: "scripts",
      card: (
        <SourceCard icon={SquareTerminal} name="Anything else" who="Scripts, curl, home-made gadgets" open={openId === "scripts"}>
          <p>POST JSON to the address below with your key as a Bearer token. One day per call is enough.</p>
          <div className="well text-text">
            <div className="flex items-center justify-between gap-2 py-0.5 pl-3 pr-0.5">
              <span className="label text-text-2">curl example</span>
              <CopyButton value={curlReal} label="Copy curl example" />
            </div>
            <pre className="whitespace-pre-wrap px-3 pb-3 font-mono text-[12px] leading-relaxed [overflow-wrap:anywhere]">
              <code>{curlShown}</code>
            </pre>
          </div>
          <p className="caption">A post in this shape is tagged manual, exactly like a typed-in number, and shows in the public ledger.</p>
        </SourceCard>
      ),
    },
  ];

  return (
    <div className="stack">
      <div>
        <h2 className="display title">Connect your phone</h2>
        <p className="caption mt-2 max-w-[52ch]">Set it up once and your steps arrive on their own. Pick the one path that matches your declared step source.</p>
      </div>

      <Reveal>
        <div className="plate pad stack">
          <div className="flex items-center gap-3">
            <IconCoin icon={KeyRound} tone="card" size={36} />
            <h3 className="name">Address and key</h3>
          </div>
          <CodeRow label="Address" display={url} />
          {secret ? (
            <>
              <KeyField secret={secret} />
              <p className="caption">This key is a password for posting steps as you. Keep it out of the group chat. The organiser can issue a new one, which stops the old one working.</p>
            </>
          ) : (
            <p className="well p-3 font-extrabold leading-snug">
              {signedIn
                ? demo
                  ? "Sample data has no keys. On the real site your key shows here after you open your personal join link."
                  : "No key on this browser. It is stored when you open your personal join link here."
                : "Keys belong to players. Yours shows here after you open your personal join link."}
            </p>
          )}
        </div>
      </Reveal>

      {cards.map(({ id, card }, index) => (
        <Reveal key={id} index={index + 1}>
          {card}
        </Reveal>
      ))}

      <Reveal index={cards.length + 1}>
        <div className="plate plate-sm flex items-start gap-3 p-3">
          <IconCoin icon={Ban} tone="card" size={32} />
          <p className="min-w-0 flex-1 leading-snug">
            <strong className="font-black">Strava is not used.</strong> Its API has no step counts, and its terms forbid showing one user&apos;s activities to others.
          </p>
        </div>
      </Reveal>
    </div>
  );
}
