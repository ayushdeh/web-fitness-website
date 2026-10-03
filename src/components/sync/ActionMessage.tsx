import type { ActionState } from "@/app/actions";

/** What a form's Server Action reported back: a status chip and the action's own sentence. */
export function ActionMessage({ state, demo }: { state: ActionState | null; demo: boolean }) {
  // On sample data every action answers "not saved" by design; that is information, not an error.
  const sample = Boolean(state && !state.ok && demo);
  return (
    <div role="status" className="min-w-0 flex-1 basis-48">
      {state && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-extrabold leading-snug">
          <span className={`chip ${state.ok ? "face-go" : sample ? "face-fire" : "face-ko"}`}>{state.ok ? "Saved" : sample ? "Sample data" : "Not saved"}</span>
          <span className="min-w-0">{state.message}</span>
        </p>
      )}
    </div>
  );
}
