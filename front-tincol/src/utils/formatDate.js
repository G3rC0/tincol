/**
 * formatDateTime('2026-12-03T14:30:00Z') → "3 dic 2026, 10:30"
 * Usa la zona horaria del navegador.
 */
export function formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-BO', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}