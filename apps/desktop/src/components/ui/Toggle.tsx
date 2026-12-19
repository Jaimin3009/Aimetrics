import { forwardRef } from 'react';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
}

export const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(
  ({ checked, onChange, label, disabled = false, id, ariaLabel, ...props }, ref) => {
    const toggleId = id || label?.toLowerCase().replace(/\s+/g, '-');

    const handleClick = () => {
      if (!disabled) {
        onChange(!checked);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!disabled) {
          onChange(!checked);
        }
      }
    };

    return (
      <div className="flex items-center gap-3">
        <button
          ref={ref}
          id={toggleId}
          role="switch"
          aria-checked={checked}
          aria-disabled={disabled}
          aria-label={ariaLabel || label}
          className={`toggle ${checked ? 'on' : ''}`.trim()}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          {...props}
        >
          <span className="toggle-thumb" aria-hidden="true" />
        </button>
        {label && (
          <label
            htmlFor={toggleId}
            className="cursor-pointer text-sm text-[var(--color-text)] select-none"
          >
            {label}
          </label>
        )}
      </div>
    );
  }
);

Toggle.displayName = 'Toggle';
