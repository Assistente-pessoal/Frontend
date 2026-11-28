import assert from 'node:assert/strict';
import test from 'node:test';

import type { ApiReminder } from '../src/services/reminders-api';
import { formatRemindAt, isOverdue, priorityLabel, sortReminders } from '../src/utils/reminder-format';

function reminder(id: string, remindAt: string | null, createdAt = '2026-01-01T00:00:00.000Z'): ApiReminder {
  return {
    id,
    title: `Lembrete ${id}`,
    description: null,
    remindAt,
    priority: 'MEDIUM',
    recurrence: 'ONCE',
    status: 'ACTIVE',
    categoryIds: [],
    createdAt,
  };
}

// Regra: com data primeiro (mais próxima antes); sem data por último (mais novo antes).
test('regra de negócio: ordenação dos lembretes', () => {
  const list = [
    reminder('sem-data-antigo', null, '2026-01-01T00:00:00.000Z'),
    reminder('depois', '2026-12-10T10:00:00.000Z'),
    reminder('sem-data-novo', null, '2026-03-01T00:00:00.000Z'),
    reminder('antes', '2026-12-01T10:00:00.000Z'),
  ];
  assert.deepEqual(
    sortReminders(list).map((r) => r.id),
    ['antes', 'depois', 'sem-data-novo', 'sem-data-antigo'],
  );
  // a ordenação não pode alterar a lista original
  assert.equal(list[0].id, 'sem-data-antigo');
});

// Regra: só está atrasado quem tem data válida anterior ao momento atual.
test('regra de negócio: lembrete atrasado', () => {
  const now = Date.parse('2026-06-15T12:00:00.000Z');
  assert.equal(isOverdue('2026-06-15T11:59:59.000Z', now), true);
  assert.equal(isOverdue('2026-06-15T12:00:01.000Z', now), false);
  assert.equal(isOverdue(null, now), false);
  assert.equal(isOverdue('data-invalida', now), false);
});

// Regra: data ausente/inválida vira "Sem data definida"; prioridades em português.
test('exibição de datas e prioridades', () => {
  assert.equal(formatRemindAt(null), 'Sem data definida');
  assert.equal(formatRemindAt('nao-e-data'), 'Sem data definida');
  assert.match(formatRemindAt('2026-06-15T12:00:00'), /^15\/06\/2026 às 12:00$/);
  assert.deepEqual(
    (['HIGH', 'MEDIUM', 'LOW'] as const).map(priorityLabel),
    ['Alta', 'Média', 'Baixa'],
  );
});
