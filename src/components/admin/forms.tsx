"use client";

import { Check, ChevronDown, Copy, KeyRound, RefreshCw, Trash2, TriangleAlert, UserPlus, X } from "lucide-react";
import { startTransition, useActionState, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import {
  addParticipantAction,
  adminLoginAction,
  adminSetDayAction,
  removeParticipantAction,
  rotateKeyAction,
  syncNowAction,
  verifyDaysAction,
  type ActionState,
} from "@/app/actions";
import { Button } from "@/components/kit/ui";
import { nums } from "@/components/rules/Ticket";
import { attempt } from "@/lib/attempt";
import { formatSteps } from "@/lib/format";

import type { PlayerOption, VerifyDay } from "./types";

/* The organiser's forms. Each one posts to a Server Action and shows what came back. */

type State = ActionState | null;

/** Wraps a Server Action for useActionState, so a failed request shows as a message instead of taking the page down. */
const safe = (action: (previous: State, form: FormData) => Promise<ActionState>) => (_previous: State, form: FormData) => attempt(() => action(null, form));

const login = safe(adminLoginAction);
const addParticipant = safe(addParticipantAction);
const rotateKey = safe(rotateKeyAction);
const removeParticipant = safe(removeParticipantAction);
const verifyDays = safe(verifyDaysAction);
const syncNow = safe(syncNowAction);

/* ───────────────────────────── shared pieces ───────────────────────────── */

function Field({ label, htmlFor, hint, children }: { label: ReactNode; htmlFor: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="caption">{hint}</p>}
    </div>
  );
}

/**
 * For forms that hold their own field state. Submitting through a form `action` makes React reset the
 * form afterwards, which unticks boxes and empties fields even when the server said no. This runs the
 * same action by hand instead, so what was typed survives a refusal.
 */
function submitTo(dispatch: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // The button that was pressed carries a value too (verified = true or false).
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter instanceof HTMLButtonElement && submitter.name) form.set(submitter.name, submitter.value);
    startTransition(() => dispatch(form));
  };
}

/** A join link that the server hands over exactly once, with a copy button. */
function LinkField({ link }: { link: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // No clipboard permission: select the text so a long-press or Ctrl+C copies it.
      input.current?.focus();
      input.current?.select();
      return;
    }
    setCopied(true);
  };

  return (
    <div className="well stack !gap-2 p-3">
      <label htmlFor={id} className="label">
        Personal join link
      </label>
      <div className="flex flex-wrap gap-3 pr-px">
        <input ref={input} id={id} readOnly value={link} onFocus={(event) => event.currentTarget.select()} className="field min-w-0 flex-1 basis-[200px] !text-[13px]" />
        <Button onClick={copy} aria-label={copied ? "Link copied" : "Copy the join link"}>
          {copied ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : <Copy size={16} strokeWidth={2.5} aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="caption flex items-start gap-1.5 !text-text">
        <TriangleAlert size={15} strokeWidth={2.5} className="mt-px shrink-0" aria-hidden="true" />
        <span>Shown once. Send it privately, not in the group chat: whoever opens this link is signed in as this player.</span>
      </p>
    </div>
  );
}

/** What the last submission reported, plus the one-time link if it produced one. */
function Result({ state }: { state: State }) {
  if (!state) return null;
  return (
    <>
      <p role={state.ok ? "status" : "alert"} className="flex items-start gap-2 font-extrabold leading-snug">
        <span className={`chip shrink-0 ${state.ok ? "face-go" : "face-ko"}`}>
          {state.ok ? <Check size={12} strokeWidth={3.5} aria-hidden="true" /> : <X size={12} strokeWidth={3.5} aria-hidden="true" />}
          {state.ok ? "Done" : "Not done"}
        </span>
        <span className="sr-only">: </span>
        <span className="min-w-0 pt-0.5">{nums(state.message)}</span>
      </p>
      {state.link && <LinkField link={state.link} />}
    </>
  );
}

/* ───────────────────────────── sign in ───────────────────────────── */

