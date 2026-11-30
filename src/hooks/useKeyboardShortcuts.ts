import { useEffect } from 'react';

interface ShortcutBinding {
  key: string;
  onTrigger: () => void;
  enabled?: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName.toLowerCase();
  return (
    tagName === 'input' ||
    tagName === 'textarea' ||
    tagName === 'select' ||
    target.isContentEditable
  );
}

export function useKeyboardShortcuts(bindings: ShortcutBinding[]): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      for (const binding of bindings) {
        if (binding.enabled === false) {
          continue;
        }
        if (event.key.toLowerCase() === binding.key.toLowerCase()) {
          event.preventDefault();
          binding.onTrigger();
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [bindings]);
}
