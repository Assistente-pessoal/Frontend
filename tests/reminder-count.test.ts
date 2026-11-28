import assert from 'node:assert/strict';
import test from 'node:test';

import { reminderCountLabel } from '../src/utils/reminder-count';

test('contador usa "Nenhum lembrete" quando não há lembretes', () => {
  assert.equal(reminderCountLabel(0), 'Nenhum lembrete');
});

test('contador usa singular para 1 e plural para 2 ou mais', () => {
  assert.equal(reminderCountLabel(1), '1 lembrete');
  assert.equal(reminderCountLabel(5), '5 lembretes');
});
