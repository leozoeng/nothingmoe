/** The taskbar tray speaker, shared by every music on/off control. */
export function SpeakerIcon({ on, className = "h-3.5 w-3.5" }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M2 6h3l4-3v10L5 10H2V6z" />
      <path
        d={on ? "M11 5.2a3.8 3.8 0 0 1 0 5.6M12.8 3.5a6.2 6.2 0 0 1 0 9" : "M11 6l3.5 4M14.5 6L11 10"}
        fill="none"
        stroke={on ? "currentColor" : "#f87171"}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Power symbol drawn in the same line style as the speaker. */
export function PowerIcon({ on, className = "h-3.5 w-3.5" }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
      <path
        d="M8 2v5.5M4.9 4.2a5.2 5.2 0 1 0 6.2 0"
        stroke={on ? "currentColor" : "#f87171"}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
