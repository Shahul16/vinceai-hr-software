/**
 * Compliance state, never conveyed by colour alone.
 *
 * Every pill carries a glyph AND a word as well as a colour — WCAG 2.2 AA,
 * and simple pragmatism: roughly 8% of men have a colour vision deficiency,
 * and they will be looking at a compliance dashboard.
 */
export type State = "ok" | "warn" | "critical" | "info" | "mute";

const GLYPH: Record<State, string> = {
  ok: "●", warn: "▲", critical: "■", info: "●", mute: "○"
};

export function StatePill({ state, children }: { state: State; children: React.ReactNode }) {
  return (
    <span className={`pill-${state}`}>
      <span aria-hidden="true" className="text-[8px] leading-none">{GLYPH[state]}</span>
      {children}
    </span>
  );
}
