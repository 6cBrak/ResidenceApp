import { useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'
import Modal from '../modals/Modal'
import { getLogements, getClients, createClient, createReservation } from '../../api/logements'
import { useDebounce } from '../../hooks/useDebounce'

const today = () => new Date().toISOString().slice(0, 10)

const EMPTY_CLIENT = {
  civilite: '', nom: '', prenom: '', telephone: '',
  email: '', nationalite: '', type_piece: '', numero_piece: '',
}
const EMPTY_RES = {
  logement: '', date_arrivee: today(), date_depart: '', notes: '',
  remise_type: '', remise_valeur: '',
}

export default function ReservationModal({ open, onClose, onSaved }) {
  const [step, setStep] = useState(1) // 1=logement+dates, 2=client, 3=confirmation
  const [form, setForm] = useState(EMPTY_RES)
  const [clientMode, setClientMode] = useState('search') // 'search' | 'new'
  const [clientData, setClientData] = useState(EMPTY_CLIENT)
  const [selectedClient, setSelectedClient] = useState(null)
  const [logements, setLogements] = useState([])
  const [clients, setClients] = useState([])
  const [clientSearch, setClientSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedLogement, setSelectedLogement] = useState(null)
  const debouncedSearch = useDebounce(clientSearch, 300)

  useEffect(() => {
    if (open) {
      setStep(1)
      setForm(EMPTY_RES)
      setClientData(EMPTY_CLIENT)
      setSelectedClient(null)
      setClientSearch('')
      setClientMode('search')
    }
  }, [open])

  useEffect(() => {
    if (open) {
      getLogements({ is_active: true, statut: 'DISPONIBLE' })
        .then(r => setLogements(r.data.results || r.data))
        .catch(() => {})
    }
  }, [open])

  const searchClients = useCallback(async () => {
    if (!debouncedSearch) { setClients([]); return }
    try {
      const { data } = await getClients({ search: debouncedSearch })
      setClients(data.results || data)
    } catch { /* ignore */ }
  }, [debouncedSearch])

  useEffect(() => { searchClients() }, [searchClients])

  useEffect(() => {
    if (form.logement) {
      const l = logements.find(lg => lg.id === Number(form.logement))
      setSelectedLogement(l || null)
    } else {
      setSelectedLogement(null)
    }
  }, [form.logement, logements])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const setC = (k, v) => setClientData(f => ({ ...f, [k]: v }))

  const nombreNuits = () => {
    if (!form.date_arrivee || !form.date_depart) return 0
    const diff = (new Date(form.date_depart) - new Date(form.date_arrivee)) / 86400000
    return diff > 0 ? diff : 0
  }
  const montantBrut = () => selectedLogement ? (selectedLogement.prix_nuit * nombreNuits()) : 0
  const montantRemise = () => {
    const brut = montantBrut()
    const val = Number(form.remise_valeur) || 0
    if (!form.remise_type || !val) return 0
    if (form.remise_type === 'POURCENTAGE') return Math.round(brut * val / 100)
    return Math.min(val, brut)
  }
  const montantTotal = () => montantBrut() - montantRemise()

  const handleSubmit = async () => {
    setLoading(true)
    try {
      let clientId = selectedClient?.id
      if (clientMode === 'new') {
        const { data } = await createClient(clientData)
        clientId = data.id
      }
      if (!clientId) { toast.error('Veuillez sélectionner ou créer un client.'); setLoading(false); return }
      await createReservation({
        logement: Number(form.logement),
        client: clientId,
        date_arrivee: form.date_arrivee,
        date_depart: form.date_depart,
        notes: form.notes,
        remise_type: form.remise_type || '',
        remise_valeur: form.remise_valeur ? Number(form.remise_valeur) : 0,
      })
      toast.success('Réservation créée.')
      onSaved()
      onClose()
    } catch (err) {
      const d = err.response?.data
      const msg = typeof d === 'string' ? d
        : d?.detail || d?.non_field_errors?.[0]
        || Object.values(d || {})[0]?.[0]
        || 'Une erreur est survenue.'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const canNext1 = form.logement && form.date_arrivee && form.date_depart && nombreNuits() > 0
  const canNext2 = clientMode === 'search' ? !!selectedClient : (clientData.nom && clientData.prenom && clientData.telephone)

  return (
    <Modal open={open} onClose={onClose} title="Nouvelle réservation" size="lg">
      {/* Barre de progression */}
      <div className="flex items-center gap-2 mb-5">
        {[1, 2, 3].map(s => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
              s < step ? 'bg-green-500 text-white' : s === step ? 'bg-primary-700 text-white' : 'bg-gray-200 text-gray-500'
            }`}>{s < step ? '✓' : s}</div>
            {s < 3 && <div className={`flex-1 h-0.5 w-12 ${s < step ? 'bg-green-400' : 'bg-gray-200'}`} />}
          </div>
        ))}
        <span className="text-xs text-gray-500 ml-1">
          {step === 1 ? 'Logement & dates' : step === 2 ? 'Client' : 'Confirmation'}
        </span>
      </div>

      {/* Étape 1 — Logement et dates */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <label className="label">Logement *</label>
            <select className="input" value={form.logement} onChange={e => set('logement', e.target.value)}>
              <option value="">— Sélectionner un logement —</option>
              {logements.map(l => (
                <option key={l.id} value={l.id}>
                  {l.nom} — {l.type_logement_nom} — {Number(l.prix_nuit).toLocaleString('fr-FR')} FCFA/nuit
                </option>
              ))}
            </select>
            {selectedLogement && (
              <div className="mt-1.5 text-xs text-gray-500">
                Capacité : {selectedLogement.capacite} personne(s)
                {selectedLogement.options_detail?.length > 0 && (
                  <> · {selectedLogement.options_detail.map(o => o.nom).join(', ')}</>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date d'arrivée *</label>
              <input type="date" className="input" value={form.date_arrivee}
                onChange={e => set('date_arrivee', e.target.value)} />
            </div>
            <div>
              <label className="label">Date de départ *</label>
              <input type="date" className="input" value={form.date_depart}
                min={form.date_arrivee || today()}
                onChange={e => set('date_depart', e.target.value)} />
            </div>
          </div>

          {canNext1 && (
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-3 text-sm space-y-1">
              <div className="flex justify-between text-gray-600">
                <span>{nombreNuits()} nuit(s) × {Number(selectedLogement?.prix_nuit).toLocaleString('fr-FR')} FCFA</span>
                <span className="font-semibold">{montantBrut().toLocaleString('fr-FR')} FCFA</span>
              </div>
              {montantRemise() > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Remise ({form.remise_type === 'POURCENTAGE' ? `${form.remise_valeur}%` : `${Number(form.remise_valeur).toLocaleString('fr-FR')} FCFA`})</span>
                  <span>− {montantRemise().toLocaleString('fr-FR')} FCFA</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-primary-700 border-t border-primary-200 pt-1">
                <span>Total à payer</span>
                <span>{montantTotal().toLocaleString('fr-FR')} FCFA</span>
              </div>
            </div>
          )}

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

          <div>
            <label className="label">Notes</label>
            <textarea rows={2} className="input resize-none" placeholder="Informations complémentaires…"
              value={form.notes} onChange={e => set('notes', e.target.value)} />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
            <button type="button" disabled={!canNext1} onClick={() => setStep(2)} className="btn-primary">
              Suivant →
            </button>
          </div>
        </div>
      )}

      {/* Étape 2 — Client */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <button
              className={`flex-1 py-2 rounded text-sm font-medium border transition-colors ${clientMode === 'search' ? 'bg-primary-700 text-white border-primary-700' : 'bg-white text-gray-600 border-gray-300 hover:border-primary-400'}`}
              onClick={() => setClientMode('search')}
            >
              Client existant
            </button>
            <button
              className={`flex-1 py-2 rounded text-sm font-medium border transition-colors ${clientMode === 'new' ? 'bg-primary-700 text-white border-primary-700' : 'bg-white text-gray-600 border-gray-300 hover:border-primary-400'}`}
              onClick={() => setClientMode('new')}
            >
              Nouveau client
            </button>
          </div>

          {clientMode === 'search' ? (
            <div className="space-y-3">
              <div className="relative">
                <label className="label">Rechercher un client</label>
                <input type="search" className="input" placeholder="Nom, téléphone, email…"
                  value={clientSearch} onChange={e => { setClientSearch(e.target.value); setSelectedClient(null) }} />
                {clients.length > 0 && !selectedClient && (
                  <ul className="absolute z-10 left-0 right-0 bg-white border border-gray-200 rounded-b shadow-lg max-h-40 overflow-y-auto">
                    {clients.map(c => (
                      <li key={c.id}>
                        <button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-primary-50 hover:text-primary-700"
                          onClick={() => { setSelectedClient(c); setClientSearch(c.nom_complet) }}>
                          {c.nom_complet} — {c.telephone}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {selectedClient && (
                <div className="bg-green-50 border border-green-200 rounded p-3 text-sm space-y-0.5">
                  <div className="font-semibold text-green-800">{selectedClient.nom_complet}</div>
                  <div className="text-green-700">{selectedClient.telephone} {selectedClient.email && `· ${selectedClient.email}`}</div>
                  {selectedClient.nationalite && <div className="text-green-600">{selectedClient.nationalite}</div>}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">Civilité</label>
                  <select className="input text-sm" value={clientData.civilite} onChange={e => setC('civilite', e.target.value)}>
                    <option value="">—</option>
                    <option>M</option><option>Mme</option><option>Mlle</option>
                  </select>
                </div>
                <div>
                  <label className="label">Nom *</label>
                  <input className="input text-sm" value={clientData.nom} onChange={e => setC('nom', e.target.value)} />
                </div>
                <div>
                  <label className="label">Prénom *</label>
                  <input className="input text-sm" value={clientData.prenom} onChange={e => setC('prenom', e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Téléphone *</label>
                  <input className="input text-sm" value={clientData.telephone} onChange={e => setC('telephone', e.target.value)} />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input type="email" className="input text-sm" value={clientData.email} onChange={e => setC('email', e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Nationalité</label>
                  <input className="input text-sm" value={clientData.nationalite} onChange={e => setC('nationalite', e.target.value)} />
                </div>
                <div>
                  <label className="label">Type de pièce</label>
                  <select className="input text-sm" value={clientData.type_piece} onChange={e => setC('type_piece', e.target.value)}>
                    <option value="">—</option>
                    <option value="CNI">CNI</option>
                    <option value="PASSEPORT">Passeport</option>
                    <option value="PERMIS">Permis</option>
                    <option value="AUTRE">Autre</option>
                  </select>
                </div>
              </div>
              {clientData.type_piece && (
                <div>
                  <label className="label">N° de pièce</label>
                  <input className="input text-sm" value={clientData.numero_piece} onChange={e => setC('numero_piece', e.target.value)} />
                </div>
              )}
            </div>
          )}

          <div className="flex justify-between gap-2">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary">← Retour</button>
            <button type="button" disabled={!canNext2} onClick={() => setStep(3)} className="btn-primary">
              Suivant →
            </button>
          </div>
        </div>
      )}

      {/* Étape 3 — Confirmation */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
            <div className="font-semibold text-gray-700 mb-2">Récapitulatif</div>
            <SummaryRow label="Logement" value={selectedLogement?.nom} />
            <SummaryRow label="Arrivée" value={new Date(form.date_arrivee).toLocaleDateString('fr-FR')} />
            <SummaryRow label="Départ" value={new Date(form.date_depart).toLocaleDateString('fr-FR')} />
            <SummaryRow label="Durée" value={`${nombreNuits()} nuit(s)`} />
            <SummaryRow label="Montant brut" value={`${montantBrut().toLocaleString('fr-FR')} FCFA`} />
            {montantRemise() > 0 && (
              <SummaryRow label="Remise" value={<span className="text-green-700">− {montantRemise().toLocaleString('fr-FR')} FCFA</span>} />
            )}
            <SummaryRow label="Total à payer" value={<span className="font-bold text-primary-700">{montantTotal().toLocaleString('fr-FR')} FCFA</span>} />
            <hr className="my-2" />
            <SummaryRow label="Client" value={
              clientMode === 'search'
                ? selectedClient?.nom_complet
                : `${clientData.civilite} ${clientData.prenom} ${clientData.nom}`.trim()
            } />
            <SummaryRow label="Téléphone" value={
              clientMode === 'search' ? selectedClient?.telephone : clientData.telephone
            } />
          </div>

          <div className="flex justify-between gap-2">
            <button type="button" onClick={() => setStep(2)} className="btn-secondary">← Retour</button>
            <button type="button" disabled={loading} onClick={handleSubmit} className="btn-primary">
              {loading ? 'Enregistrement…' : 'Confirmer la réservation'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-900">{value ?? '—'}</span>
    </div>
  )
}
