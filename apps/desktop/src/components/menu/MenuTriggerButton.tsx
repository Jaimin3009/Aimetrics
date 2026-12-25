import { forwardRef } from 'react';

export interface MenuTriggerButtonProps {
  readonly isOpen: boolean;
  readonly controlsId: string;
  readonly onToggle: () => void;
}

export const MenuTriggerButton = forwardRef<HTMLButtonElement, MenuTriggerButtonProps>(
  ({ isOpen, controlsId, onToggle }, ref) => (
    <button
      ref={ref}
      type="button"
      className="menu-trigger"
      aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
      aria-expanded={isOpen}
      aria-controls={controlsId}
      data-testid="menu-trigger"
      onClick={onToggle}
    >
      <span className="menu-bars" aria-hidden="true">
        <span className="menu-bar menu-bar--top" />
        <span className="menu-bar menu-bar--mid" />
        <span className="menu-bar menu-bar--bot" />
      </span>
    </button>
  )
);

MenuTriggerButton.displayName = 'MenuTriggerButton';
