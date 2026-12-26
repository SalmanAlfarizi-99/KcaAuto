/**
 * Pure UX helpers for fast manufacturing sheet data entry:
 * 1. Enter / Shift+Enter moves focus sequentially between input controls.
 * 2. Focusing default zero numeric inputs clears them immediately (restored on blur if untouched),
 *    while preserving native ArrowUp / ArrowDown stepping.
 * 3. Focusing any input hides hint placeholders immediately (paired with CSS :focus::placeholder).
 */

const SKIPPED_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'file',
  'button',
  'submit',
  'reset',
  'hidden',
  'image',
  'color',
  'range',
]);

export function isZeroNumericString(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (!/^-?0+(?:\.0+)?$/.test(trimmed)) return false;
  return Number(trimmed) === 0;
}

export function isNavigableField(el: Element): el is HTMLInputElement | HTMLSelectElement {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  if (tag !== 'input' && tag !== 'select') return false;

  if ((el as HTMLInputElement | HTMLSelectElement).disabled) return false;
  if (el.getAttribute('tabindex') === '-1') return false;

  if (tag === 'input') {
    const input = el as HTMLInputElement;
    if (input.readOnly) return false;
    const type = (input.type || 'text').toLowerCase();
    if (SKIPPED_INPUT_TYPES.has(type)) return false;
  }

  return true;
}

export function getNextFieldIndex(
  currentIndex: number,
  total: number,
  direction: 1 | -1 = 1
): number | null {
  if (total <= 0 || currentIndex < 0 || currentIndex >= total) return null;
  const next = currentIndex + direction;
  if (next < 0 || next >= total) return null;
  return next;
}

export function shouldClearOnFocus(tagName: string, inputType: string, value: string): boolean {
  if (tagName.toLowerCase() !== 'input') return false;
  const type = (inputType || 'text').toLowerCase();
  if (type !== 'number') return false;
  return isZeroNumericString(value);
}

function setNativeInputValue(input: HTMLInputElement, nextValue: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter) {
    setter.call(input, nextValue);
  } else {
    input.value = nextValue;
  }
}

function isElementVisible(el: HTMLElement): boolean {
  if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findScopeRoot(target: HTMLElement): HTMLElement {
  const form = target.closest('form');
  if (form instanceof HTMLElement) return form;
  const dialog = target.closest('[role="dialog"]');
  if (dialog instanceof HTMLElement) return dialog;
  const main = target.closest('main');
  if (main instanceof HTMLElement) return main;
  return document.body;
}

function collectNavigableFields(scope: HTMLElement): (HTMLInputElement | HTMLSelectElement)[] {
  const nodes = scope.querySelectorAll('input, select');
  const fields: (HTMLInputElement | HTMLSelectElement)[] = [];
  nodes.forEach((node) => {
    if (isNavigableField(node) && isElementVisible(node)) {
      fields.push(node);
    }
  });
  return fields;
}

/**
 * Installs global focus/keyboard UX listeners on the document and returns a cleanup function.
 */
export function attachGlobalInputUx(): () => void {
  const CLEARED_ATTR = 'data-kca-cleared-zero';
  const CLEAR_JUST_MOUSE_DOWN = new WeakSet<HTMLElement>();

  const handleMouseDown = (e: MouseEvent) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && isNavigableField(target)) {
      if (document.activeElement !== target) {
        CLEAR_JUST_MOUSE_DOWN.add(target);
      }
    }
  };

  const handleMouseUp = (e: MouseEvent) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && CLEAR_JUST_MOUSE_DOWN.has(target)) {
      CLEAR_JUST_MOUSE_DOWN.delete(target);
      // Prevent Chrome from immediately collapsing text selection on click into non-zero text inputs
      const type = (target.type || 'text').toLowerCase();
      if (type === 'text' && target.value.length > 0 && !target.hasAttribute(CLEARED_ATTR)) {
        // Keep user cursor placement natural for long text editing; do nothing aggressive
      }
    }
  };

  const handleFocusIn = (e: FocusEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || !isNavigableField(target)) return;

    const type = (target.type || 'text').toLowerCase();
    if (shouldClearOnFocus(target.tagName, type, target.value)) {
      target.setAttribute(CLEARED_ATTR, target.value);
      setNativeInputValue(target, '');
      return;
    }

    // For non-zero numeric inputs, select the value so typing replaces it in one keystroke
    // while keeping ArrowUp/ArrowDown working natively.
    if (type === 'number' && target.value.length > 0) {
      window.setTimeout(() => {
        if (document.activeElement === target) {
          try {
            target.select();
          } catch {
            // Ignore browsers that disallow select() on number inputs
          }
        }
      }, 0);
    }
  };

  const handleInput = (e: Event) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && target.hasAttribute(CLEARED_ATTR)) {
      target.removeAttribute(CLEARED_ATTR);
    }
  };

  const handleFocusOut = (e: FocusEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    const prevZero = target.getAttribute(CLEARED_ATTR);
    if (prevZero !== null) {
      target.removeAttribute(CLEARED_ATTR);
      if (target.value === '') {
        setNativeInputValue(target, prevZero);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;

    // If user presses ArrowUp/ArrowDown on a zero input we cleared on focus,
    // restore the original "0" right before native stepping runs so 1 press jumps to 1 (or step).
    if (
      (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
      target instanceof HTMLInputElement &&
      target.hasAttribute(CLEARED_ATTR)
    ) {
      const prevZero = target.getAttribute(CLEARED_ATTR) ?? '0';
      target.removeAttribute(CLEARED_ATTR);
      if (target.value === '') {
        setNativeInputValue(target, prevZero);
      }
      return;
    }

    // Enter / Shift+Enter -> move to next / previous input field
    if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (!isNavigableField(target)) return;

    const scope = findScopeRoot(target);
    const fields = collectNavigableFields(scope);
    const currentIndex = fields.indexOf(target);
    if (currentIndex === -1) return;

    const direction: 1 | -1 = e.shiftKey ? -1 : 1;
    const nextIndex = getNextFieldIndex(currentIndex, fields.length, direction);

    if (nextIndex === null) {
      // Allow native form submit on the last field inside a <form>
      return;
    }

    e.preventDefault();
    const nextField = fields[nextIndex];
    nextField.focus();
    try {
      nextField.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } catch {
      // Ignore scrollIntoView errors in older browsers
    }
  };

  document.addEventListener('mousedown', handleMouseDown, true);
  document.addEventListener('mouseup', handleMouseUp, true);
  document.addEventListener('focusin', handleFocusIn, true);
  document.addEventListener('input', handleInput, true);
  document.addEventListener('focusout', handleFocusOut, true);
  document.addEventListener('keydown', handleKeyDown, true);

  return () => {
    document.removeEventListener('mousedown', handleMouseDown, true);
    document.removeEventListener('mouseup', handleMouseUp, true);
    document.removeEventListener('focusin', handleFocusIn, true);
    document.removeEventListener('input', handleInput, true);
    document.removeEventListener('focusout', handleFocusOut, true);
    document.removeEventListener('keydown', handleKeyDown, true);
  };
}
