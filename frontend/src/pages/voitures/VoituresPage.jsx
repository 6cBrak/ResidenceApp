import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { getLocations, getStatsLocations, changerStatutLocation } from '../../api/voitures'
import { useAuth } from '../../context/AuthContext'
import LocationModal from '../../components/voitures/LocationModal'
import VoitureModal from '../../components/voitures/VoitureModal'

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

const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')
const fmtDate = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString('fr-FR') : '—'
const isDepasse = (r) => r.statut === 'EN_COURS' && new Date(r.date_retour) < new Date(new Date().toDateString())

export default function VoituresPage() {
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const [locations, setLocations] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filtreStatut, setFiltreStatut] = useState('')
  const [dateDebut, setDateDebut] = useState('')
  const [dateFin, setDateFin] = useState('')
  const [showLocation, setShowLocation] = useState(false)
  const [showVoiture, setShowVoiture] = useState(false)

  const annee = new Date().getFullYear()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (search) params.search = search
      if (filtreStatut) params.statut = filtreStatut
      if (dateDebut) params.date_debut = dateDebut
      if (dateFin) params.date_fin = dateFin

      const [locRes, statsRes] = await Promise.all([
        getLocations(params),
        getStatsLocations({ annee }),
      ])
      setLocations(locRes.data.results || locRes.data)
      setStats(statsRes.data)
    } catch {
      toast.error('Erreur de chargement.')
    } finally {
      setLoading(false)
    }
  }, [search, filtreStatut, dateDebut, dateFin, annee])

  useEffect(() => { load() }, [load])

  const handleStatut = async (e, loc, statut) => {
    e.stopPropagation()
    try {
      await changerStatutLocation(loc.id, statut)
      toast.success(`Statut → ${STATUT_LABELS[statut]}`)
      load()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur.')
    }
  }

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Location de véhicules</h1>
          <p className="text-sm text-gray-500">Gestion des locations et encaissements</p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <button onClick={() => setShowVoiture(true)} className="btn-secondary text-sm">
              Gérer les véhicules
            </button>
          )}
          <button onClick={() => setShowLocation(true)} className="btn-primary text-sm">
            + Nouvelle location
          </button>
        </div>
      </div>

      {/* Statistiques */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total locations', value: stats.total_locations, color: 'text-gray-900' },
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

      {/* Filtres */}
      <div className="flex flex-wrap gap-2 items-center">
        <input type="search" className="input w-56 text-sm"
          placeholder="N° location, client, véhicule…"
          value={search} onChange={e => setSearch(e.target.value)} />
        <select className="input w-40 text-sm" value={filtreStatut} onChange={e => setFiltreStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="flex items-center gap-1.5 text-sm">
          <span className="text-xs text-gray-500">Du</span>
          <input type="date" className="input text-sm w-36" value={dateDebut} onChange={e => setDateDebut(e.target.value)} />
          <span className="text-xs text-gray-500">Au</span>
          <input type="date" className="input text-sm w-36" value={dateFin} onChange={e => setDateFin(e.target.value)} />
          {(dateDebut || dateFin) && (
            <button onClick={() => { setDateDebut(''); setDateFin('') }} className="text-xs text-gray-400 hover:text-red-500">✕</button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Chargement…</div>
        ) : locations.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">
            Aucune location trouvée.
            <div className="mt-3">
              <button onClick={() => setShowLocation(true)} className="btn-primary text-sm">+ Créer la première location</button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600">N° / Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600">Véhicule</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600">Client</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600">Départ → Retour</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600">Jours</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600">Total</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600">Versé</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-600">Reste</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600">Zone / Chauffeur</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600">Statut</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {locations.map(l => (
                  <tr key={l.id} onClick={() => navigate(`/voitures/locations/${l.id}`)}
                    className={`cursor-pointer transition-colors ${isDepasse(l) ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-primary-50'}`}>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-primary-700">{l.numero}</div>
                      <div className="text-xs text-gray-400">{fmtDate(l.created_at?.slice(0, 10))}</div>
                      {isDepasse(l) && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 bg-red-100 text-red-700 text-xs font-semibold rounded">⚠ Retour dépassé</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{l.voiture_label}</div>
                      <div className="text-xs text-gray-400">{l.type_voiture}</div>
                    </td>
                    <td className="px-4 py-3 font-medium">{l.client_nom}</td>
                    <td className="px-4 py-3 text-center text-xs text-gray-600">
                      <div>{fmtDate(l.date_depart)}</div>
                      <div>{fmtDate(l.date_retour)}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs">{l.nombre_jours}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{fmt(l.montant_total)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-green-700">{fmt(l.total_verse)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      <span className={Number(l.reste_a_payer) > 0 ? 'text-red-600 font-semibold' : 'text-green-600'}>
                        {fmt(l.reste_a_payer)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="text-xs text-gray-600">{l.zone_display}</div>
                      {l.avec_chauffeur && <div className="text-xs text-blue-600 font-medium">Avec chauffeur</div>}
                    </td>
                    <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                      <StatutMenu location={l} onStatut={handleStatut} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={e => { e.stopPropagation(); navigate(`/voitures/locations/${l.id}`) }}
                        className="text-xs text-primary-600 hover:underline">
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

      <LocationModal open={showLocation} onClose={() => setShowLocation(false)} onSaved={load} />
      <VoitureModal open={showVoiture} onClose={() => setShowVoiture(false)} />
    </div>
  )
}

function StatutMenu({ location, onStatut }) {
  const [open, setOpen] = useState(false)
  const transitions = {
    EN_ATTENTE: ['CONFIRMEE', 'ANNULEE'],
    CONFIRMEE: ['EN_COURS', 'ANNULEE'],
    EN_COURS: ['TERMINEE', 'ANNULEE'],
    TERMINEE: [], ANNULEE: [],
  }
  const nexts = transitions[location.statut] || []
  return (
    <div className="relative inline-block">
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer select-none ${STATUT_COLORS[location.statut]}`}
        onClick={() => nexts.length && setOpen(o => !o)}
        title={nexts.length ? 'Changer le statut' : ''}>
        {STATUT_LABELS[location.statut]}{nexts.length > 0 && ' ▾'}
      </span>
      {open && (
        <div className="absolute z-20 right-0 mt-1 bg-white border border-gray-200 rounded shadow-lg min-w-max">
          {nexts.map(s => (
            <button key={s} className="block w-full text-left px-3 py-1.5 text-xs hover:bg-primary-50 hover:text-primary-700"
              onClick={e => { setOpen(false); onStatut(e, location, s) }}>
              → {STATUT_LABELS[s]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
