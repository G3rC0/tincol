import { passwordStrength } from '../utils/passwordStrength'

export default function PasswordStrength({ password }) {
  const level = passwordStrength(password)

  if (!password) return null

  const labels = ['', 'Débil', 'Intermedia', 'Fuerte']
  const colors = ['', '#dc2626', '#ca8a04', '#16a34a']

  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', gap: 5 }}>
        {[1, 2, 3].map((segment) => (
          <div
            key={segment}
            style={{
              flex: 1,
              height: 5,
              borderRadius: 4,
              backgroundColor:
                segment <= level ? colors[level] : '#d1d5db',
            }}
          />
        ))}
      </div>

      <p
        aria-live="polite"
        style={{
          color: colors[level],
          fontSize: 13,
          marginTop: 5,
          fontWeight: 600,
        }}
      >
        Seguridad: {labels[level]}
      </p>
    </div>
  )
}
