import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { getReservation, changerStatutReservation, getHistoriqueReservation } from '../../api/logements'
import api from '../../api/axios'
import { useAuth } from '../../context/AuthContext'
import VersementModal from '../../components/logements/VersementModal'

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

const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('fr-FR') : '—'
const fmtDateHeure = (d) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—'

const ACTION_ICONS = {
  CREATION: '🟢',
  STATUT: '🔄',
  VERSEMENT: '💰',
  MODIFICATION: '✏️',
}

export default function ReservationDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const [reservation, setReservation] = useState(null)
  const [historique, setHistorique] = useState([])
  const [loading, setLoading] = useState(true)
  const [showVersement, setShowVersement] = useState(false)
  const [changingStatut, setChangingStatut] = useState(false)

  const load = useCallback(async () => {
    try {
      const [resData, histData] = await Promise.all([
        getReservation(id),
        getHistoriqueReservation(id),
      ])
      setReservation(resData.data)
      setHistorique(histData.data)
    } catch {
      toast.error('Réservation introuvable.')
      navigate('/logements')
    } finally {
      setLoading(false)
    }
  }, [id, navigate])

  useEffect(() => { load() }, [load])

  const handleStatut = async (statut) => {
    setChangingStatut(true)
    try {
      await changerStatutReservation(id, statut)
      toast.success(`Statut → ${STATUT_LABELS[statut]}`)
      load()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur.')
    } finally {
      setChangingStatut(false)
    }
  }

  if (loading) return <div className="p-8 text-center text-gray-400">Chargement…</div>
  if (!reservation) return null

  const telechargerPdf = async (url, nom) => {
    try {
      const resp = await api.get(url, { responseType: 'blob' })
      const href = URL.createObjectURL(resp.data)
      const a = document.createElement('a')
      a.href = href; a.download = nom; a.click()
      URL.revokeObjectURL(href)
    } catch { toast.error('Erreur génération PDF.') }
  }

  const r = reservation
  const transitions = {
    EN_ATTENTE: ['CONFIRMEE', 'ANNULEE'],
    CONFIRMEE: ['EN_COURS', 'ANNULEE'],
    EN_COURS: ['TERMINEE', 'ANNULEE'],
    TERMINEE: [], ANNULEE: [],
  }
  const nexts = transitions[r.statut] || []
  const peutVerser = ['EN_ATTENTE', 'CONFIRMEE', 'EN_COURS'].includes(r.statut)
    && Number(r.reste_a_payer) > 0

  return (
    <div className="space-y-5 max-w-4xl">
      {/* En-tête */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/logements')} className="text-gray-400 hover:text-gray-600 text-sm">
            ← Retour
          </button>
          <h1 className="text-xl font-bold text-gray-900">{r.numero}</h1>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUT_COLORS[r.statut]}`}>
            {STATUT_LABELS[r.statut]}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => telechargerPdf(`/reservations/${r.id}/facture/`, `facture_${r.numero}.pdf`)}
            className="btn-secondary text-xs"
          >
            📄 Facture PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Logement */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">🏠 Logement</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Nom" value={r.logement_detail?.nom} />
            <Row label="Type" value={r.logement_detail?.type_logement_nom} />
            <Row label="Capacité" value={`${r.logement_detail?.capacite} personne(s)`} />
            {r.logement_detail?.options_detail?.length > 0 && (
              <Row label="Options" value={r.logement_detail.options_detail.map(o => o.nom).join(', ')} />
            )}
          </dl>
        </div>

        {/* Client */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">👤 Client</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Nom" value={r.client_detail?.nom_complet} />
            <Row label="Téléphone" value={r.client_detail?.telephone} />
            {r.client_detail?.email && <Row label="Email" value={r.client_detail.email} />}
            {r.client_detail?.nationalite && <Row label="Nationalité" value={r.client_detail.nationalite} />}
            {r.client_detail?.numero_piece && (
              <Row label={r.client_detail.type_piece || "Pièce d'identité"} value={r.client_detail.numero_piece} />
            )}
          </dl>
        </div>

        {/* Séjour */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">📅 Séjour</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Arrivée" value={fmtDate(r.date_arrivee)} />
            <Row label="Départ" value={fmtDate(r.date_depart)} />
            <Row label="Durée" value={`${r.nombre_nuits} nuit(s)`} />
            <Row label="Prix / nuit" value={`${fmt(r.prix_nuit_applique)} FCFA`} />
          </dl>
        </div>

        {/* Paiements */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">💰 Paiements</h2>
          <dl className="space-y-1.5 text-sm">
            <Row label="Prix/nuit × nuits" value={`${fmt(r.prix_nuit_applique)} × ${r.nombre_nuits} = ${fmt(r.montant_brut)} FCFA`} />
            {Number(r.montant_remise) > 0 && (
              <Row label={`Remise (${r.remise_type === 'POURCENTAGE' ? r.remise_valeur + '%' : 'fixe'})`}
                value={<span className="text-green-700 font-semibold">− {fmt(r.montant_remise)} FCFA</span>} />
            )}
            <Row label="Total dû" value={<span className="font-semibold">{fmt(r.montant_total)} FCFA</span>} />
            <Row label="Total versé" value={<span className="text-green-700 font-semibold">{fmt(r.total_verse)} FCFA</span>} />
            <Row label="Reste à payer" value={
              <span className={Number(r.reste_a_payer) > 0 ? 'text-red-600 font-bold' : 'text-green-600 font-semibold'}>
                {fmt(r.reste_a_payer)} FCFA
              </span>
            } />
          </dl>
        </div>
      </div>

      {/* Notes */}
      {r.notes && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-2">Notes</h2>
          <p className="text-sm text-gray-600">{r.notes}</p>
        </div>
      )}

      {/* Actions statut */}
      {nexts.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {nexts.map(s => (
            <button
              key={s}
              disabled={changingStatut}
              onClick={() => handleStatut(s)}
              className={s === 'ANNULEE' ? 'btn-secondary text-red-600 text-sm' : 'btn-primary text-sm'}
            >
              {changingStatut ? '…' : `→ ${STATUT_LABELS[s]}`}
            </button>
          ))}
        </div>
      )}

      {/* Versements */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-700">Versements ({r.versements?.length ?? 0})</h2>
          {peutVerser && (
            <button onClick={() => setShowVersement(true)} className="btn-primary text-xs">
              + Ajouter un versement
            </button>
          )}
        </div>
        {!r.versements || r.versements.length === 0 ? (
          <div className="p-6 text-center text-gray-400 text-sm">
            Aucun versement enregistré.
            {peutVerser && (
              <div className="mt-2">
                <button onClick={() => setShowVersement(true)} className="btn-primary text-xs">
                  + Enregistrer un paiement
                </button>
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
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {r.versements.map(v => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-xs text-primary-700 font-semibold">{v.numero_recu}</td>
                  <td className="px-4 py-2 text-xs">{fmtDate(v.date_versement)}</td>
                  <td className="px-4 py-2">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                      {TYPE_VERSEMENT_LABELS[v.type_versement] || v.type_versement}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs font-semibold text-green-700">
                    {fmt(v.montant)} FCFA
                  </td>
                  <td className="px-4 py-2 text-xs text-gray-500">{v.notes || '—'}</td>
                  <td className="px-4 py-2 text-xs text-gray-500">{v.created_by_nom}</td>
                  <td className="px-4 py-2">
                    <button
                      onClick={() => telechargerPdf(`/reservations/${r.id}/recu/${v.id}/`, `recu_${v.numero_recu}.pdf`)}
                      className="text-xs text-primary-600 hover:underline"
                      title="Télécharger le reçu"
                    >
                      🧾 Reçu
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Historique des actions */}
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
                  <p className="text-xs text-gray-400 mt-0.5">
                    {h.user_nom} — {fmtDateHeure(h.created_at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <VersementModal
        open={showVersement}
        onClose={() => setShowVersement(false)}
        reservation={reservation}
        onSaved={load}
      />
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="text-gray-500 w-32 flex-shrink-0">{label} :</dt>
      <dd className="text-gray-900 font-medium">{value ?? '—'}</dd>
    </div>
  )
}
