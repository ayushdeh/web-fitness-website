/**
 * A locked BadgeSticker draws its progress ring with round caps, so at zero progress the ring
 * collapses to a stray dot. This class, on a wrapper, hides the ring in that one case.
 * (A locked sticker's only <circle> is that ring.)
 */
export const NO_RING = "[&_circle]:hidden";
