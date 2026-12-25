interface TrainingModeIconProps {
  readonly modeId: string;
}

/**
 * Clean line-only SVG icons (no emojis) with subtle drill-specific hover/focus
 * motion triggered by the parent `.tcard` state.
 */
export function TrainingModeIcon({ modeId }: TrainingModeIconProps) {
  switch (modeId) {
    case 'gridshot':
      return (
        <svg className="t-icon t-icon--grid" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="8" y="8" width="8" height="8" rx="1.5" stroke="#7D89A6" strokeWidth="1.5" />
          <rect x="20" y="8" width="8" height="8" rx="1.5" stroke="#7D89A6" strokeWidth="1.5" />
          <rect x="32" y="8" width="8" height="8" rx="1.5" stroke="#7D89A6" strokeWidth="1.5" />
          <rect x="8" y="20" width="8" height="8" rx="1.5" stroke="#7D89A6" strokeWidth="1.5" />
          <circle className="ti-pulse-a" cx="24" cy="24" r="4" fill="#C8363F" />
          <rect x="32" y="20" width="8" height="8" rx="1.5" stroke="#7D89A6" strokeWidth="1.5" />
          <circle className="ti-pulse-b" cx="12" cy="36" r="3.6" fill="#D9693F" />
          <rect x="20" y="32" width="8" height="8" rx="1.5" stroke="#7D89A6" strokeWidth="1.5" />
          <circle className="ti-pulse-c" cx="36" cy="36" r="3.6" fill="#ECEAE6" />
        </svg>
      );

    case 'microshot':
      return (
        <svg className="t-icon t-icon--micro" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle
            cx="24"
            cy="24"
            r="16"
            stroke="#7D89A6"
            strokeWidth="1.25"
            strokeDasharray="3 5"
          />
          <circle className="ti-micro-1" cx="20" cy="20" r="2.6" fill="#C8363F" />
          <circle className="ti-micro-2" cx="29" cy="22" r="2.6" fill="#ECEAE6" />
          <circle className="ti-micro-3" cx="23" cy="29" r="2.6" fill="#D9693F" />
        </svg>
      );

    case 'flick':
    case 'close-range-flick':
      return (
        <svg className="t-icon t-icon--flick" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="35" cy="14" r="6" stroke="#C8363F" strokeWidth="1.5" />
          <circle cx="35" cy="14" r="2" fill="#C8363F" />
          <line
            className="ti-flick-line"
            x1="10"
            y1="36"
            x2="33"
            y2="16"
            stroke="#ECEAE6"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="10" cy="36" r="2.5" stroke="#7D89A6" strokeWidth="1.5" />
        </svg>
      );

    case 'precision':
      return (
        <svg
          className="t-icon t-icon--precision"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="24" cy="24" r="13" stroke="#7D89A6" strokeWidth="1.25" />
          <line x1="24" y1="6" x2="24" y2="17" stroke="#ECEAE6" strokeWidth="1.5" />
          <line x1="24" y1="31" x2="24" y2="42" stroke="#ECEAE6" strokeWidth="1.5" />
          <line x1="6" y1="24" x2="17" y2="24" stroke="#ECEAE6" strokeWidth="1.5" />
          <line x1="31" y1="24" x2="42" y2="24" stroke="#ECEAE6" strokeWidth="1.5" />
          <circle className="ti-precision-dot" cx="24" cy="24" r="2.5" fill="#C8363F" />
        </svg>
      );

    case 'tracking':
    case 'moving-target':
      return (
        <svg className="t-icon t-icon--track" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M7 28C15 12 33 36 41 18"
            stroke="#7D89A6"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle className="ti-track-dot" cx="24" cy="24" r="4.5" fill="#C8363F" />
        </svg>
      );

    case 'headshot':
    case 'valorant-practice':
      return (
        <svg className="t-icon t-icon--head" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle
            className="ti-head-ring"
            cx="24"
            cy="14"
            r="6"
            stroke="#C8363F"
            strokeWidth="1.6"
          />
          <path
            d="M12 40V32C12 26.5 17.4 23 24 23C30.6 23 36 26.5 36 32V40"
            stroke="#ECEAE6"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'reflex':
      return (
        <svg className="t-icon t-icon--reflex" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            className="ti-bolt"
            d="M27 6L12 27H23L20 42L36 21H25L27 6Z"
            stroke="#C8363F"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'crosshair-stability':
      return (
        <svg className="t-icon t-icon--hold" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="15" stroke="#7D89A6" strokeWidth="1.25" />
          <circle
            className="ti-hold-ring"
            cx="24"
            cy="24"
            r="8"
            stroke="#C8363F"
            strokeWidth="1.5"
          />
          <circle cx="24" cy="24" r="2" fill="#ECEAE6" />
        </svg>
      );

    case 'sixshot':
      return (
        <svg className="t-icon t-icon--six" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle className="ti-pulse-a" cx="12" cy="16" r="3" fill="#ECEAE6" />
          <circle className="ti-pulse-b" cx="26" cy="13" r="3" fill="#C8363F" />
          <circle className="ti-pulse-c" cx="37" cy="20" r="3" fill="#ECEAE6" />
          <circle className="ti-pulse-b" cx="15" cy="31" r="3" fill="#D9693F" />
          <circle className="ti-pulse-c" cx="27" cy="27" r="3" fill="#ECEAE6" />
          <circle className="ti-pulse-a" cx="35" cy="35" r="3" fill="#C8363F" />
        </svg>
      );

    default:
      return (
        <svg className="t-icon t-icon--switch" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="13" cy="24" r="6" stroke="#7D89A6" strokeWidth="1.5" />
          <circle cx="35" cy="24" r="6" stroke="#C8363F" strokeWidth="1.5" />
          <path
            className="ti-switch-arc"
            d="M19 20L29 20M29 28L19 28"
            stroke="#ECEAE6"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