export function LoginForm() {
  const [state, action, pending] = useActionState<State, FormData>(login, null);
  const id = useId();
  return (
    <form action={action} className="stack !gap-4">
      <Field label="Organiser secret" htmlFor={id} hint="The ADMIN_SECRET set on the server. It is never shown on this page.">
        <input id={id} name="secret" type="password" required autoComplete="current-password" className="field" />
      </Field>
      <div className="pl-1 pt-1">
        <Button type="submit" tone="arcade" disabled={pending}>
          {pending ? "Checking" : "Sign in"}
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}

/* ───────────────────────────── players ───────────────────────────── */

const DEVICES = ["Apple Watch", "iPhone (Apple Health)", "Fitbit", "Pixel Watch", "Android phone (Health Connect)", "Garmin"];

export function AddPlayerForm() {
  const [state, action, pending] = useActionState<State, FormData>(addParticipant, null);
  const id = useId();
  return (
    <form action={action} className="stack !gap-4">
      <Field label="Name" htmlFor={`${id}-name`} hint="As the group knows them. Their id and colour are picked from it.">
        <input id={`${id}-name`} name="name" required minLength={2} maxLength={40} autoComplete="off" className="field" />
      </Field>
      <Field label="Declared step source" htmlFor={`${id}-device`} hint="The one device or app that counts for them all season.">
        <input id={`${id}-device`} name="device" maxLength={40} list={`${id}-devices`} autoComplete="off" className="field" placeholder="Apple Watch" />
        <datalist id={`${id}-devices`}>
          {DEVICES.map((device) => (
            <option key={device} value={device} />
          ))}
        </datalist>
      </Field>
      <Field label="Tagline (optional)" htmlFor={`${id}-tagline`} hint="One line of trash talk for their profile. They can change it later.">
        <input id={`${id}-tagline`} name="tagline" maxLength={80} autoComplete="off" className="field" />
      </Field>
      <div className="pl-1 pt-1">
        <Button type="submit" tone="arcade" disabled={pending}>
          <UserPlus size={16} strokeWidth={2.5} aria-hidden="true" />
          {pending ? "Adding" : "Add player"}
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}

/** Per-player tools, folded away until needed: a fresh join link, and removal behind a typed confirmation. */
export function PlayerActions({ id, name }: PlayerOption) {
  const [rotated, rotate, rotating] = useActionState<State, FormData>(rotateKey, null);
  const [removed, remove, removing] = useActionState<State, FormData>(removeParticipant, null);
  const [typed, setTyped] = useState("");
  const confirmId = useId();
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 list-none items-center gap-1.5 rounded-lg text-[13px] font-extrabold [&::-webkit-details-marker]:hidden">
        <span className="link">Manage</span>
        <span className="sr-only"> {name}</span>
        <ChevronDown size={14} strokeWidth={3} className="transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="grid gap-3 pb-1 lg:grid-cols-2">
        <form action={rotate} className="well stack !gap-3 p-3">
          <input type="hidden" name="participantId" value={id} />
          <p className="label">New join link</p>
          <p className="caption">For a lost phone or a leaked link. The old link, and any phone automation using it, stops working at once.</p>
          <div className="pl-1 pt-1">
            <Button type="submit" disabled={rotating}>
              <KeyRound size={16} strokeWidth={2.5} aria-hidden="true" />
              {rotating ? "Creating" : "Create new link"}
            </Button>
          </div>
          <Result state={rotated} />
        </form>

        <form action={remove} className="well stack !gap-3 p-3">
          <input type="hidden" name="participantId" value={id} />
          <p className="label">Remove {name}</p>
          <p className="caption">Deletes this player and every step they logged, and the pot shrinks by one buy-in. This cannot be undone.</p>
          <Field
            label={
              <>
                Type <code className="normal-case tracking-normal">{id}</code> to confirm
              </>
            }
            htmlFor={confirmId}
          >
            <input id={confirmId} name="confirm" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} className="field" />
          </Field>
          <div className="pl-1 pt-1">
            <Button type="submit" tone="ko" disabled={removing || typed.trim() !== id}>
              <Trash2 size={16} strokeWidth={2.5} aria-hidden="true" />
              {removing ? "Removing" : "Remove player"}
            </Button>
          </div>
          <Result state={removed} />
        </form>
      </div>
    </details>
  );
}

/* ───────────────────────────── correct a day ───────────────────────────── */

interface CorrectDayFormProps {
  players: PlayerOption[];
  /** First and last day that can be set (the season so far). */
  minDay: string;
  maxDay: string;
  maxSteps: number;
}

