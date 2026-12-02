/** A source with this many consecutive failed checks is flagged as unhealthy. */
export const UNHEALTHY_AT = 3;
/** The checker runs every ~5 min; no check for this long means it has stalled. */
export const CHECKER_STALE_MS = 60 * 60 * 1000;
