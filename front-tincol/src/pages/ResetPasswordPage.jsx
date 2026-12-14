import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  KeyRound,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'

import PasswordStrength from '../components/PasswordStrength'
import { accountService } from '../services/accountService'
import { readAccountToken } from '../utils/accountToken'

export default function ResetPasswordPage({
  verification = false,
}) {
  const [token, setToken] = useState(
    () => readAccountToken(window.location.hash)
  )

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  const submitting = useRef(false)

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search
      )
    }
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()

    if (submitting.current || success || !token) return

    setError('')

    if (password.length < 12 || password.length > 128) {
      setError(
        'La contraseña debe tener entre 12 y 128 caracteres.'
      )
      return
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    submitting.current = true
    setLoading(true)

    try {
      if (verification) {
        await accountService.confirmarVerificacion(
          token,
          password
        )
      } else {
        await accountService.confirmarRecuperacion(
          token,
          password
        )
      }

      setSuccess(true)
      setPassword('')
      setConfirmPassword('')
      setToken('')
    } catch (err) {
      if ([400, 401, 403, 404, 409, 410].includes(err.status)) {
        setError(
          'No se pudo confirmar la operación. ' +
          'Comprueba la contraseña o solicita un nuevo enlace.'
        )
      } else if (err.status === 429) {
        setError(
          'Demasiadas solicitudes. Intenta más tarde.'
        )
      } else {
        setError(
          'No se pudo completar la operación. Intenta nuevamente.'
        )
      }
    } finally {
      submitting.current = false
      setLoading(false)
    }
  }

  const title = verification
    ? 'Verificar correo electrónico'
    : 'Restablecer contraseña'

  return (
    <div className="auth-page">
      <div className="auth-box">
        <form
          className="auth-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <div>
            <h2 className="auth-title">{title}</h2>

            <p className="auth-subtitle">
              {verification
                ? 'Establece tu contraseña para verificar tu cuenta.'
                : 'Establece una nueva contraseña para tu cuenta.'}
            </p>
          </div>

          {success ? (
            <div className="auth-success" role="status">
              <CheckCircle2 size={20} />

              <span>
                {verification
                  ? 'Tu correo fue verificado correctamente.'
                  : 'Tu contraseña fue actualizada correctamente.'}
                {' '}Ya puedes iniciar sesión.
              </span>
            </div>
          ) : !token ? (
            <>
              <p className="auth-error" role="alert">
                <AlertTriangle size={18} />
                El enlace es inválido o está incompleto.
              </p>

              <Link
                to="/recuperar-password"
                className="btn btn-primary btn-full"
              >
                Solicitar nuevo enlace
              </Link>
            </>
          ) : (
            <>
              {error && (
                <p className="auth-error" role="alert">
                  <AlertTriangle size={18} />
                  {error}
                </p>
              )}

              <div className="input-group">
                <label
                  htmlFor="new-password"
                  className="input-label"
                >
                  Nueva contraseña
                </label>

                <div className="input-wrap">
                  <input
                    id="new-password"
                    className="input input-with-toggle"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={128}
                    value={password}
                    disabled={loading}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />

                  <button
                    type="button"
                    className="input-toggle"
                    disabled={loading}
                    aria-label={
                      showPassword
                        ? 'Ocultar contraseña'
                        : 'Mostrar contraseña'
                    }
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword
                      ? <EyeOff size={18} />
                      : <Eye size={18} />}
                  </button>
                </div>

                <PasswordStrength password={password} />
              </div>

              <div className="input-group">
                <label
                  htmlFor="confirm-password"
                  className="input-label"
                >
                  Confirmar contraseña
                </label>

                <input
                  id="confirm-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  value={confirmPassword}
                  disabled={loading}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />

                {confirmPassword &&
                  password !== confirmPassword && (
                    <small role="status">
                      Las contraseñas no coinciden.
                    </small>
                  )}
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full btn-lg"
                disabled={
                  loading ||
                  password.length < 12 ||
                  password.length > 128 ||
                  password !== confirmPassword
                }
              >
                <KeyRound size={18} />

                {loading
                  ? 'Procesando...'
                  : verification
                    ? 'Verificar cuenta'
                    : 'Cambiar contraseña'}
              </button>

              {error && (
                <Link
                  to="/recuperar-password"
                  className="auth-switch auth-switch-btn"
                >
                  Solicitar nuevo enlace
                </Link>
              )}
            </>
          )}

          <Link
            to="/auth?mode=login"
            className={success
              ? 'btn btn-primary btn-full'
              : 'auth-switch auth-switch-btn'}
          >
            {success
              ? 'Iniciar sesión'
              : 'Volver al inicio de sesión'}
          </Link>
        </form>
      </div>
    </div>
  )
}
