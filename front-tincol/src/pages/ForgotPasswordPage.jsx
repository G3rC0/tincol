import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, ArrowLeft, CheckCircle2, AlertTriangle } from 'lucide-react'
import { accountService } from '../services/accountService'
import { validateEmail } from '../utils/validateEmail'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()

    if (loading || success) return

    setError('')

    const correo = email.trim().toLowerCase()

    if (!validateEmail(correo) ||
        correo.length > 254 ||
        !/^[\x21-\x7E]+$/.test(correo)) {
      setError('Ingresa un correo electrónico válido.')
      return
    }

    setLoading(true)

    try {
      await accountService.solicitarRecuperacion(correo)
      setSuccess(true)
    } catch (err) {
      setError(
        err.status === 429
          ? 'Demasiadas solicitudes. Intenta más tarde.'
          : 'No se pudo procesar la solicitud. Intenta nuevamente.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-box">
        <form
          className="auth-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <div>
            <h2 className="auth-title">
              Recuperar contraseña
            </h2>

            <p className="auth-subtitle">
              Ingresa el correo asociado a tu cuenta Tincol.
            </p>
          </div>

          {error && (
            <p className="auth-error" role="alert">
              <AlertTriangle size={18} />
              {error}
            </p>
          )}

          {success ? (
            <div className="auth-success" role="status">
              <CheckCircle2 size={20} />
              <div>
                Si tu cuenta es elegible, recibirás
                las instrucciones por correo electrónico.
                Revisa también tu carpeta de spam.
              </div>
            </div>
          ) : (
            <>
              <div className="input-group">
                <label
                  className="input-label"
                  htmlFor="recovery-email"
                >
                  Correo electrónico
                </label>

                <input
                  id="recovery-email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  placeholder="tu@email.com"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full btn-lg"
                disabled={loading}
              >
                <Mail size={18} />
                {loading ? 'Enviando...' : 'Enviar instrucciones'}
              </button>
            </>
          )}

          <Link
            to="/auth?mode=login"
            className="auth-switch auth-switch-btn"
          >
            <ArrowLeft size={15} />
            {' '}Volver al inicio de sesión
          </Link>
        </form>
      </div>
    </div>
  )
}
