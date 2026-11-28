import { API_BASE_URL, API_TIMEOUT_MS, connectionHint } from './api-config';
import { expireSessionIfCurrent, getAccessToken } from './auth-token';
import { HttpTransportError, requestJson } from './http-client';
import { VoxApiHttpError } from './vox-api';
import { apiErrorMessage } from '@/utils/api-errors';

export type ReminderPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type ReminderRecurrence = 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type ReminderStatus = 'ACTIVE' | 'COMPLETED' | 'LOST';

export type ApiReminder = {
  id: string;
  title: string;
  description: string | null;
  remindAt: string | null;
  priority: ReminderPriority;
  recurrence: ReminderRecurrence;
  status: ReminderStatus;
  categoryIds: string[];
  createdAt: string;
};

function parseReminder(value: unknown, index: number): ApiReminder {
  const invalid = (): never => {
    throw new Error(`A Agenda API retornou um lembrete inválido (item ${index + 1}). Confira se frontend e backend usam a mesma versão do contrato.`);
  };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const r = value as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim() || typeof r.title !== 'string' || !r.title.trim()) return invalid();
  if (r.description !== null && typeof r.description !== 'string') return invalid();
  if (r.remindAt !== null && typeof r.remindAt !== 'string') return invalid();
  if (!['LOW', 'MEDIUM', 'HIGH'].includes(r.priority as string)) return invalid();
  if (!['ONCE', 'DAILY', 'WEEKLY', 'MONTHLY'].includes(r.recurrence as string)) return invalid();
  if (!['ACTIVE', 'COMPLETED', 'LOST'].includes(r.status as string)) return invalid();
  if (!Array.isArray(r.categoryIds) || !r.categoryIds.every((id) => typeof id === 'string')) return invalid();
  if (typeof r.createdAt !== 'string' || !r.createdAt) return invalid();
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    remindAt: r.remindAt,
    priority: r.priority as ReminderPriority,
    recurrence: r.recurrence as ReminderRecurrence,
    status: r.status as ReminderStatus,
    categoryIds: r.categoryIds as string[],
    createdAt: r.createdAt,
  };
}

export async function listReminders(
  status: ReminderStatus = 'ACTIVE',
  options: { signal?: AbortSignal } = {},
): Promise<ApiReminder[]> {
  const token = getAccessToken();
  if (!token) throw new VoxApiHttpError(401, 'Entre na sua conta para ver seus lembretes.');

  let result: Awaited<ReturnType<typeof requestJson>>;
  try {
    result = await requestJson(
      `${API_BASE_URL}/reminders?status=${status}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        signal: options.signal,
      },
      { timeoutMs: API_TIMEOUT_MS },
    );
  } catch (error) {
    if (error instanceof HttpTransportError && error.kind === 'cancelled') throw error;
    if (error instanceof HttpTransportError && error.kind === 'timeout') {
      throw new Error(`A Agenda API não respondeu a tempo (${API_BASE_URL}).`);
    }
    throw new Error(`Não foi possível conectar à Agenda API (${API_BASE_URL}). ${connectionHint()}`);
  }

  const { response, payload } = result;
  if (response.status === 401) {
    expireSessionIfCurrent(token);
    throw new VoxApiHttpError(401, 'Sua sessão expirou. Entre novamente.');
  }
  if (!response.ok) {
    throw new VoxApiHttpError(
      response.status,
      apiErrorMessage(payload, `A Agenda API respondeu com HTTP ${response.status}.`),
    );
  }
  if (!Array.isArray(payload)) {
    throw new Error('A Agenda API respondeu, mas o formato da lista é inválido.');
  }
  return payload.map(parseReminder);
}
async function sendAuthorized(
  path: string,
  method: 'PATCH',
  signal?: AbortSignal,
): Promise<{ response: Response; payload: unknown; token: string }> {
  const token = getAccessToken();
  if (!token) throw new VoxApiHttpError(401, 'Entre na sua conta para continuar.');

  try {
    const { response, payload } = await requestJson(
      `${API_BASE_URL}${path}`,
      { method, headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, signal },
      { timeoutMs: API_TIMEOUT_MS },
    );
    return { response, payload, token };
  } catch (error) {
    if (error instanceof HttpTransportError && error.kind === 'cancelled') throw error;
    if (error instanceof HttpTransportError && error.kind === 'timeout') {
      throw new Error(`A Agenda API não respondeu a tempo (${API_BASE_URL}).`);
    }
    throw new Error(`Não foi possível conectar à Agenda API (${API_BASE_URL}). ${connectionHint()}`);
  }
}

export async function completeReminder(id: string, options: { signal?: AbortSignal } = {}): Promise<void> {
  const { response, payload, token } = await sendAuthorized(
    `/reminders/${encodeURIComponent(id)}/complete`,
    'PATCH',
    options.signal,
  );
  if (response.status === 401) {
    expireSessionIfCurrent(token);
    throw new VoxApiHttpError(401, 'Sua sessão expirou. Entre novamente.');
  }
  if (response.status === 404) {
    throw new VoxApiHttpError(404, 'Esse lembrete não existe mais. Atualize a lista.');
  }
  if (!response.ok) {
    throw new VoxApiHttpError(
      response.status,
      apiErrorMessage(payload, `A Agenda API respondeu com HTTP ${response.status}.`),
    );
  }
}
