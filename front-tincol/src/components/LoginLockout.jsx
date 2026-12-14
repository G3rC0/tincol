import { Lock, Clock } from 'lucide-react'

export default function LoginLockout({ seconds }) {
  if (seconds <= 0) return null

  const minutes = String(
    Math.floor(seconds / 60)
  ).padStart(2, '0')

  const remaining = String(
    seconds % 60
  ).padStart(2, '0')

  return (
    <div
      role="status"
      style={{
        backgroundColor: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: 10,
        padding: 16,
        color: '#991b1b',
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontWeight: 600,
      }}>
        <Lock size={20} />
        Cuenta bloqueada temporalmente
      </div>

      <p style={{
        fontSize: 13,
        marginTop: 8,
      }}>
        Alcanzaste el límite de 3 intentos fallidos.
        Espera antes de volver a ingresar.
      </p>

      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10,
        fontSize: 32,
        fontWeight: 700,
        fontVariantNumeric: 'tabular-nums',
        margin: '12px 0',
      }}>
        <Clock size={24} />
        <span aria-label="Tiempo restante">
          {minutes}:{remaining}
        </span>
      </div>

      <p style={{
        textAlign: 'center',
        fontSize: 12,
      }}>
        El acceso se habilitará automáticamente.
      </p>
    </div>
  )
}
