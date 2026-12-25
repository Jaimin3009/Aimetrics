export type SuiteIconId = 'tracker' | 'training' | 'sensitivity' | 'diagnostics';

interface SuiteIconProps {
  readonly id: SuiteIconId;
}

export function SuiteIcon({ id }: SuiteIconProps) {
  if (id === 'tracker') {
    return (
      <svg
        className="suite-icon suite-icon--tracker"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <path className="si-draw si-axis" d="M6 34H34" stroke="#7D89A6" strokeWidth="1.5" />
        <path className="si-draw si-axis" d="M6 34V8" stroke="#7D89A6" strokeWidth="1.5" />
        <path
          className="si-draw si-graph"
          d="M8 29L15 22L21 25L32 11"
          stroke="#C8363F"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle className="si-dot" cx="32" cy="11" r="2.5" fill="#D9693F" />
      </svg>
    );
  }

  if (id === 'training') {
    return (
      <svg
        className="suite-icon suite-icon--training"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <circle
          className="si-draw si-target"
          cx="20"
          cy="20"
          r="10"
          stroke="#7D89A6"
          strokeWidth="1.5"
        />
        <circle className="si-target-core" cx="20" cy="20" r="2.5" fill="#C8363F" />
        <g className="si-crosshair">
          <line
            className="si-draw"
            x1="20"
            y1="4"
            x2="20"
            y2="13"
            stroke="#ECEAE6"
            strokeWidth="1.5"
          />
          <line
            className="si-draw"
            x1="20"
            y1="27"
            x2="20"
            y2="36"
            stroke="#ECEAE6"
            strokeWidth="1.5"
          />
          <line
            className="si-draw"
            x1="4"
            y1="20"
            x2="13"
            y2="20"
            stroke="#ECEAE6"
            strokeWidth="1.5"
          />
          <line
            className="si-draw"
            x1="27"
            y1="20"
            x2="36"
            y2="20"
            stroke="#ECEAE6"
            strokeWidth="1.5"
          />
        </g>
      </svg>
    );
  }

  if (id === 'sensitivity') {
    return (
      <svg
        className="suite-icon suite-icon--sensitivity"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <line
          className="si-draw"
          x1="6"
          y1="20"
          x2="34"
          y2="20"
          stroke="#7D89A6"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <line
          className="si-draw"
          x1="6"
          y1="15"
          x2="6"
          y2="25"
          stroke="#7D89A6"
          strokeWidth="1.25"
        />
        <line
          className="si-draw"
          x1="34"
          y1="15"
          x2="34"
          y2="25"
          stroke="#7D89A6"
          strokeWidth="1.25"
        />
        <g className="si-slider-knob">
          <rect
            x="16"
            y="13"
            width="8"
            height="14"
            rx="2"
            fill="#131317"
            stroke="#C8363F"
            strokeWidth="1.75"
          />
          <line x1="20" y1="16" x2="20" y2="24" stroke="#D9693F" strokeWidth="1.25" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      className="suite-icon suite-icon--diagnostics"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="si-ripple si-ripple--1"
        cx="20"
        cy="14"
        r="6"
        stroke="#C8363F"
        strokeWidth="1.25"
      />
      <circle
        className="si-ripple si-ripple--2"
        cx="20"
        cy="14"
        r="6"
        stroke="#D9693F"
        strokeWidth="1"
      />
      <rect
        className="si-draw"
        x="12"
        y="8"
        width="16"
        height="24"
        rx="8"
        stroke="#ECEAE6"
        strokeWidth="1.5"
      />
      <line className="si-draw" x1="20" y1="8" x2="20" y2="17" stroke="#7D89A6" strokeWidth="1.5" />
      <line
        className="si-draw"
        x1="20"
        y1="13"
        x2="20"
        y2="16"
        stroke="#C8363F"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
