"use client";

import { startTransition, useActionState, useId, type FormEvent } from "react";

import { updateProfileAction, type ActionState } from "@/app/actions";
import { Button } from "@/components/kit/ui";
import { attempt } from "@/lib/attempt";

import { ActionMessage } from "./ActionMessage";

interface ProfileFormProps {
  tagline: string;
  device: string;
  demo: boolean;
}

/** Edits the two things a player owns about their card: the tagline and the declared step source. */
export function ProfileForm({ tagline, device, demo }: ProfileFormProps) {
  const ids = useId();
  const [state, dispatch, pending] = useActionState<ActionState | null, FormData>((_previous, data) => attempt(() => updateProfileAction(null, data)), null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  };

  return (
    <form onSubmit={submit} className="stack">
      <label className="flex min-w-0 flex-col gap-1.5" htmlFor={`${ids}-tagline`}>
        <span className="label">Tagline</span>
        <input id={`${ids}-tagline`} name="tagline" type="text" maxLength={80} defaultValue={tagline} autoComplete="off" placeholder="One line of trash talk" className="field" />
      </label>
      <label className="flex min-w-0 flex-col gap-1.5" htmlFor={`${ids}-device`}>
        <span className="label">Step source (one device or app)</span>
        <input id={`${ids}-device`} name="device" type="text" maxLength={40} defaultValue={device} autoComplete="off" placeholder="Apple Watch, Pixel Watch, Garmin" className="field" />
      </label>
      <p className="caption">One source for the whole season. Tell the group before you switch.</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pl-1 pt-1">
        <Button type="submit" size="sm" aria-disabled={pending}>
          {pending ? "Saving" : "Save"}
        </Button>
        <ActionMessage state={pending ? null : state} demo={demo} />
      </div>
    </form>
  );
}