export function CorrectDayForm({ players, minDay, maxDay, maxSteps }: CorrectDayFormProps) {
  const [participantId, setParticipantId] = useState("");
  const [day, setDay] = useState(maxDay);
  const [steps, setSteps] = useState("");
  const [note, setNote] = useState("");
  // After a save the player and day stay put (corrections often come in runs); the number and reason clear.
  const [state, dispatch, pending] = useActionState<State, FormData>(async (_previous, form) => {
    const result = await attempt(() => adminSetDayAction(null, form));
    if (result.ok) {
      setSteps("");
      setNote("");
    }
    return result;
  }, null);
  const id = useId();

  return (
    <form onSubmit={submitTo(dispatch)} className="stack !gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Player" htmlFor={`${id}-player`}>
          <select id={`${id}-player`} name="participantId" required value={participantId} onChange={(event) => setParticipantId(event.target.value)} className="field">
            <option value="" disabled>
              Pick a player
            </option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Day" htmlFor={`${id}-day`}>
          <input id={`${id}-day`} name="day" type="date" required min={minDay} max={maxDay} value={day} onChange={(event) => setDay(event.target.value)} className="field" />
        </Field>
      </div>
      <Field label="Steps" htmlFor={`${id}-steps`} hint={nums(`The full count for that day, 0 to ${formatSteps(maxSteps)}. It replaces what is there.`)}>
        <input
          id={`${id}-steps`}
          name="steps"
          type="text"
          inputMode="numeric"
          pattern="\s*[0-9][0-9, ]{0,8}"
          required
          autoComplete="off"
          value={steps}
          onChange={(event) => setSteps(event.target.value)}
          className="field num !text-[20px]"
        />
      </Field>
      <Field label="Reason (public)" htmlFor={`${id}-note`} hint="Shown in the ledger next to the change. Say what you checked.">
        <input id={`${id}-note`} name="note" required maxLength={200} autoComplete="off" value={note} onChange={(event) => setNote(event.target.value)} className="field" placeholder="Matched the Garmin Connect screenshot" />
      </Field>
      <div className="pl-1 pt-1">
        <Button type="submit" tone="arcade" disabled={pending || players.length === 0}>
          {pending ? "Saving" : "Set the day"}
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}

/* ───────────────────────────── verify days ───────────────────────────── */

interface VerifyDaysFormProps {
  players: PlayerOption[];
  /** Each player's recent closed days, newest first. */
  daysByPlayer: Record<string, VerifyDay[]>;
}

export function VerifyDaysForm({ players, daysByPlayer }: VerifyDaysFormProps) {
  const [playerId, setPlayerId] = useState(players[0]?.id ?? "");
  const [selected, setSelected] = useState<string[]>([]);
  const [state, dispatch, pending] = useActionState<State, FormData>(async (_previous, form) => {
    const result = await attempt(() => verifyDaysAction(null, form));
    if (result.ok) setSelected([]);
    return result;
  }, null);
  const id = useId();

  const days = daysByPlayer[playerId] ?? [];
  const unverified = days.filter((d) => d.steps !== null && !d.verified).map((d) => d.day);
  const toggle = (day: string) => setSelected((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day]));

  return (
    <form onSubmit={submitTo(dispatch)} className="stack !gap-4">
      <Field label="Player" htmlFor={`${id}-player`}>
        <select
          id={`${id}-player`}
          name="participantId"
          value={playerId}
          onChange={(event) => {
            setPlayerId(event.target.value);
            setSelected([]);
          }}
          className="field"
        >
          {players.map((player) => (
            <option key={player.id} value={player.id}>
              {player.name}
            </option>
          ))}
        </select>
      </Field>

      {days.length === 0 ? (
        <p className="well px-4 py-6 text-center font-extrabold">No finished days yet. The first one closes at midnight IST.</p>
      ) : (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <span id={`${id}-days`} className="label">
              Finished days, newest first
            </span>
            <button type="button" className="link min-h-11 text-[13px] disabled:opacity-50" onClick={() => setSelected(unverified)} disabled={unverified.length === 0}>
              Tick all unverified
            </button>
          </div>
          <div role="group" aria-labelledby={`${id}-days`} className="well overflow-hidden">
            {days.map((d) => {
              const missing = d.steps === null;
              return (
                <div key={d.day} className="border-b-2 border-line last:border-b-0">
                  <label className={`flex min-h-[52px] items-center gap-3 px-3 py-2 ${missing ? "opacity-60" : ""}`}>
                    <input type="checkbox" name="day" value={d.day} checked={selected.includes(d.day)} onChange={() => toggle(d.day)} disabled={missing} className="h-5 w-5 shrink-0 accent-arcade" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold leading-tight">{nums(d.label)}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="caption">{d.source ?? "Nothing logged"}</span>
                        {d.verified && (
                          <span className="chip face-go">
                            <Check size={11} strokeWidth={3.5} aria-hidden="true" />
                            Verified
                          </span>
                        )}
                        {d.flagged && <span className="chip face-fire">Flagged</span>}
                      </span>
                    </span>
                    <span className="num num-md shrink-0 text-right">{missing ? "0" : formatSteps(d.steps ?? 0)}</span>
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-4 pl-1 pt-1">
        <Button type="submit" name="verified" value="true" tone="arcade" disabled={pending || selected.length === 0}>
          <Check size={16} strokeWidth={3} aria-hidden="true" />
          Mark verified
        </Button>
        <Button type="submit" name="verified" value="false" disabled={pending || selected.length === 0}>
          Remove the mark
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}

/** One-tap "I have seen the proof" for a flagged day. */
export function VerifyFlagForm({ participantId, day }: { participantId: string; day: string }) {
  const [state, action, pending] = useActionState<State, FormData>(verifyDays, null);
  return (
    <form action={action} className="stack !gap-2">
      <input type="hidden" name="participantId" value={participantId} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="verified" value="true" />
      <div className="pl-1 pt-1">
        <Button type="submit" disabled={pending}>
          <Check size={16} strokeWidth={3} aria-hidden="true" />
          {pending ? "Saving" : "Proof checked"}
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}

/* ───────────────────────────── Google Health ───────────────────────────── */

export function SyncNowForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState<State, FormData>(syncNow, null);
  return (
    <form action={action} className="stack !gap-3">
      <div className="pl-1 pt-1">
        <Button type="submit" tone="arcade" disabled={disabled || pending}>
          <RefreshCw size={16} strokeWidth={2.5} aria-hidden="true" />
          {pending ? "Syncing" : "Sync now"}
        </Button>
      </div>
      <Result state={state} />
    </form>
  );
}
