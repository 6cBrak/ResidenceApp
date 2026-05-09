import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import Modal from '../modals/Modal'
import {
  getTypesLogement, createTypeLogement, updateTypeLogement,
  getOptionsLogement, createOptionLogement,
  getLogements, createLogement, updateLogement,
} from '../../api/logements'
import { useAuth } from '../../context/AuthContext'

const EMPTY_LOGEMENT = { nom: '', type_logement: '', prix_nuit: '', capacite: 1, description: '', options: [] }
const EMPTY_TYPE = { nom: '', description: '' }
const EMPTY_OPTION = { nom: '' }

export default function LogementModal({ open, onClose }) {
  const { isAdmin } = useAuth()
  const [tab, setTab] = useState('logements')
  const [logements, setLogements] = useState([])
  const [types, setTypes] = useState([])
  const [options, setOptions] = useState([])
  const [formLogement, setFormLogement] = useState(EMPTY_LOGEMENT)
  const [formType, setFormType] = useState(EMPTY_TYPE)
  const [formOption, setFormOption] = useState(EMPTY_OPTION)
  const [editingLogement, setEditingLogement] = useState(null)
  const [loading, setLoading] = useState(false)

  const loadAll = async () => {
    try {
      const [l, t, o] = await Promise.all([getLogements(), getTypesLogement(), getOptionsLogement()])
      setLogements(l.data.results || l.data)
      setTypes(t.data.results || t.data)
      setOptions(o.data.results || o.data)
    } catch {
      toast.error('Erreur de chargement.')
    }
  }

  useEffect(() => { if (open) loadAll() }, [open])

  const setL = (k, v) => setFormLogement(f => ({ ...f, [k]: v }))

  const toggleOption = (id) => {
    setFormLogement(f => ({
      ...f,
      options: f.options.includes(id) ? f.options.filter(o => o !== id) : [...f.options, id],
    }))
  }

  const handleSaveLogement = async (e) => {
    e.preventDefault()
    if (!formLogement.nom || !formLogement.type_logement || !formLogement.prix_nuit) {
      toast.error('Nom, type et prix sont obligatoires.')
      return
    }
    setLoading(true)
    try {
      const payload = {
        ...formLogement,
        type_logement: Number(formLogement.type_logement),
        prix_nuit: formLogement.prix_nuit,
        capacite: Number(formLogement.capacite),
      }
      if (editingLogement) {
        await updateLogement(editingLogement.id, payload)
        toast.success('Logement modifié.')
      } else {
        await createLogement(payload)
        toast.success('Logement créé.')
      }
      setFormLogement(EMPTY_LOGEMENT)
      setEditingLogement(null)
      loadAll()
    } catch (err) {
      const d = err.response?.data
      toast.error(d?.detail || Object.values(d || {})[0]?.[0] || 'Erreur.')
    } finally {
      setLoading(false)
    }
  }

  const startEditLogement = (l) => {
    setEditingLogement(l)
    setFormLogement({
      nom: l.nom, type_logement: String(l.type_logement),
      prix_nuit: l.prix_nuit, capacite: l.capacite,
      description: l.description || '',
      options: l.options || [],
    })
    setTab('logements')
  }

  const handleSaveType = async (e) => {
    e.preventDefault()
    if (!formType.nom) return
    setLoading(true)
    try {
      await createTypeLogement(formType)
      toast.success('Type créé.')
      setFormType(EMPTY_TYPE)
      loadAll()
    } catch (err) {
      toast.error(err.response?.data?.nom?.[0] || 'Erreur.')
    } finally { setLoading(false) }
  }

  const handleSaveOption = async (e) => {
    e.preventDefault()
    if (!formOption.nom) return
    setLoading(true)
    try {
      await createOptionLogement(formOption)
      toast.success('Option créée.')
      setFormOption(EMPTY_OPTION)
      loadAll()
    } catch (err) {
      toast.error(err.response?.data?.nom?.[0] || 'Erreur.')
    } finally { setLoading(false) }
  }

  const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')

  return (
    <Modal open={open} onClose={onClose} title="Gestion des logements" size="lg">
      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 mb-4">
        {[['logements', 'Logements'], ['types', 'Types'], ['options', 'Options']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === k ? 'border-primary-700 text-primary-700' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}>
            {l}
          </button>
        ))}
      </div>

      {/* Tab Logements */}
      {tab === 'logements' && (
        <div className="space-y-4">
          {isAdmin && <form onSubmit={handleSaveLogement} className="bg-gray-50 rounded-lg p-3 space-y-3">
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              {editingLogement ? `Modifier : ${editingLogement.nom}` : 'Nouveau logement'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Nom / N° *</label>
                <input className="input text-sm" placeholder="ex: Chambre 1, Appt A" value={formLogement.nom}
                  onChange={e => setL('nom', e.target.value)} />
              </div>
              <div>
                <label className="label">Type *</label>
                <select className="input text-sm" value={formLogement.type_logement}
                  onChange={e => setL('type_logement', e.target.value)}>
                  <option value="">— Sélectionner —</option>
                  {types.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Prix / nuit (FCFA) *</label>
                <input type="number" min="1" className="input text-sm text-right font-mono"
                  value={formLogement.prix_nuit} onChange={e => setL('prix_nuit', e.target.value)} />
              </div>
              <div>
                <label className="label">Capacité (personnes)</label>
                <input type="number" min="1" max="20" className="input text-sm"
                  value={formLogement.capacite} onChange={e => setL('capacite', e.target.value)} />
              </div>
            </div>
            {options.length > 0 && (
              <div>
                <label className="label">Options / Équipements</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {options.map(o => (
                    <label key={o.id} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" className="rounded"
                        checked={formLogement.options.includes(o.id)}
                        onChange={() => toggleOption(o.id)} />
                      <span className="text-sm text-gray-700">{o.nom}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label className="label">Description</label>
              <textarea rows={2} className="input text-sm resize-none" value={formLogement.description}
                onChange={e => setL('description', e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              {editingLogement && (
                <button type="button" className="btn-secondary text-sm"
                  onClick={() => { setEditingLogement(null); setFormLogement(EMPTY_LOGEMENT) }}>
                  Annuler
                </button>
              )}
              <button type="submit" disabled={loading} className="btn-primary text-sm">
                {loading ? '…' : editingLogement ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </form>}

          <div className="space-y-1 max-h-48 overflow-y-auto">
            {logements.map(l => (
              <div key={l.id} className="flex items-center justify-between bg-white border border-gray-200 rounded px-3 py-2 text-sm">
                <div>
                  <span className="font-medium">{l.nom}</span>
                  <span className="text-gray-400 text-xs ml-2">{l.type_logement_nom}</span>
                  <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${l.statut === 'DISPONIBLE' ? 'bg-green-100 text-green-700' : l.statut === 'OCCUPE' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'}`}>
                    {l.statut}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-primary-700">{fmt(l.prix_nuit)} FCFA/nuit</span>
                  {isAdmin && (
                    <button onClick={() => startEditLogement(l)} className="text-xs text-gray-500 hover:text-primary-700">
                      Modifier
                    </button>
                  )}
                </div>
              </div>
            ))}
            {logements.length === 0 && <p className="text-center text-gray-400 text-sm py-4">Aucun logement.</p>}
          </div>
        </div>
      )}

      {/* Tab Types */}
      {tab === 'types' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveType} className="bg-gray-50 rounded-lg p-3 space-y-2">
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Nouveau type</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Nom *</label>
                <input className="input text-sm" placeholder="ex: Chambre, Appartement, Suite…"
                  value={formType.nom} onChange={e => setFormType(f => ({ ...f, nom: e.target.value }))} />
              </div>
              <div>
                <label className="label">Description</label>
                <input className="input text-sm" value={formType.description}
                  onChange={e => setFormType(f => ({ ...f, description: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={loading} className="btn-primary text-sm">Ajouter</button>
            </div>
          </form>
          <div className="space-y-1 max-h-56 overflow-y-auto">
            {types.map(t => (
              <div key={t.id} className="flex items-center justify-between bg-white border border-gray-200 rounded px-3 py-2 text-sm">
                <span className="font-medium">{t.nom}</span>
                {t.description && <span className="text-gray-400 text-xs">{t.description}</span>}
              </div>
            ))}
            {types.length === 0 && <p className="text-center text-gray-400 text-sm py-4">Aucun type.</p>}
          </div>
        </div>
      )}

      {/* Tab Options */}
      {tab === 'options' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveOption} className="bg-gray-50 rounded-lg p-3 space-y-2">
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Nouvelle option</div>
            <div className="flex gap-2">
              <input className="input text-sm flex-1" placeholder="ex: Climatisation, Wi-Fi, Parking, TV…"
                value={formOption.nom} onChange={e => setFormOption({ nom: e.target.value })} />
              <button type="submit" disabled={loading} className="btn-primary text-sm">Ajouter</button>
            </div>
          </form>
          <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto">
            {options.map(o => (
              <span key={o.id} className="px-3 py-1.5 bg-white border border-gray-200 rounded-full text-sm text-gray-700">
                {o.nom}
              </span>
            ))}
            {options.length === 0 && <p className="text-gray-400 text-sm py-4 w-full text-center">Aucune option.</p>}
          </div>
        </div>
      )}
    </Modal>
  )
}
