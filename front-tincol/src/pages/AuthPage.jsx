import LoginLockout from '../components/LoginLockout'
import Turnstile from '../components/Turnstile'
import PasswordStrength from '../components/PasswordStrength'
import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LogIn, UserPlus, Eye, EyeOff, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { validateEmail } from '../utils/validateEmail'

export default function AuthPage() {
  const [bloqueos, setBloqueos] = useState({})
  const [ahora, setAhora] = useState(Date.now())

  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)

  const resetCaptcha = () => {
    setCaptchaToken('')
    setCaptchaKey((n) => n + 1)
  }

  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { login, register, isAuthenticated } = useAuth()

  // El parámetro ?mode=login o ?mode=register controla qué tab está activa
  const [mode, setMode] = useState(searchParams.get('mode') === 'register' ? 'register' : 'login')

  // Campos del formulario
  const [name,            setName]            = useState('')
  const [email,           setEmail]           = useState('')
  const [password,        setPassword]        = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPass,        setShowPass]        = useState(false)

  // Estado de UI
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])

  const emailNormalizado = email.trim().toLowerCase()

  const segundosBloqueo = Math.max(
    0,
    Math.ceil(
      ((bloqueos[emailNormalizado] || 0) - ahora) / 1000
    )
  )

  useEffect(() => {
    const timer = setInterval(() => {
      setAhora(Date.now())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  function registrarBloqueo(result, correo) {
    if (
      result.codigo === 'CUENTA_BLOQUEADA' &&
      Number.isFinite(result.retryAfter) &&
      result.retryAfter > 0
    ) {
      const tiempo = Math.min(result.retryAfter, 300)
      const fecha = Date.now() + tiempo * 1000

      setAhora(Date.now())

      setBloqueos((prev) => ({
        ...prev,
        [correo.trim().toLowerCase()]: fecha,
      }))

      return true
    }

    return false
  }

  const switchMode = (newMode) => {
    if (loading) return
    resetCaptcha()
    setMode(newMode)
    setError('')
    setSuccess('')
    setName(''); setEmail(''); setPassword(''); setConfirmPassword('')
  }

  /* ── Submit Login ── */
  const handleLogin = async (e) => {
    e.preventDefault()

    if (loading || segundosBloqueo > 0) return
    setError(''); setLoading(true)

    if (!email || !password) {
      setError('Completa todos los campos')
      setLoading(false); return
    }

    // 2. NUEVO: Validación de formato de email en Login
    if (!validateEmail(email.trim())) {
      setError('Por favor, ingresa un formato de email válido (ej: tu@email.com)')
      setLoading(false); return
    }

    if (!captchaToken) {
      setError('Completa la verificación CAPTCHA')
      setLoading(false)
      return
    }

    const result = await login(email.trim(), password, captchaToken)
    resetCaptcha()

    if (registrarBloqueo(result, email)) {
      setError('')
      setPassword('')
      setLoading(false)
      return
    }
    setLoading(false)

    if (!result.success) {
      setError(result.error)
    } else {
      setSuccess('¡Bienvenido/a de vuelta! Redirigiendo...')
      setTimeout(() => navigate('/'), 800)
    }
  }

  /* ── Submit Registro ── */
  const handleRegister = async (e) => {
    e.preventDefault()
    setError(''); setLoading(true)

    if (!name || !email || !password || !confirmPassword) {
      setError('Completa todos los campos'); setLoading(false); return
    }
    
    // 3. NUEVO: Validación de longitud mínima para el nombre
    if (name.trim().length < 3) {
      setError('El nombre debe tener al menos 3 caracteres'); setLoading(false); return
    }

    // 4. NUEVO: Validación de formato de email en Registro
    if (!validateEmail(email.trim())) {
      setError('Por favor, ingresa un formato de email válido (ej: tu@email.com)')
      setLoading(false); return
    }

    if (password.length < 12) {
      setError('La contraseña debe tener al menos 12 caracteres'); setLoading(false); return
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden'); setLoading(false); return
    }

    if (!captchaToken) {
      setError('Completa la verificación CAPTCHA')
      setLoading(false)
      return
    }

    const result = await register(name.trim(), email.trim(), password, captchaToken)
    resetCaptcha()

    if (result.registered && !result.success) {
      setMode('login')
      setPassword('')
      setConfirmPassword('')
      setLoading(false)
      setSuccess('Cuenta creada. Ahora inicia sesión.')
      if (!registrarBloqueo(result, email)) {
        setError(result.error)
      } else {
        setError('')
      }
      return
    }
    setLoading(false)

    if (!result.success) {
      setError(result.error)
    } else {
      setSuccess('¡Cuenta creada! Bienvenido/a a la Colmena. Redirigiendo...')
      setTimeout(() => navigate('/'), 800)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-box">
        {/* Tabs */}
        <div className="auth-tabs">
          <button
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            <LogIn size={15} className="auth-tab-icon" />
            Iniciar sesión
          </button>
          <button
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            <UserPlus size={15} className="auth-tab-icon" />
            Registrarse
          </button>
        </div>

        {/* ── Formulario Login ── */}
        {mode === 'login' && (
          <form className="auth-form" onSubmit={handleLogin} noValidate>
            <div>
              <h2 className="auth-title">¡Hola de nuevo!</h2>
              <p className="auth-subtitle">Ingresa a tu cuenta para continuar comprando.</p>
            </div>

            {error   && <p className="auth-error"><AlertTriangle size={16} /> {error}</p>}
            {success && <p className="auth-success"><CheckCircle2 size={16} /> {success}</p>}

            <div className="input-group">
              <label className="input-label" htmlFor="login-email">Email</label>
              <input
                id="login-email"
                className="input"
                type="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="login-password">Contraseña</label>
              <div className="input-wrap">
                <input
                  id="login-password"
                  className="input input-with-toggle"                  
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="input-toggle"
                  aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <Turnstile
              key={captchaKey}
              onVerify={setCaptchaToken}
            />

            <p className="auth-switch">
              <Link
                to="/recuperar-password"
                className="auth-switch-btn"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </p>

            <LoginLockout seconds={segundosBloqueo} />

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={loading || !captchaToken || segundosBloqueo > 0}
            >
              {segundosBloqueo > 0 ? 'Ingreso bloqueado' : loading ? 'Ingresando...' : <><LogIn size={18} /> Ingresar</>}
            </button>

            <p className="auth-switch">
              ¿No tienes cuenta?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="auth-switch-btn"
              >
                Regístrate gratis
              </button>
            </p>
          </form>
        )}

        {/* ── Formulario Registro ── */}
        {mode === 'register' && (
          <form className="auth-form" onSubmit={handleRegister} noValidate>
            <div>
              <h2 className="auth-title">¡Únete a la Colmena!</h2>
              <p className="auth-subtitle">Crea tu cuenta y accede a beneficios exclusivos.</p>
            </div>

            {error   && <p className="auth-error"><AlertTriangle size={16} /> {error}</p>}
            {success && <p className="auth-success"><CheckCircle2 size={16} /> {success}</p>}

            <div className="input-group">
              <label className="input-label" htmlFor="reg-name">Nombre completo</label>
              <input
                id="reg-name"
                className="input"
                type="text"
                placeholder="Tu nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="reg-email">Email</label>
              <input
                id="reg-email"
                className="input"
                type="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="reg-password">Contraseña</label>
              <div className="input-wrap">
                <input
                  id="reg-password"
                  className="input input-with-toggle"
                  type={showPass ? 'text' : 'password'}
                  placeholder="Mínimo 12 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="input-toggle"
                  aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <PasswordStrength password={password} />

            <div className="input-group">
              <label className="input-label" htmlFor="reg-confirm">Confirmar contraseña</label>
              <input
                id="reg-confirm"
                className="input"
                type={showPass ? 'text' : 'password'}
                placeholder="Repite tu contraseña"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>

            <Turnstile
              key={captchaKey}
              onVerify={setCaptchaToken}
            />

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={loading || !captchaToken}
            >
              {loading ? 'Creando cuenta...' : <><UserPlus size={18} /> Crear cuenta</>}
            </button>

            <p className="auth-switch">
              ¿Ya tienes cuenta?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="auth-switch-btn"              
              >
                Inicia sesión
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  )
}