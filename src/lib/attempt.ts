import { unstable_rethrow } from "next/navigation";

/**
 * What a form shows when its Server Action never came back: no signal, or the server fell over.
 * The reply can be lost after the server has saved, so it does not promise that nothing was.
 */
export const UNREACHABLE = { ok: false, message: "Could not reach the server. It may not have been saved: check, then try again." };

/**
 * Runs a Server Action and turns a failed request into an ordinary "not saved" result.
 * A rejected action is otherwise rethrown while rendering and takes the whole page with it.
 */
export async function attempt<T extends { ok: boolean; message: string }>(run: () => Promise<T>): Promise<T | typeof UNREACHABLE> {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    return UNREACHABLE;
  }
}
