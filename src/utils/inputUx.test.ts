import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextFieldIndex,
  isZeroNumericString,
  shouldClearOnFocus,
  shouldStepBackOnArrowLeft,
} from './inputUx';

test('isZeroNumericString detects default zero strings accurately', () => {
  assert.equal(isZeroNumericString('0'), true);
  assert.equal(isZeroNumericString('0.0'), true);
  assert.equal(isZeroNumericString('0.00'), true);
  assert.equal(isZeroNumericString(' 0 '), true);
  assert.equal(isZeroNumericString('-0'), true);

  assert.equal(isZeroNumericString(''), false);
  assert.equal(isZeroNumericString('0.5'), false);
  assert.equal(isZeroNumericString('10'), false);
  assert.equal(isZeroNumericString('100.00'), false);
  assert.equal(isZeroNumericString('abc'), false);
});

test('shouldClearOnFocus only clears numeric zero inputs', () => {
  assert.equal(shouldClearOnFocus('INPUT', 'number', '0'), true);
  assert.equal(shouldClearOnFocus('input', 'number', '0.00'), true);
  assert.equal(shouldClearOnFocus('INPUT', 'number', '45'), false);
  assert.equal(shouldClearOnFocus('INPUT', 'text', '0'), false);
  assert.equal(shouldClearOnFocus('TEXTAREA', 'text', '0'), false);
});

test('getNextFieldIndex moves forward and backward safely within bounds and wraps when requested', () => {
  assert.equal(getNextFieldIndex(0, 5, 1), 1);
  assert.equal(getNextFieldIndex(3, 5, 1), 4);
  assert.equal(getNextFieldIndex(4, 5, 1), null);
  assert.equal(getNextFieldIndex(4, 5, 1, true), 0);
  assert.equal(getNextFieldIndex(2, 5, -1), 1);
  assert.equal(getNextFieldIndex(0, 5, -1), null);
  assert.equal(getNextFieldIndex(0, 5, -1, true), 4);
  assert.equal(getNextFieldIndex(-1, 5, 1), null);
  assert.equal(getNextFieldIndex(0, 0, 1), null);
});

test('shouldStepBackOnArrowLeft steps backward on empty/zero numeric or text caret-0', () => {
  assert.equal(shouldStepBackOnArrowLeft('number', '', null, null, true), true);
  assert.equal(shouldStepBackOnArrowLeft('number', '25', null, null, false), false);
  assert.equal(shouldStepBackOnArrowLeft('text', '', 0, 0, false), true);
  assert.equal(shouldStepBackOnArrowLeft('text', 'abc', 0, 0, false), true);
  assert.equal(shouldStepBackOnArrowLeft('text', 'abc', 2, 2, false), false);
  assert.equal(shouldStepBackOnArrowLeft('text', 'abc', 0, 3, false), false);
});
