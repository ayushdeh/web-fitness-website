"use client";

import { startTransition, useActionState, useId, useRef, type FormEvent } from "react";

import { logWorkoutAction, type ActionState } from "@/app/actions";
import { Icon } from "@/components/kit/Icon";
import { Button } from "@/components/kit/ui";
import { attempt } from "@/lib/attempt";

import { ActionMessage } from "./ActionMessage";

interface WorkoutFormProps {
  /** Workout kinds with their label and lucide icon name. */
  types: { id: string; label: string; icon: string }[];
  /** Days a workout can be filed under, newest first. */
  days: { day: string; label: string }[];
  /** Spectators see the form but cannot submit it. */
  canSubmit: boolean;
  demo: boolean;
}

/** Adds a workout to the feed and the player's profile. Workouts never change a step total. */
export function WorkoutForm({ types, days, canSubmit, demo }: WorkoutFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const ids = useId();
  const [state, dispatch, pending] = useActionState<ActionState | null, FormData>(async (_previous, data) => {
    const result = await attempt(() => logWorkoutAction(null, data));
    if (result.ok) form.current?.reset();
    return result;
  }, null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || pending || !event.currentTarget.reportValidity()) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  };

  return (
    <form ref={form} onSubmit={submit} className="stack">
      <fieldset className="min-w-0">
        <legend className="label mb-2 text-text-2">Type</legend>
        <div className="flex flex-wrap gap-2">
          {types.map((type) => (
            <label
              key={type.id}
              className="chip !min-h-11 cursor-pointer !px-3.5 has-[:checked]:bg-arcade has-[:checked]:text-paper has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-arcade"
            >
              <input type="radio" name="type" value={type.id} defaultChecked={type.id === "walk"} className="sr-only" />
              <Icon name={type.icon} size={14} strokeWidth={2.75} />
              {type.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-[var(--card-gap)] sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1.5 sm:col-span-2" htmlFor={`${ids}-name`}>
          <span className="label text-text-2">Name (optional)</span>
          <input id={`${ids}-name`} name="name" type="text" maxLength={80} autoComplete="off" placeholder="Evening walk" className="field" />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5" htmlFor={`${ids}-minutes`}>
          <span className="label text-text-2">Duration, minutes</span>
          <input id={`${ids}-minutes`} name="minutes" type="number" inputMode="numeric" min={1} max={600} step={1} required placeholder="45" className="field num !text-[20px]" />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5" htmlFor={`${ids}-km`}>
          <span className="label text-text-2">Distance, km (optional)</span>
          <input id={`${ids}-km`} name="km" type="number" inputMode="decimal" min={0} max={300} step={0.1} placeholder="4.2" className="field num !text-[20px]" />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 sm:col-span-2" htmlFor={`${ids}-day`}>
          <span className="label text-text-2">Day</span>
          <select id={`${ids}-day`} name="day" defaultValue={days[0]?.day} className="field">
            {days.map((d) => (
              <option key={d.day} value={d.day}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pl-1 pt-1">
        <Button type="submit" aria-disabled={!canSubmit || pending}>
          {pending ? "Adding" : "Add workout"}
        </Button>
        <ActionMessage state={pending ? null : state} demo={demo} />
        {!canSubmit && !state && <p className="caption">Players only. Open your personal join link first.</p>}
      </div>
    </form>
  );
}
