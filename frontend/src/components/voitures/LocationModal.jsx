import { useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'
import Modal from '../modals/Modal'
import { createLocation, updateLocation, getDisponiblesVoiture } from '../../api/voitures'
import { getClients, createClient } from '../../api/logements'
import { useDebounce } from '../../hooks/useDebounce'

const today = () => new Date().toISOString().slice(0, 10)
const EMPTY = { voiture: '', client: '', date_depart: today(), date_retour: '', zone: 'BOBO', avec_chauffeur: false, notes: '', remise_type: '', remise_valeur: '' }
const EMPTY_CLIENT = { civilite: '', nom: '', prenom: '', telephone: '', email: '', nationalite: '' }

export default function LocationModal({ open, onClose, location, onSaved }) {
  const editing = !!location
  const [form, setForm] = useState(EMPTY)
  const [voitures, setVoitures] = useState([])
  const [clientSearch, setClientSearch] = useState('')
  const [clientList, setClientList] = useState([])
  const [selectedClient, setSelectedClient] = useState(null)
  const [showNewClient, setShowNewClient] = useState(false)
  const [newClient, setNewClient] = useState(EMPTY_CLIENT)
  const [loading, setLoading] = useState(false)
  const debouncedSearch = useDebounce(clientSearch, 250)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  useEffect(() => {
    if (open) {
      if (location) {
        setForm({
          voiture: location.voiture, client: location.client,
          date_depart: location.date_depart, date_retour: location.date_retour,
          zone: location.zone || 'BOBO',
          avec_chauffeur: location.avec_chauffeur || false,
          notes: location.notes || '',
          remise_type: location.remise_type || '',
          remise_valeur: location.remise_valeur || '',
        })
        setSelectedClient({ id: location.client, nom_complet: location.client_detail?.nom_complet, telephone: location.client_detail?.telephone })
        setClientSearch(location.client_detail?.nom_complet || '')
      } else {
        setForm(EMPTY)
        setSelectedClient(null)
        setClientSearch('')
        setShowNewClient(false)
        setNewClient(EMPTY_CLIENT)
      }
    }
  }, [open, location])

  useEffect(() => {
    if (open && form.date_depart && form.date_retour) {
      getDisponiblesVoiture({ date_depart: form.date_depart, date_retour: form.date_retour })
        .then(r => setVoitures(r.data))
        .catch(() => {})
    }
  }, [open, form.date_depart, form.date_retour])

  const fetchClients = useCallback(async () => {
    if (!debouncedSearch) return
    try {
      const { data } = await getClients({ search: debouncedSearch })
      setClientList(data.results || data)
    } catch { /* ignore */ }
  }, [debouncedSearch])

  useEffect(() => { if (open) fetchClients() }, [fetchClients, open])

  const selectClient = c => {
    setSelectedClient(c)
    set('client', c.id)
    setClientSearch(c.nom_complet)
    setClientList([])
  }

  const handleCreateClient = async () => {
    if (!newClient.nom || !newClient.prenom || !newClient.telephone) {
      toast.error('Nom, prénom et téléphone sont obligatoires.')
      return
    }
    try {
      const { data } = await createClient(newClient)
      selectClient(data)
      setShowNewClient(false)
      setNewClient(EMPTY_CLIENT)
      toast.success('Client créé.')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur création client.')
    }
  }

  const handleSubmit = async e => {
    e.preventDefault()
    if (!form.voiture || !form.client || !form.date_depart || !form.date_retour) {
      toast.error('Tous les champs obligatoires doivent être remplis.')
      return
    }
    setLoading(true)
    try {
      const payload = {
        ...form,
        voiture: Number(form.voiture),
        client: Number(form.client),
        remise_type: form.remise_type || '',
        remise_valeur: form.remise_valeur ? Number(form.remise_valeur) : 0,
      }
      if (editing) {
        await updateLocation(location.id, payload)
        toast.success('Location modifiée.')
      } else {
        await createLocation(payload)
        toast.success('Location créée.')
      }
      onSaved()
      onClose()
    } catch (err) {
      const d = err.response?.data
      toast.error(d?.detail || d?.non_field_errors?.[0] || Object.values(d || {})[0]?.[0] || 'Erreur.')
    } finally {
      setLoading(false)
    }
  }

  const fmt = n => Number(n || 0).toLocaleString('fr-FR')

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Modifier la location' : 'Nouvelle location'} size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Dates */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Date de départ *</label>
            <input type="date" required className="input" value={form.date_depart} onChange={e => { set('date_depart', e.target.value); set('voiture', '') }} />
          </div>
          <div>
            <label className="label">Date de retour *</label>
            <input type="date" required className="input" value={form.date_retour} onChange={e => { set('date_retour', e.target.value); set('voiture', '') }} />
          </div>
        </div>

        {/* Voiture */}
        <div>
          <label className="label">Véhicule disponible *</label>
          {!form.date_depart || !form.date_retour ? (
            <p className="text-xs text-gray-400 mt-1">Sélectionnez d'abord les dates pour voir les véhicules disponibles.</p>
          ) : voitures.length === 0 ? (
            <p className="text-xs text-red-500 mt-1">Aucun véhicule disponible sur cette période.</p>
          ) : (
            <select required className="input" value={form.voiture} onChange={e => set('voiture', e.target.value)}>
              <option value="">— Sélectionner un véhicule —</option>
              {voitures.map(v => {
                const prixZone = form.zone === 'BOBO' ? v.prix_bobo : v.prix_hors_bobo
                const prixTotal = Number(prixZone) + (form.avec_chauffeur ? Number(v.frais_chauffeur) : 0)
                return (
                  <option key={v.id} value={v.id}>
                    {v.marque} {v.modele} ({v.immatriculation}) — {fmt(prixTotal)} FCFA/j
                  </option>
                )
              })}
            </select>
          )}
        </div>

        {/* Client */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="label mb-0">Client *</label>
            <button type="button" onClick={() => setShowNewClient(v => !v)}
              className="text-xs text-primary-600 hover:underline">
              {showNewClient ? '← Rechercher' : '+ Nouveau client'}
            </button>
          </div>
          {showNewClient ? (
            <div className="bg-gray-50 rounded-lg p-3 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">Civilité</label>
                  <select className="input text-sm" value={newClient.civilite} onChange={e => setNewClient(c => ({ ...c, civilite: e.target.value }))}>
                    <option value="">—</option>
                    <option>M.</option><option>Mme</option><option>Mlle</option>
                  </select>
                </div>
                <div>
                  <label className="label">Nom *</label>
                  <input className="input text-sm" value={newClient.nom} onChange={e => setNewClient(c => ({ ...c, nom: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Prénom *</label>
                  <input className="input text-sm" value={newClient.prenom} onChange={e => setNewClient(c => ({ ...c, prenom: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Téléphone *</label>
                  <input className="input text-sm" value={newClient.telephone} onChange={e => setNewClient(c => ({ ...c, telephone: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input type="email" className="input text-sm" value={newClient.email} onChange={e => setNewClient(c => ({ ...c, email: e.target.value }))} />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={handleCreateClient} className="btn-primary text-xs">Créer et sélectionner</button>
              </div>
            </div>
          ) : (
            <div className="relative">
              <input type="text" className="input" placeholder="Rechercher par nom, téléphone…"
                value={clientSearch}
                onChange={e => { setClientSearch(e.target.value); setSelectedClient(null); set('client', '') }} />
              {selectedClient && (
                <span className="absolute right-2 top-2 text-green-600 text-xs font-medium">✓ {selectedClient.nom_complet}</span>
              )}
              {clientList.length > 0 && !selectedClient && (
                <ul className="absolute z-10 left-0 right-0 bg-white border border-gray-200 rounded-b shadow-lg max-h-40 overflow-y-auto">
                  {clientList.map(c => (
                    <li key={c.id}>
                      <button type="button" onClick={() => selectClient(c)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-primary-50 hover:text-primary-700">
                        {c.nom_complet} — {c.telephone}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Aperçu du prix */}
        {form.voiture && (() => {
          const v = voitures.find(x => String(x.id) === String(form.voiture))
          if (!v) return null
          const prixZone = form.zone === 'BOBO' ? v.prix_bobo : v.prix_hors_bobo
          const fraisCh = form.avec_chauffeur ? Number(v.frais_chauffeur) : 0
          const prixJour = Number(prixZone) + fraisCh
          const jours = form.date_depart && form.date_retour
            ? Math.max(Math.ceil((new Date(form.date_retour) - new Date(form.date_depart)) / 86400000), 0)
            : null
          return (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
              <div className="flex justify-between items-center text-xs text-blue-700 mb-1">
                <span>Prix zone ({form.zone === 'BOBO' ? 'À Bobo' : 'Hors Bobo'})</span>
                <span className="font-mono font-semibold">{fmt(prixZone)} FCFA/j</span>
              </div>
              {form.avec_chauffeur && Number(v.frais_chauffeur) > 0 && (
                <div className="flex justify-between items-center text-xs text-blue-700 mb-1">
                  <span>Frais chauffeur</span>
                  <span className="font-mono font-semibold">+{fmt(fraisCh)} FCFA/j</span>
                </div>
              )}
              <div className="flex justify-between items-center text-sm font-bold text-blue-900 border-t border-blue-300 pt-1 mt-1">
                <span>Prix/jour total{jours ? ` × ${jours} jour(s)` : ''}</span>
                <span className="font-mono">{fmt(prixJour)} FCFA{jours ? ` = ${fmt(prixJour * jours)} FCFA` : '/j'}</span>
              </div>
            </div>
          )
        })()}

        {/* Zone + Chauffeur */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Zone *</label>
            <select required className="input" value={form.zone} onChange={e => { set('zone', e.target.value) }}>
              <option value="BOBO">À Bobo-Dioulasso</option>
              <option value="HORS_BOBO">Hors Bobo-Dioulasso</option>
            </select>
          </div>
          <div className="flex items-center gap-3 pt-5">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" className="rounded w-4 h-4"
                checked={form.avec_chauffeur}
                onChange={e => set('avec_chauffeur', e.target.checked)} />
              <span className="text-sm font-medium text-gray-700">Avec chauffeur</span>
            </label>
          </div>
        </div>

        {/* Remise */}
        <div>
          <label className="label">Remise (optionnel)</label>
          <div className="flex gap-2">
            <select className="input w-44 text-sm" value={form.remise_type}
              onChange={e => { set('remise_type', e.target.value); set('remise_valeur', '') }}>
              <option value="">— Aucune remise —</option>
              <option value="MONTANT">Montant fixe (FCFA)</option>
              <option value="POURCENTAGE">Pourcentage (%)</option>
            </select>
            {form.remise_type && (
              <input type="number" min="0" className="input flex-1 text-sm text-right font-mono"
                placeholder={form.remise_type === 'POURCENTAGE' ? 'ex: 10' : 'ex: 5000'}
                value={form.remise_valeur}
                onChange={e => set('remise_valeur', e.target.value)} />
            )}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="label">Notes</label>
          <textarea rows={2} className="input resize-none" value={form.notes} onChange={e => set('notes', e.target.value)} />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Enregistrement…' : editing ? 'Modifier' : 'Créer la location'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
