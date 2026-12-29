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
  direction: 1 | -1 = 1,
  wrap = false
): number | null {
  if (total <= 0 || currentIndex < 0 || currentIndex >= total) return null;
  const next = currentIndex + direction;
  if (next < 0) return wrap ? total - 1 : null;
  if (next >= total) return wrap ? 0 : null;
  return next;
}

export function shouldClearOnFocus(tagName: string, inputType: string, value: string): boolean {
  if (tagName.toLowerCase() !== 'input') return false;
  const type = (inputType || 'text').toLowerCase();
  if (type !== 'number') return false;
  return isZeroNumericString(value);
}

export function shouldStepBackOnArrowLeft(
  inputType: string,
  value: string,
  selectionStart: number | null,
  selectionEnd: number | null,
  hadClearedZero: boolean
): boolean {
  const type = (inputType || 'text').toLowerCase();
  if (type === 'number') {
    return value === '' || hadClearedZero;
  }
  if (value === '') return true;
  if (selectionStart !== null && selectionEnd !== null) {
    return selectionStart === 0 && selectionEnd === 0;
  }
  return false;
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

function findScopeRoot(target: HTMLElement): { root: HTMLElement; isForm: boolean } {
  const form = target.closest('form');
  if (form instanceof HTMLElement) return { root: form, isForm: true };
  const dialog = target.closest('[role="dialog"]');
  if (dialog instanceof HTMLElement) return { root: dialog, isForm: false };
  const main = target.closest('main');
  if (main instanceof HTMLElement) return { root: main, isForm: false };
  return { root: document.body, isForm: false };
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

  const ARROW_LEFT_READY = new WeakSet<HTMLInputElement>();

  const clearZeroNowAndAfterRender = (target: HTMLInputElement) => {
    const type = (target.type || 'text').toLowerCase();
    if (!shouldClearOnFocus(target.tagName, type, target.value)) return false;

    const orig = target.value;
    target.setAttribute(CLEARED_ATTR, orig);
    setNativeInputValue(target, '');

    const enforceClear = () => {
      if (document.activeElement === target && target.hasAttribute(CLEARED_ATTR) && isZeroNumericString(target.value)) {
        setNativeInputValue(target, '');
      }
    };
    queueMicrotask(enforceClear);
    window.requestAnimationFrame(enforceClear);
    return true;
  };

  const moveFocus = (target: HTMLInputElement | HTMLSelectElement, direction: 1 | -1): boolean => {
    const { root, isForm } = findScopeRoot(target);
    const fields = collectNavigableFields(root);
    const currentIndex = fields.indexOf(target);
    if (currentIndex === -1) return false;

    // Allow tables to auto-append a new row when pressing Enter forward on the final cell
    if (direction === 1 && target.hasAttribute('data-kca-enter-append')) {
      const appendEvent = new CustomEvent('kca-enter-append', {
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(appendEvent);
      return true;
    }

    const nextIndex = getNextFieldIndex(currentIndex, fields.length, direction, !isForm);
    if (nextIndex === null) {
      return false;
    }

    const nextField = fields[nextIndex];
    nextField.focus();
    try {
      nextField.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } catch {
      // Ignore scrollIntoView errors in older browsers
    }
    return true;
  };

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
    }
  };

  const handleFocusIn = (e: FocusEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || !isNavigableField(target)) return;
    ARROW_LEFT_READY.delete(target);

    if (clearZeroNowAndAfterRender(target)) {
      return;
    }

    const type = (target.type || 'text').toLowerCase();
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
    if (target instanceof HTMLInputElement) {
      ARROW_LEFT_READY.delete(target);
      if (target.hasAttribute(CLEARED_ATTR)) {
        target.removeAttribute(CLEARED_ATTR);
      }
    }
  };

  const handleFocusOut = (e: FocusEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    ARROW_LEFT_READY.delete(target);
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

    if (e.key === 'ArrowRight' && target instanceof HTMLInputElement) {
      ARROW_LEFT_READY.delete(target);
    }

    // ArrowLeft at empty field / cursor start (or 2nd press on numeric field) -> jump back to previous column
    if (
      e.key === 'ArrowLeft' &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      !e.shiftKey &&
      !e.isComposing &&
      target instanceof HTMLInputElement &&
      isNavigableField(target)
    ) {
      let selStart: number | null = null;
      let selEnd: number | null = null;
      try {
        selStart = target.selectionStart;
        selEnd = target.selectionEnd;
      } catch {
        // Ignore on number/date inputs
      }
      const inputType = (target.type || 'text').toLowerCase();
      if (
        shouldStepBackOnArrowLeft(
          inputType,
          target.value,
          selStart,
          selEnd,
          target.hasAttribute(CLEARED_ATTR)
        ) ||
        (inputType === 'number' && ARROW_LEFT_READY.has(target))
      ) {
        ARROW_LEFT_READY.delete(target);
        if (moveFocus(target, -1)) {
          e.preventDefault();
        }
      } else if (inputType === 'number') {
        ARROW_LEFT_READY.add(target);
      }
      return;
    }

    // Enter / Shift+Enter -> move to next / previous input field
    if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (!isNavigableField(target)) return;

    const direction: 1 | -1 = e.shiftKey ? -1 : 1;
    if (moveFocus(target, direction)) {
      e.preventDefault();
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
