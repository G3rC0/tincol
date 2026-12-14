import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ImagePlus, Trash2, Star, Save } from 'lucide-react'
import { getCategories } from '../../services/categoryService'
import {
  getAdminProductById, createProduct, updateProduct,
} from '../../services/adminProductService'
import { fileToResizedDataUrl } from '../../utils/imageToDataUrl'

import { getAdminSizes } from '../../services/adminProductService'

const MAX_IMAGES  = 5
const MAX_FILE_MB = 5

const EMPTY = { name: '', price: '', category: '', description: '', images: [], variantes: [] }

export default function AdminProductFormPage() {
  const { id } = useParams()            // si hay id → editando; si no → creando
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [form, setForm]             = useState(EMPTY)
  const [TALLAS, setTallas] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading]       = useState(true)
  const [saving, setSaving]         = useState(false)
  const [error, setError]           = useState('')
  const [notFound, setNotFound]     = useState(false)

  useEffect(() => {
    const init = async () => {
      setCategories(await getCategories())
      const tallas = await getAdminSizes()
      setTallas(tallas.filter(t => t.activo).map(t => t.nombre))
      if (isEdit) {
        const p = await getAdminProductById(id)
        if (!p) { setNotFound(true); return }
        // Los números se guardan como texto dentro del formulario (así los inputs funcionan bien)
        setForm({
          name: p.name,
          price: String(p.price),
          category: p.category,
          description: p.description || '',
          images: p.images,
          variantes: p.variantes.map((v) => ({ talla: v.talla, stock: String(v.stock) })),
        })
      }
    }
    init()
      .catch(() => setError('No se pudieron cargar los datos'))
      .finally(() => setLoading(false))
  }, [id, isEdit])

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  // Categorías activas; si el producto tiene una inactiva, se conserva en la lista
  const categoryOptions = categories.filter((c) => c.activo).map((c) => c.nombre)
  if (form.category && !categoryOptions.includes(form.category)) categoryOptions.push(form.category)

  /* ── Imágenes ── */
  const handleFiles = async (e) => {
    const files = Array.from(e.target.files)
    e.target.value = ''                    // permite volver a elegir el mismo archivo
    setError('')

    if (files.length > MAX_IMAGES - form.images.length) {
      setError(`Máximo ${MAX_IMAGES} imágenes por producto`)
      return
    }
    try {
      const urls = []
      for (const file of files) {
        if (file.size > MAX_FILE_MB * 1024 * 1024) {
          throw new Error(`"${file.name}" pesa más de ${MAX_FILE_MB} MB`)
        }
        urls.push(await fileToResizedDataUrl(file))
      }
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }))
    } catch (err) {
      setError(err.message)
    }
  }

  const removeImage = (index) =>
    setForm((f) => ({ ...f, images: f.images.filter((_, i) => i !== index) }))

  // La portada es la primera imagen
  const makeCover = (index) =>
    setForm((f) => {
      const imgs = [...f.images]
      const [chosen] = imgs.splice(index, 1)
      return { ...f, images: [chosen, ...imgs] }
    })

  /* ── Variantes ── */
  const availableTallas = TALLAS.filter((t) => !form.variantes.some((v) => v.talla === t))

  const addTalla = (talla) =>
    setForm((f) => ({ ...f, variantes: [...f.variantes, { talla, stock: '10' }] }))

  const setStock = (talla, stock) =>
    setForm((f) => ({
      ...f,
      variantes: f.variantes.map((v) => (v.talla === talla ? { ...v, stock } : v)),
    }))

  const removeTalla = (talla) =>
    setForm((f) => ({ ...f, variantes: f.variantes.filter((v) => v.talla !== talla) }))

  /* ── Guardar ── */
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      // Texto vacío → NaN, para que la validación del servicio lo rechace
      const payload = {
        ...form,
        price: form.price === '' ? NaN : Number(form.price),
        variantes: form.variantes.map((v) => ({
          talla: v.talla,
          stock: v.stock === '' ? NaN : Number(v.stock),
        })),
      }
      if (isEdit) await updateProduct(Number(id), payload)
      else await createProduct(payload)
      navigate('/admin/productos')
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  if (loading) return <p className="text-muted">Cargando...</p>

  if (notFound) {
    return (
      <div>
        <p className="auth-error">El producto no existe.</p>
        <Link to="/admin/productos" className="btn btn-white btn-sm" style={{ marginTop: 12 }}>
          <ArrowLeft size={14} /> Volver a productos
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="section-header">
        <h1 className="section-title">{isEdit ? 'Editar producto' : 'Nuevo producto'}</h1>
        <Link to="/admin/productos" className="btn btn-white btn-sm" style={{ marginLeft: 'auto' }}>
          <ArrowLeft size={14} /> Volver
        </Link>
      </div>

      {error && <p className="auth-error">{error}</p>}

      <div className="form-grid">
        {/* ── Datos básicos ── */}
        <div className="admin-card form-fields">
          <h2 className="admin-card-title">Datos del producto</h2>

          <div className="input-group">
            <label className="input-label" htmlFor="p-name">Nombre</label>
            <input id="p-name" className="input" type="text" value={form.name}
                   onChange={(e) => setField('name', e.target.value)} />
          </div>

          <div className="form-row">
            <div className="input-group">
              <label className="input-label" htmlFor="p-price">Precio (Bs.)</label>
              <input id="p-price" className="input" type="number" min="0" step="0.01"
                     value={form.price} onChange={(e) => setField('price', e.target.value)} />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="p-cat">Categoría</label>
              <select id="p-cat" className="input" value={form.category}
                      onChange={(e) => setField('category', e.target.value)}>
                <option value="">Selecciona...</option>
                {categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="p-desc">Descripción</label>
            <textarea id="p-desc" className="input" value={form.description}
                      onChange={(e) => setField('description', e.target.value)} />
          </div>
        </div>

        {/* ── Imágenes y variantes ── */}
        <div className="form-fields">
          <div className="admin-card">
            <h2 className="admin-card-title">
              Imágenes ({form.images.length}/{MAX_IMAGES})
            </h2>

            {form.images.length < MAX_IMAGES && (
              <label className="dropzone">
                <input type="file" accept="image/*" multiple hidden onChange={handleFiles} />
                <ImagePlus size={22} />
                <span>Elegir imágenes de tu computadora</span>
              </label>
            )}

            {form.images.length > 0 && (
              <div className="image-grid">
                {form.images.map((src, i) => (
                  <div key={i} className="image-item">
                    <img src={src} alt={`Imagen ${i + 1}`} />
                    {i === 0 && <span className="badge badge-yellow image-cover-badge">Portada</span>}
                    <div className="image-item-actions">
                      {i !== 0 ? (
                        <button type="button" className="icon-btn" title="Hacer portada"
                                onClick={() => makeCover(i)}>
                          <Star size={14} />
                        </button>
                      ) : <span />}
                      <button type="button" className="icon-btn" title="Quitar imagen"
                              onClick={() => removeImage(i)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">Tallas y stock</h2>

            {form.variantes.length === 0 && (
              <p className="text-muted" style={{ marginBottom: 10 }}>Aún no agregaste tallas.</p>
            )}

            {form.variantes.map((v) => (
              <div key={v.talla} className="variant-row">
                <span className="variant-talla">{v.talla}</span>
                <input className="input" type="number" min="0" step="1" value={v.stock}
                       aria-label={`Stock talla ${v.talla}`}
                       onChange={(e) => setStock(v.talla, e.target.value)} />
                <button type="button" className="icon-btn" title="Quitar talla"
                        onClick={() => removeTalla(v.talla)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}

            {availableTallas.length > 0 && (
              <>
                <p className="size-label" style={{ marginTop: 14 }}>Agregar talla</p>
                <div className="size-chips">
                  {availableTallas.map((t) => (
                    <button key={t} type="button" className="size-chip" onClick={() => addTalla(t)}>
                      + {t}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
          <Save size={18} /> {saving ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Crear producto'}
        </button>
        <Link to="/admin/productos" className="btn btn-white btn-lg">Cancelar</Link>
      </div>
    </form>
  )
}
