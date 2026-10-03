/**
 * Celebration bursts. Call from a client event handler or effect.
 * "jackpot" is gold coins raining from the top (money moments only);
 * "snow" is a white-and-frost pop from a point (everything else).
 * Does nothing in Chill Mode or when the OS asks for reduced motion.
 */
export async function celebrate(kind: "jackpot" | "snow", origin?: { x: number; y: number }): Promise<void> {
  if (typeof window === "undefined") return;
  if (document.documentElement.dataset.calm === "true") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const { default: confetti } = await import("canvas-confetti");
  const small = window.innerWidth < 768;
  const base = { disableForReducedMotion: true, zIndex: 70 };

  if (kind === "jackpot") {
    const total = small ? 80 : 160;
    for (let burst = 0; burst < 4; burst++) {
      setTimeout(() => {
        void confetti({
          ...base,
          particleCount: total / 4,
          angle: 270,
          spread: 40,
          startVelocity: 20,
          gravity: 1.2,
          ticks: 160,
          origin: { x: 0.15 + Math.random() * 0.7, y: -0.1 },
          colors: ["#ffd23f", "#e0a800", "#ffffff"],
          shapes: ["circle"],
          scalar: 1.2,
        });
      }, burst * 300);
    }
    return;
  }

  void confetti({
    ...base,
    particleCount: small ? 40 : 80,
    spread: 70,
    startVelocity: 28,
    ticks: 120,
    origin: origin ?? { x: 0.5, y: 0.5 },
    colors: ["#ffffff", "#cdebff", "#7a5cff"],
    shapes: ["circle", "star"],
  });
}
