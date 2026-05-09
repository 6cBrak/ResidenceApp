import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import Modal from '../modals/Modal'
import { getTypesVoiture, createTypeVoiture, getVoitures, createVoiture, updateVoiture } from '../../api/voitures'
import { useAuth } from '../../context/AuthContext'

const EMPTY_VOITURE = { marque: '', modele: '', immatriculation: '', type_voiture: '', annee: '', couleur: '', prix_bobo: '', prix_hors_bobo: '', frais_chauffeur: '0' }
const EMPTY_TYPE = { nom: '' }

export default function VoitureModal({ open, onClose }) {
  const { isAdmin } = useAuth()
  const [tab, setTab] = useState('voitures')
  const [voitures, setVoitures] = useState([])
  const [types, setTypes] = useState([])
  const [formVoiture, setFormVoiture] = useState(EMPTY_VOITURE)
  const [formType, setFormType] = useState(EMPTY_TYPE)
  const [editingVoiture, setEditingVoiture] = useState(null)
  const [loading, setLoading] = useState(false)

  const loadAll = async () => {
    try {
      const [v, t] = await Promise.all([getVoitures(), getTypesVoiture()])
      setVoitures(v.data.results || v.data)
      setTypes(t.data.results || t.data)
    } catch { toast.error('Erreur de chargement.') }
  }

  useEffect(() => { if (open) loadAll() }, [open])

  const setV = (k, v) => setFormVoiture(f => ({ ...f, [k]: v }))

  const handleSaveVoiture = async e => {
    e.preventDefault()
    if (!formVoiture.marque || !formVoiture.modele || !formVoiture.immatriculation || !formVoiture.type_voiture || !formVoiture.prix_bobo || !formVoiture.prix_hors_bobo) {
      toast.error('Marque, modèle, immatriculation, type et prix sont obligatoires.')
      return
    }
    setLoading(true)
    try {
      const payload = { ...formVoiture, type_voiture: Number(formVoiture.type_voiture), annee: formVoiture.annee || null }
      if (editingVoiture) {
        await updateVoiture(editingVoiture.id, payload)
        toast.success('Voiture modifiée.')
      } else {
        await createVoiture(payload)
        toast.success('Voiture ajoutée.')
      }
      setFormVoiture(EMPTY_VOITURE)
      setEditingVoiture(null)
      loadAll()
    } catch (err) {
      const d = err.response?.data
      toast.error(d?.detail || Object.values(d || {})[0]?.[0] || 'Erreur.')
    } finally { setLoading(false) }
  }

  const startEdit = v => {
    setEditingVoiture(v)
    setFormVoiture({
      marque: v.marque, modele: v.modele, immatriculation: v.immatriculation,
      type_voiture: String(v.type_voiture), annee: v.annee || '',
      couleur: v.couleur || '',
      prix_bobo: v.prix_bobo, prix_hors_bobo: v.prix_hors_bobo, frais_chauffeur: v.frais_chauffeur,
    })
    setTab('voitures')
  }

  const handleSaveType = async e => {
    e.preventDefault()
    if (!formType.nom) return
    setLoading(true)
    try {
      await createTypeVoiture(formType)
      toast.success('Type créé.')
      setFormType(EMPTY_TYPE)
      loadAll()
    } catch (err) {
      toast.error(err.response?.data?.nom?.[0] || 'Erreur.')
    } finally { setLoading(false) }
  }

  const fmt = n => Number(n || 0).toLocaleString('fr-FR')

  const STATUT_COLORS = {
    DISPONIBLE: 'bg-green-100 text-green-700',
    LOUE: 'bg-blue-100 text-blue-700',
    MAINTENANCE: 'bg-yellow-100 text-yellow-700',
  }
  const STATUT_LABELS = { DISPONIBLE: 'Disponible', LOUE: 'Loué', MAINTENANCE: 'Maintenance' }

  return (
    <Modal open={open} onClose={onClose} title="Gestion des véhicules" size="lg">
      <div className="flex gap-1 border-b border-gray-200 mb-4">
        {[['voitures', 'Véhicules'], ['types', 'Types']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${tab === k ? 'border-primary-700 text-primary-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'voitures' && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={handleSaveVoiture} className="bg-gray-50 rounded-lg p-3 space-y-3">
              <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                {editingVoiture ? `Modifier : ${editingVoiture.marque} ${editingVoiture.modele}` : 'Nouveau véhicule'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">Marque *</label>
                  <input className="input text-sm" placeholder="Toyota" value={formVoiture.marque} onChange={e => setV('marque', e.target.value)} />
                </div>
                <div>
                  <label className="label">Modèle *</label>
                  <input className="input text-sm" placeholder="Corolla" value={formVoiture.modele} onChange={e => setV('modele', e.target.value)} />
                </div>
                <div>
                  <label className="label">Immatriculation *</label>
                  <input className="input text-sm" placeholder="AB-123-CD" value={formVoiture.immatriculation} onChange={e => setV('immatriculation', e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="label">Type *</label>
                  <select className="input text-sm" value={formVoiture.type_voiture} onChange={e => setV('type_voiture', e.target.value)}>
                    <option value="">— Sélectionner —</option>
                    {types.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Année</label>
                  <input type="number" min="1990" max="2030" className="input text-sm" placeholder="2020" value={formVoiture.annee} onChange={e => setV('annee', e.target.value)} />
                </div>
                <div>
                  <label className="label">Couleur</label>
                  <input className="input text-sm" placeholder="Blanc" value={formVoiture.couleur} onChange={e => setV('couleur', e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">Prix/j à Bobo (FCFA) *</label>
                  <input type="number" min="1" className="input text-sm text-right font-mono" placeholder="20000" value={formVoiture.prix_bobo} onChange={e => setV('prix_bobo', e.target.value)} />
                </div>
                <div>
                  <label className="label">Prix/j Hors Bobo (FCFA) *</label>
                  <input type="number" min="1" className="input text-sm text-right font-mono" placeholder="30000" value={formVoiture.prix_hors_bobo} onChange={e => setV('prix_hors_bobo', e.target.value)} />
                </div>
                <div>
                  <label className="label">Frais chauffeur/j (FCFA)</label>
                  <input type="number" min="0" className="input text-sm text-right font-mono" placeholder="0" value={formVoiture.frais_chauffeur} onChange={e => setV('frais_chauffeur', e.target.value)} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                {editingVoiture && (
                  <button type="button" className="btn-secondary text-sm" onClick={() => { setEditingVoiture(null); setFormVoiture(EMPTY_VOITURE) }}>Annuler</button>
                )}
                <button type="submit" disabled={loading} className="btn-primary text-sm">
                  {loading ? '…' : editingVoiture ? 'Modifier' : 'Ajouter'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-1 max-h-52 overflow-y-auto">
            {voitures.map(v => (
              <div key={v.id} className="flex items-center justify-between bg-white border border-gray-200 rounded px-3 py-2 text-sm">
                <div>
                  <span className="font-medium">{v.marque} {v.modele}</span>
                  <span className="text-gray-400 text-xs ml-2">{v.immatriculation}</span>
                  <span className="text-gray-400 text-xs ml-2">{v.type_voiture_nom}</span>
                  {v.annee && <span className="text-gray-400 text-xs ml-1">({v.annee})</span>}
                  <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${STATUT_COLORS[v.statut]}`}>
                    {STATUT_LABELS[v.statut]}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-primary-700">Bobo: {fmt(v.prix_bobo)} FCFA</span>
                  <span className="font-mono text-xs text-gray-500">H.Bobo: {fmt(v.prix_hors_bobo)} FCFA</span>
                  {Number(v.frais_chauffeur) > 0 && (
                    <span className="font-mono text-xs text-blue-600">Chauff: +{fmt(v.frais_chauffeur)} FCFA</span>
                  )}
                  {isAdmin && (
                    <button onClick={() => startEdit(v)} className="text-xs text-gray-500 hover:text-primary-700">Modifier</button>
                  )}
                </div>
              </div>
            ))}
            {voitures.length === 0 && <p className="text-center text-gray-400 text-sm py-4">Aucun véhicule.</p>}
          </div>
        </div>
      )}

      {tab === 'types' && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={handleSaveType} className="bg-gray-50 rounded-lg p-3 space-y-2">
              <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Nouveau type</div>
              <div className="flex gap-2">
                <input className="input text-sm flex-1" placeholder="ex: Berline, SUV, 4x4, Utilitaire…"
                  value={formType.nom} onChange={e => setFormType({ nom: e.target.value })} />
                <button type="submit" disabled={loading} className="btn-primary text-sm">Ajouter</button>
              </div>
            </form>
          )}
          <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto">
            {types.map(t => (
              <span key={t.id} className="px-3 py-1.5 bg-white border border-gray-200 rounded-full text-sm text-gray-700">{t.nom}</span>
            ))}
            {types.length === 0 && <p className="text-gray-400 text-sm py-4 w-full text-center">Aucun type.</p>}
          </div>
        </div>
      )}
    </Modal>
  )
}
