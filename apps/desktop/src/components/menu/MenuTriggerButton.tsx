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
      className="lux-trigger"
      aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
      aria-expanded={isOpen}
      aria-controls={controlsId}
      data-testid="lux-menu-trigger"
      onClick={onToggle}
    >
      <span className="lux-trigger-bars" aria-hidden="true">
        <span className="lux-bar lux-bar--top" />
        <span className="lux-bar lux-bar--mid" />
        <span className="lux-bar lux-bar--bot" />
      </span>
    </button>
  )
);

MenuTriggerButton.displayName = 'MenuTriggerButton';
