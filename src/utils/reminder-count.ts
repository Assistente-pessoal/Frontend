/** Texto do contador de lembretes: "Nenhum lembrete", "1 lembrete" ou "N lembretes". */
export function reminderCountLabel(count: number): string {
  if (count <= 0) return 'Nenhum lembrete';
  return `${count} lembretes`;
}
