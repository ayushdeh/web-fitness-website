"use client";

import { Paisa } from "@/components/kit/Paisa";
import { Button } from "@/components/kit/ui";

/** A page failed to load or crashed. The bars above and below stay; Paisa offers another go. */
export default function PageError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <section className="section">
      <div className="wrap flex flex-col items-center gap-4 pb-6 pt-0 text-center lg:gap-5 lg:py-10">
        <Paisa mood="panic" size={88} className="lg:h-[150.86px] lg:w-[132px] [@media(max-height:546px)]:max-lg:hidden" />
        <div>
          <h1 className="display title-xl">Tilt</h1>
          <p className="mx-auto mt-3 max-w-[32ch] text-[17px] font-extrabold leading-snug">This page did not load. Your steps are safe: nothing is lost.</p>
        </div>
        <Button tone="arcade" onClick={() => retry()}>
          Try again
        </Button>
        <p className="caption">If it keeps happening, check your signal, then tell the organiser.</p>
      </div>
    </section>
  );
}
