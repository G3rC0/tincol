import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react'

import { auditService } from '../../services/auditService'

const FILTROS_INICIALES = {
  usuario_id: '',
  evento: '',
  desde: '',
  hasta: '',
}

const LIMITE = 20

const formatoFecha = new Intl.DateTimeFormat('es-BO', {
  timeZone: 'America/La_Paz',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function siguienteDia(fecha) {
  const dia = new Date(`${fecha}T00:00:00Z`)
  dia.setUTCDate(dia.getUTCDate() + 1)
  return dia.toISOString().slice(0, 10)
}

export default function AdminAuditPage() {
  const [filtros, setFiltros] = useState({
    ...FILTROS_INICIALES,
  })

  const [aplicados, setAplicados] = useState({})
  const [pagina, setPagina] = useState(1)
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [errorFiltro, setErrorFiltro] = useState('')

  const [datos, setDatos] = useState({
    registros: [],
    total: 0,
    pagina: 1,
    total_paginas: 0,
  })

  useEffect(() => {
    let activo = true

    async function cargar() {
      setLoading(true)
      setError('')

      try {
        const resultado = await auditService.listar({
          ...aplicados,
          pagina,
          limite: LIMITE,
        })

        if (activo) {
          setDatos(resultado)
        }
      } catch (err) {
        if (activo) {
          setError(
            err.message ||
            'No se pudieron cargar los registros'
          )
        }
      } finally {
        if (activo) setLoading(false)
      }
    }

    cargar()

    return () => {
      activo = false
    }
  }, [aplicados, pagina, version])

  function actualizar(campo, valor) {
    setFiltros((prev) => ({
      ...prev,
      [campo]: valor,
    }))
  }

  function buscar(e) {
    e.preventDefault()
    setErrorFiltro('')

    if (
      filtros.usuario_id &&
      (
        !/^[1-9]\d*$/.test(filtros.usuario_id) ||
        Number(filtros.usuario_id) > 2147483647
      )
    ) {
      setErrorFiltro('El ID del usuario debe ser válido.')
      return
    }

    if (
      filtros.desde &&
      filtros.hasta &&
      filtros.desde > filtros.hasta
    ) {
      setErrorFiltro('El rango de fechas es inválido.')
      return
    }

    setPagina(1)

    setAplicados({
      usuario_id: filtros.usuario_id,
      evento: filtros.evento,
      desde: filtros.desde
        ? `${filtros.desde}T00:00:00-04:00`
        : '',
      hasta: filtros.hasta
        ? `${siguienteDia(filtros.hasta)}T00:00:00-04:00`
        : '',
    })
  }

  function limpiar() {
    setFiltros({ ...FILTROS_INICIALES })
    setAplicados({})
    setErrorFiltro('')
    setPagina(1)
  }

  return (
    <section className="audit-page">
      <header className="audit-header">
        <div>
          <h1>
            <ShieldCheck size={24} />
            Auditoría de accesos
          </h1>

          <p>
            Historial de ingresos y salidas de usuarios.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-white btn-sm"
          disabled={loading}
          onClick={() => setVersion((v) => v + 1)}
        >
          <RefreshCw size={16} />
          Actualizar
        </button>
      </header>

      <form className="audit-filters" onSubmit={buscar}>
        <div className="input-group">
          <label htmlFor="audit-user">
            ID del usuario
          </label>

          <input
            id="audit-user"
            className="input"
            type="number"
            min="1"
            max="2147483647"
            placeholder="Todos"
            value={filtros.usuario_id}
            onChange={(e) =>
              actualizar('usuario_id', e.target.value)
            }
          />
        </div>

        <div className="input-group">
          <label htmlFor="audit-event">Evento</label>

          <select
            id="audit-event"
            className="input"
            value={filtros.evento}
            onChange={(e) =>
              actualizar('evento', e.target.value)
            }
          >
            <option value="">Todos</option>
            <option value="INGRESO">Ingreso</option>
            <option value="SALIDA">Salida</option>
          </select>
        </div>

        <div className="input-group">
          <label htmlFor="audit-from">Desde</label>

          <input
            id="audit-from"
            className="input"
            type="date"
            value={filtros.desde}
            onChange={(e) =>
              actualizar('desde', e.target.value)
            }
          />
        </div>

        <div className="input-group">
          <label htmlFor="audit-to">Hasta</label>

          <input
            id="audit-to"
            className="input"
            type="date"
            value={filtros.hasta}
            onChange={(e) =>
              actualizar('hasta', e.target.value)
            }
          />
        </div>

        <div className="audit-actions">
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={loading}
          >
            <Search size={16} />
            Buscar
          </button>

          <button
            type="button"
            className="btn btn-white btn-sm"
            onClick={limpiar}
            disabled={loading}
          >
            Limpiar
          </button>
        </div>
      </form>

      {errorFiltro && (
        <p className="auth-error" role="alert">
          <AlertTriangle size={16} />
          {errorFiltro}
        </p>
      )}

      {error ? (
        <p className="auth-error" role="alert">
          <AlertTriangle size={16} />
          {error}
        </p>
      ) : loading ? (
        <p role="status">Cargando registros...</p>
      ) : (
        <>
          <p className="audit-total">
            Total de registros: {datos.total}
          </p>

          <div className="audit-table-wrap">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Evento</th>
                  <th>Dirección IP</th>
                  <th>Navegador</th>
                  <th>Fecha y hora</th>
                </tr>
              </thead>

              <tbody>
                {datos.registros.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      No se encontraron registros.
                    </td>
                  </tr>
                ) : (
                  datos.registros.map((registro) => (
                    <tr key={registro.id}>
                      <td>{registro.id}</td>

                      <td>
                        {registro.usuario}
                        <small>
                          ID: {registro.usuario_id}
                        </small>
                      </td>

                      <td>{registro.rol}</td>

                      <td>
                        <span
                          className={
                            registro.evento === 'INGRESO'
                              ? 'audit-event audit-in'
                              : 'audit-event audit-out'
                          }
                        >
                          {registro.evento}
                        </span>
                      </td>

                      <td>{registro.ip}</td>
                      <td>{registro.navegador}</td>
                      <td>
                        {formatoFecha.format(
                          new Date(registro.fecha_hora)
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="audit-pagination">
            <button
              type="button"
              className="btn btn-white btn-sm"
              disabled={pagina <= 1}
              onClick={() =>
                setPagina((p) => Math.max(1, p - 1))
              }
            >
              <ChevronLeft size={16} />
              Anterior
            </button>

            <span>
              Página {pagina} de{' '}
              {Math.max(1, datos.total_paginas)}
            </span>

            <button
              type="button"
              className="btn btn-white btn-sm"
              disabled={pagina >= datos.total_paginas}
              onClick={() => setPagina((p) => p + 1)}
            >
              Siguiente
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
