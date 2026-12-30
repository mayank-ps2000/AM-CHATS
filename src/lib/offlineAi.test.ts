import test from 'node:test';
import assert from 'node:assert/strict';
import { generateOfflineAIReply, safeEvalMath } from './offlineAi.ts';

test('safeEvalMath evaluates arithmetic safely with operator precedence', () => {
  assert.equal(safeEvalMath('2 + 3 * 4'), 14);
  assert.equal(safeEvalMath('(1250 * 1.18) + 45'), 1520);
  assert.equal(safeEvalMath('2^5'), 32);
  assert.equal(safeEvalMath('10 / 0'), null);
  assert.equal(safeEvalMath('process.exit(1)'), null);
});

test('offline AI answers math, unit conversion, drafts, translation, and app guides', () => {
  const mathReply = generateOfflineAIReply({ prompt: 'Calculate 120 * 5' });
  assert.match(mathReply, /600/);

  const unitReply = generateOfflineAIReply({ prompt: '10 km to mi' });
  assert.match(unitReply, /6\.21/);

  const draftReply = generateOfflineAIReply({ prompt: 'Draft a warm birthday wish' });
  assert.match(draftReply, /Happy Birthday/i);

  const transReply = generateOfflineAIReply({ prompt: 'Translate "See you at 7 PM"' });
  assert.match(transReply, /Hindi/i);
  assert.match(transReply, /Spanish/i);

  const guideReply = generateOfflineAIReply({ prompt: 'How do linked devices and QR code work?' });
  assert.match(guideReply, /14 days/i);
  assert.match(guideReply, /4 additional devices/i);
});
