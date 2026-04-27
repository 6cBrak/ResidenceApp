import { useState, useRef } from 'react'
import toast from 'react-hot-toast'
import { updateParametres } from '../api/parametres'
import { useParametres } from '../context/ParametresContext'
import { useAuth } from '../context/AuthContext'
import { Navigate } from 'react-router-dom'

export default function ParametresPage() {
  const { isAdmin } = useAuth()
  const { parametres, reload } = useParametres()
  const [form, setForm] = useState(null)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const fileRef = useRef()

  if (!isAdmin) return <Navigate to="/" replace />

  const editing = form !== null
  const data = editing ? form : parametres

  const startEdit = () => setForm({
    nom_entreprise: parametres.nom_entreprise || '',
    slogan: parametres.slogan || '',
    adresse: parametres.adresse || '',
    telephone: parametres.telephone || '',
    email: parametres.email || '',
    site_web: parametres.site_web || '',
  })

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleLogo = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.nom_entreprise?.trim()) {
      toast.error('Le nom de l\'entreprise est obligatoire.')
      return
    }
    setLoading(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => fd.append(k, v || ''))
      if (logoFile) fd.append('logo', logoFile)
      await updateParametres(fd)
      toast.success('Paramètres enregistrés.')
      reload()
      setForm(null)
      setLogoFile(null)
      setLogoPreview(null)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur lors de la sauvegarde.')
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    setForm(null)
    setLogoFile(null)
    setLogoPreview(null)
  }

  const logoSrc = logoPreview || parametres.logo_url || null

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Paramètres</h1>
          <p className="text-sm text-gray-500">Informations de l'entreprise et apparence</p>
        </div>
        {!editing && (
          <button onClick={startEdit} className="btn-primary text-sm">
            Modifier
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">

          {/* Logo */}
          <div className="p-5 flex items-center gap-5">
            <div className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden bg-gray-50 flex-shrink-0">
              {logoSrc
                ? <img src={logoSrc} alt="logo" className="w-full h-full object-contain p-1" />
                : <span className="text-3xl">🏠</span>
              }
            </div>
            <div>
              <div className="font-semibold text-gray-700 text-sm mb-1">Logo de l'entreprise</div>
              <div className="text-xs text-gray-400 mb-2">PNG, JPG recommandé. Affiché dans la navbar et les PDF.</div>
              {editing && (
                <>
                  <button type="button" onClick={() => fileRef.current.click()}
                    className="btn-secondary text-xs">
                    {logoSrc ? 'Changer le logo' : 'Choisir un logo'}
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogo} />
                </>
              )}
            </div>
          </div>

          {/* Identité */}
          <div className="p-5 space-y-4">
            <SectionTitle>Identité</SectionTitle>
            <Field label="Nom de l'entreprise *">
              {editing
                ? <input className="input" value={form.nom_entreprise} onChange={e => set('nom_entreprise', e.target.value)} required />
                : <Value>{data.nom_entreprise}</Value>
              }
            </Field>
            <Field label="Slogan">
              {editing
                ? <input className="input" placeholder="ex : Votre confort, notre priorité" value={form.slogan} onChange={e => set('slogan', e.target.value)} />
                : <Value>{data.slogan}</Value>
              }
            </Field>
          </div>

          {/* Contact */}
          <div className="p-5 space-y-4">
            <SectionTitle>Coordonnées</SectionTitle>
            <Field label="Adresse">
              {editing
                ? <textarea rows={2} className="input resize-none" value={form.adresse} onChange={e => set('adresse', e.target.value)} />
                : <Value>{data.adresse}</Value>
              }
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Téléphone">
                {editing
                  ? <input className="input" value={form.telephone} onChange={e => set('telephone', e.target.value)} />
                  : <Value>{data.telephone}</Value>
                }
              </Field>
              <Field label="Email">
                {editing
                  ? <input type="email" className="input" value={form.email} onChange={e => set('email', e.target.value)} />
                  : <Value>{data.email}</Value>
                }
              </Field>
            </div>
            <Field label="Site web">
              {editing
                ? <input type="url" className="input" placeholder="https://..." value={form.site_web} onChange={e => set('site_web', e.target.value)} />
                : <Value>{data.site_web
                    ? <a href={data.site_web} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">{data.site_web}</a>
                    : null}
                  </Value>
                }
            </Field>
          </div>

        </div>

        {editing && (
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" onClick={handleCancel} className="btn-secondary">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        )}
      </form>

      {/* Aperçu PDF */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
        <div className="font-semibold text-blue-800 mb-1">Documents PDF</div>
        <p className="text-blue-700 text-xs">
          Ces informations apparaissent automatiquement sur les reçus de versement,
          les factures de séjour et les exports du journal de caisse.
        </p>
      </div>
    </div>
  )
}

function SectionTitle({ children }) {
  return <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{children}</div>
}

function Field({ label, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  )
}

function Value({ children }) {
  return (
    <div className="text-sm text-gray-800 font-medium min-h-[2rem] flex items-center">
      {children || <span className="text-gray-400 italic">Non renseigné</span>}
    </div>
  )
}
