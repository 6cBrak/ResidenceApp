import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { getReservations, getStatsReservations, getStatsParType, changerStatutReservation } from '../../api/logements'
import { useAuth } from '../../context/AuthContext'
import ReservationModal from '../../components/logements/ReservationModal'
import LogementModal from '../../components/logements/LogementModal'

const STATUT_LABELS = {
  EN_ATTENTE: 'En attente',
  CONFIRMEE: 'Confirmée',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
}
const STATUT_COLORS = {
  EN_ATTENTE: 'bg-yellow-100 text-yellow-800',
  CONFIRMEE: 'bg-blue-100 text-blue-800',
  EN_COURS: 'bg-green-100 text-green-800',
  TERMINEE: 'bg-gray-100 text-gray-700',
  ANNULEE: 'bg-red-100 text-red-700',
}

const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')
const isDepasse = (r) =>
  r.statut === 'EN_COURS' && new Date(r.date_depart) < new Date(new Date().toDateString())

export default function LogementsPage() {
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const [reservations, setReservations] = useState([])
  const [stats, setStats] = useState(null)
  const [statsParType, setStatsParType] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filtreStatut, setFiltreStatut] = useState('')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [showReservation, setShowReservation] = useState(false)
  const [showLogement, setShowLogement] = useState(false)

  const annee = new Date().getFullYear()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (search) params.search = search
      if (filtreStatut) params.statut = filtreStatut
      if (dateDebut) params.date_debut = dateDebut
      if (dateFin) params.date_fin = dateFin

      const typeParams = {}
      if (dateDebut) typeParams.date_debut = dateDebut
      if (dateFin) typeParams.date_fin = dateFin

      const [resRes, statsRes, typeRes] = await Promise.all([
        getReservations(params),
        getStatsReservations({ annee }),
        getStatsParType(typeParams),
      ])
      setReservations(resRes.data.results || resRes.data)
      setStats(statsRes.data)
      setStatsParType(typeRes.data)
    } catch {
      toast.error('Erreur de chargement.')
    } finally {
      setLoading(false)
    }
  }, [search, filtreStatut, dateDebut, dateFin, annee])

  useEffect(() => { load() }, [load])

  const handleStatut = async (e, res, statut) => {
    e.stopPropagation()
    try {
      await changerStatutReservation(res.id, statut)
      toast.success(`Statut mis à jour : ${STATUT_LABELS[statut]}`)
      load()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur.')
    }
  }

  const clearDates = () => { setDateDebut(''); setDateFin('') }

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Logements — Réservations</h1>
          <p className="text-sm text-gray-500">Gestion des séjours et encaissements</p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <button onClick={() => setShowLogement(true)} className="btn-secondary text-sm">
              Gérer les logements
            </button>
          )}
          <button onClick={() => setShowReservation(true)} className="btn-primary text-sm">
            + Nouvelle réservation
          </button>
        </div>
      </div>

      {/* Statistiques annuelles */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total réservations', value: stats.total_reservations, color: 'text-gray-900' },
            { label: 'En cours', value: stats.par_statut?.EN_COURS ?? 0, color: 'text-green-700' },
            { label: 'En attente', value: (stats.par_statut?.EN_ATTENTE ?? 0) + (stats.par_statut?.CONFIRMEE ?? 0), color: 'text-yellow-700' },
            { label: 'Encaissé (année)', value: `${fmt(stats.total_encaisse)} FCFA`, color: 'text-primary-700' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-lg border border-gray-200 p-3 text-center shadow-sm">
              <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-gray-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Disponibilité par type */}
      {statsParType.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-700">
              Disponibilité par type
              {(dateDebut || dateFin) && (
                <span className="ml-2 text-xs font-normal text-primary-600">
                  {dateDebut && dateFin
                    ? `du ${new Date(dateDebut).toLocaleDateString('fr-FR')} au ${new Date(dateFin).toLocaleDateString('fr-FR')}`
                    : dateDebut ? `à partir du ${new Date(dateDebut).toLocaleDateString('fr-FR')}`
                    : `jusqu'au ${new Date(dateFin).toLocaleDateString('fr-FR')}`}
                </span>
              )}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {statsParType.map(t => (
              <div key={t.id} className="border border-gray-100 rounded-lg p-3 bg-gray-50">
                <div className="text-xs font-semibold text-gray-700 mb-2 truncate" title={t.nom}>{t.nom}</div>
                <div className="flex gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                    {t.disponible} dispo
                  </span>
                  {t.indisponible > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />
                      {t.indisponible} occupé{t.indisponible > 1 ? 's' : ''}
                    </span>
                  )}
                  {t.maintenance > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 font-medium">
                      {t.maintenance} maint.
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-400 mt-1.5">{t.total} chambre{t.total > 1 ? 's' : ''} au total</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtres */}
      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="search"
          className="input w-56 text-sm"
          placeholder="N° réservation, client, logement…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="input w-40 text-sm" value={filtreStatut} onChange={e => setFiltreStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <div className="flex items-center gap-1.5 text-sm text-gray-600">
          <span className="text-xs text-gray-500">Du</span>
          <input
            type="date"
            className="input text-sm w-36"
            value={dateDebut}
            onChange={e => setDateDebut(e.target.value)}
          />
          <span className="text-xs text-gray-500">Au</span>
          <input
            type="date"
            className="input text-sm w-36"
            value={dateFin}
            onChange={e => setDateFin(e.target.value)}
          />
          {(dateDebut || dateFin) && (
            <button onClick={clearDates} className="text-xs text-gray-400 hover:text-red-500 ml-1" title="Effacer les dates">
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Chargement…</div>
        ) : reservations.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">
            Aucune réservation trouvée.
            <div className="mt-3">
              <button onClick={() => setShowReservation(true)} className="btn-primary text-sm">
                + Créer la première réservation
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600">N° / Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600">Logement</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600">Client</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600">Arrivée → Départ</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600">Nuits</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600">Total</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600">Versé</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600">Reste</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600">Statut</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reservations.map(r => (
                  <tr
                    key={r.id}
                    onClick={() => navigate(`/logements/reservations/${r.id}`)}
                    className={`cursor-pointer transition-colors ${isDepasse(r) ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-primary-50'}`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-primary-700">{r.numero}</div>
                      <div className="text-xs text-gray-400">
                        {new Date(r.created_at).toLocaleDateString('fr-FR')}
                      </div>
                      {isDepasse(r) && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 bg-red-100 text-red-700 text-xs font-semibold rounded">
                          ⚠ Départ dépassé
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.logement_nom}</div>
                      <div className="text-xs text-gray-400">{r.type_logement}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.client_nom}</div>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-gray-600">
                      <div>{new Date(r.date_arrivee).toLocaleDateString('fr-FR')}</div>
                      <div>{new Date(r.date_depart).toLocaleDateString('fr-FR')}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs">{r.nombre_nuits}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{fmt(r.montant_total)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-green-700">{fmt(r.total_verse)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      <span className={Number(r.reste_a_payer) > 0 ? 'text-red-600 font-semibold' : 'text-green-600'}>
                        {fmt(r.reste_a_payer)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                      <StatutMenu reservation={r} onStatut={handleStatut} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={e => { e.stopPropagation(); navigate(`/logements/reservations/${r.id}`) }}
                        className="text-xs text-primary-600 hover:underline"
                      >
                        Détail →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReservationModal open={showReservation} onClose={() => setShowReservation(false)} onSaved={load} />
      <LogementModal open={showLogement} onClose={() => setShowLogement(false)} />
    </div>
  )
}

function StatutMenu({ reservation, onStatut }) {
  const [open, setOpen] = useState(false)
  const transitions = {
    EN_ATTENTE: ['CONFIRMEE', 'ANNULEE'],
    CONFIRMEE: ['EN_COURS', 'ANNULEE'],
    EN_COURS: ['TERMINEE', 'ANNULEE'],
    TERMINEE: [],
    ANNULEE: [],
  }
  const nexts = transitions[reservation.statut] || []

  return (
    <div className="relative inline-block">
      <span
        className={`px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer select-none ${STATUT_COLORS[reservation.statut]}`}
        onClick={() => nexts.length && setOpen(o => !o)}
        title={nexts.length ? 'Changer le statut' : ''}
      >
        {STATUT_LABELS[reservation.statut]}
        {nexts.length > 0 && ' ▾'}
      </span>
      {open && (
        <div className="absolute z-20 right-0 mt-1 bg-white border border-gray-200 rounded shadow-lg min-w-max">
          {nexts.map(s => (
            <button
              key={s}
              className="block w-full text-left px-3 py-1.5 text-xs hover:bg-primary-50 hover:text-primary-700"
              onClick={(e) => { setOpen(false); onStatut(e, reservation, s) }}
            >
              → {STATUT_LABELS[s]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
