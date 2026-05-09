import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { getLocation, changerStatutLocation, getHistoriqueLocation } from '../../api/voitures'
import api from '../../api/axios'
import VersementLocationModal from '../../components/voitures/VersementLocationModal'

const STATUT_LABELS = {
  EN_ATTENTE: 'En attente', CONFIRMEE: 'Confirmée',
  EN_COURS: 'En cours', TERMINEE: 'Terminée', ANNULEE: 'Annulée',
}
const STATUT_COLORS = {
  EN_ATTENTE: 'bg-yellow-100 text-yellow-800',
  CONFIRMEE: 'bg-blue-100 text-blue-800',
  EN_COURS: 'bg-green-100 text-green-800',
  TERMINEE: 'bg-gray-100 text-gray-700',
  ANNULEE: 'bg-red-100 text-red-700',
}
const TYPE_VERSEMENT_LABELS = { ACOMPTE: 'Acompte', SOLDE: 'Solde', PAIEMENT: 'Paiement' }
const ACTION_ICONS = { CREATION: '🟢', STATUT: '🔄', VERSEMENT: '💰', MODIFICATION: '✏️' }

const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')
const fmtDate = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString('fr-FR') : '—'
const fmtDateHeure = (d) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—'

export default function LocationDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [location, setLocation] = useState(null)
  const [historique, setHistorique] = useState([])
  const [loading, setLoading] = useState(true)
  const [showVersement, setShowVersement] = useState(false)
  const [changingStatut, setChangingStatut] = useState(false)

  const load = useCallback(async () => {
    try {
      const [locData, histData] = await Promise.all([
        getLocation(id),
        getHistoriqueLocation(id),
      ])
      setLocation(locData.data)
      setHistorique(histData.data)
    } catch {
      toast.error('Location introuvable.')
      navigate('/voitures')
    } finally {
      setLoading(false)
    }
  }, [id, navigate])

  useEffect(() => { load() }, [load])

  const handleStatut = async (statut) => {
    setChangingStatut(true)
    try {
      await changerStatutLocation(id, statut)
      toast.success(`Statut → ${STATUT_LABELS[statut]}`)
      load()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur.')
    } finally {
      setChangingStatut(false)
    }
  }

  const telechargerPdf = async (url, nom) => {
    try {
      const resp = await api.get(url, { responseType: 'blob' })
      const href = URL.createObjectURL(resp.data)
      const a = document.createElement('a')
      a.href = href; a.download = nom; a.click()
      URL.revokeObjectURL(href)
    } catch { toast.error('Erreur génération PDF.') }
  }

  if (loading) return <div className="p-8 text-center text-gray-400">Chargement…</div>
  if (!location) return null

  const l = location
  const transitions = {
    EN_ATTENTE: ['CONFIRMEE', 'ANNULEE'],
    CONFIRMEE: ['EN_COURS', 'ANNULEE'],
    EN_COURS: ['TERMINEE', 'ANNULEE'],
    TERMINEE: [], ANNULEE: [],
  }
  const nexts = transitions[l.statut] || []
  const peutVerser = ['EN_ATTENTE', 'CONFIRMEE', 'EN_COURS'].includes(l.statut) && Number(l.reste_a_payer) > 0

  return (
    <div className="space-y-5 max-w-4xl">
      {/* En-tête */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/voitures')} className="text-gray-400 hover:text-gray-600 text-sm">← Retour</button>
          <h1 className="text-xl font-bold text-gray-900">{l.numero}</h1>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUT_COLORS[l.statut]}`}>
            {STATUT_LABELS[l.statut]}
          </span>
        </div>
        <button onClick={() => telechargerPdf(`/locations/${l.id}/facture/`, `facture_${l.numero}.pdf`)}
          className="btn-secondary text-xs">
          📄 Facture PDF
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Véhicule */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">🚗 Véhicule</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Marque / Modèle" value={`${l.voiture_detail?.marque} ${l.voiture_detail?.modele}`} />
            <Row label="Immatriculation" value={l.voiture_detail?.immatriculation} />
            <Row label="Type" value={l.voiture_detail?.type_voiture_nom} />
            {l.voiture_detail?.couleur && <Row label="Couleur" value={l.voiture_detail.couleur} />}
            {l.voiture_detail?.annee && <Row label="Année" value={l.voiture_detail.annee} />}
          </dl>
        </div>

        {/* Client */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">👤 Client</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Nom" value={l.client_detail?.nom_complet} />
            <Row label="Téléphone" value={l.client_detail?.telephone} />
            {l.client_detail?.email && <Row label="Email" value={l.client_detail.email} />}
            {l.client_detail?.nationalite && <Row label="Nationalité" value={l.client_detail.nationalite} />}
          </dl>
        </div>

        {/* Location */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">📅 Période</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Départ" value={fmtDate(l.date_depart)} />
            <Row label="Retour" value={fmtDate(l.date_retour)} />
            <Row label="Durée" value={`${l.nombre_jours} jour(s)`} />
            <Row label="Prix / jour" value={`${fmt(l.prix_jour_total)} FCFA`} />
            <Row label="Zone" value={l.zone_display} />
            <Row label="Chauffeur" value={l.avec_chauffeur ? 'Avec chauffeur' : 'Sans chauffeur'} />
          </dl>
        </div>

        {/* Paiements */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">💰 Paiements</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Prix/j (zone)" value={`${fmt(l.prix_jour_applique)} FCFA`} />
            {Number(l.frais_chauffeur_applique) > 0 && (
              <Row label="Frais chauffeur/j" value={`+${fmt(l.frais_chauffeur_applique)} FCFA`} />
            )}
            <Row label="Prix/j total × jours" value={`${fmt(l.prix_jour_total)} × ${l.nombre_jours} = ${fmt(l.montant_brut)} FCFA`} />
            {Number(l.montant_remise) > 0 && (
              <Row label={`Remise (${l.remise_type === 'POURCENTAGE' ? l.remise_valeur + '%' : 'fixe'})`}
                value={<span className="text-green-700 font-semibold">− {fmt(l.montant_remise)} FCFA</span>} />
            )}
            <Row label="Total dû" value={<span className="font-semibold">{fmt(l.montant_total)} FCFA</span>} />
            <Row label="Total versé" value={<span className="text-green-700 font-semibold">{fmt(l.total_verse)} FCFA</span>} />
            <Row label="Reste à payer" value={
              <span className={Number(l.reste_a_payer) > 0 ? 'text-red-600 font-bold' : 'text-green-600 font-semibold'}>
                {fmt(l.reste_a_payer)} FCFA
              </span>
            } />
          </dl>
        </div>
      </div>

      {l.notes && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-2">Notes</h2>
          <p className="text-sm text-gray-600">{l.notes}</p>
        </div>
      )}

      {/* Actions statut */}
      {nexts.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {nexts.map(s => (
            <button key={s} disabled={changingStatut} onClick={() => handleStatut(s)}
              className={s === 'ANNULEE' ? 'btn-secondary text-red-600 text-sm' : 'btn-primary text-sm'}>
              {changingStatut ? '…' : `→ ${STATUT_LABELS[s]}`}
            </button>
          ))}
        </div>
      )}

      {/* Versements */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-700">Versements ({l.versements?.length ?? 0})</h2>
          {peutVerser && (
            <button onClick={() => setShowVersement(true)} className="btn-primary text-xs">+ Ajouter un versement</button>
          )}
        </div>
        {!l.versements || l.versements.length === 0 ? (
          <div className="p-6 text-center text-gray-400 text-sm">
            Aucun versement enregistré.
            {peutVerser && (
              <div className="mt-2">
                <button onClick={() => setShowVersement(true)} className="btn-primary text-xs">+ Enregistrer un paiement</button>
              </div>
            )}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">N° Reçu</th>
                <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Date</th>
                <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Type</th>
                <th className="text-right px-4 py-2 text-xs font-semibold text-gray-600">Montant</th>
                <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Notes</th>
                <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600">Enregistré par</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {l.versements.map(v => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-xs text-primary-700 font-semibold">{v.numero_recu}</td>
                  <td className="px-4 py-2 text-xs">{fmtDate(v.date_versement)}</td>
                  <td className="px-4 py-2">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                      {TYPE_VERSEMENT_LABELS[v.type_versement] || v.type_versement}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs font-semibold text-green-700">{fmt(v.montant)} FCFA</td>
                  <td className="px-4 py-2 text-xs text-gray-500">{v.notes || '—'}</td>
                  <td className="px-4 py-2 text-xs text-gray-500">{v.created_by_nom}</td>
                  <td className="px-4 py-2">
                    <button onClick={() => telechargerPdf(`/locations/${l.id}/recu/${v.id}/`, `recu_${v.numero_recu}.pdf`)}
                      className="text-xs text-primary-600 hover:underline" title="Télécharger le reçu">
                      🧾 Reçu
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Historique */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-700">Historique des actions</h2>
        </div>
        {historique.length === 0 ? (
          <div className="p-6 text-center text-gray-400 text-sm">Aucune activité enregistrée.</div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {historique.map(h => (
              <li key={h.id} className="px-4 py-3 flex items-start gap-3">
                <span className="text-base mt-0.5">{ACTION_ICONS[h.action] ?? '•'}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-800">{h.description}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{h.user_nom} — {fmtDateHeure(h.created_at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <VersementLocationModal
        open={showVersement}
        onClose={() => setShowVersement(false)}
        location={location}
        onSaved={load}
      />
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="text-gray-500 w-36 flex-shrink-0">{label} :</dt>
      <dd className="text-gray-900 font-medium">{value ?? '—'}</dd>
    </div>
  )
}
