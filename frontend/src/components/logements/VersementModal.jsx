import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import Modal from '../modals/Modal'
import { createVersement } from '../../api/logements'

const today = () => new Date().toISOString().slice(0, 10)
const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')

export default function VersementModal({ open, onClose, reservation, onSaved }) {
  const [form, setForm] = useState({ type_versement: 'PAIEMENT', date_versement: today(), montant: '', notes: '' })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open && reservation) {
      const reste = Number(reservation.reste_a_payer)
      setForm({
        type_versement: reservation.total_verse == 0 ? 'ACOMPTE' : 'SOLDE',
        date_versement: today(),
        montant: reste > 0 ? String(reste) : '',
        notes: '',
      })
    }
  }, [open, reservation])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.montant || Number(form.montant) <= 0) {
      toast.error('Le montant doit être supérieur à 0.')
      return
    }
    setLoading(true)
    try {
      await createVersement({
        reservation: reservation.id,
        type_versement: form.type_versement,
        date_versement: form.date_versement,
        montant: form.montant,
        notes: form.notes,
      })
      toast.success('Versement enregistré. Opération de caisse créée automatiquement.')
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

  if (!reservation) return null

  const reste = Number(reservation.reste_a_payer)

  return (
    <Modal open={open} onClose={onClose} title="Enregistrer un versement">
      {/* Info réservation */}
      <div className="bg-gray-50 rounded-lg p-3 mb-4 text-sm space-y-1">
        <div className="font-semibold text-gray-700">{reservation.numero}</div>
        <div className="text-gray-500">
          {reservation.logement_detail?.nom ?? reservation.logement_nom} · {reservation.client_detail?.nom_complet ?? reservation.client_nom}
        </div>
        <div className="flex gap-4 mt-1">
          <span>Total : <strong>{fmt(reservation.montant_total)} FCFA</strong></span>
          <span>Versé : <strong className="text-green-700">{fmt(reservation.total_verse)} FCFA</strong></span>
          <span>Reste : <strong className={reste > 0 ? 'text-red-600' : 'text-green-600'}>{fmt(reste)} FCFA</strong></span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Type de versement *</label>
            <select className="input" value={form.type_versement} onChange={e => set('type_versement', e.target.value)}>
              <option value="ACOMPTE">Acompte</option>
              <option value="SOLDE">Solde</option>
              <option value="PAIEMENT">Paiement</option>
            </select>
          </div>
          <div>
            <label className="label">Date *</label>
            <input type="date" required className="input"
              value={form.date_versement}
              onChange={e => set('date_versement', e.target.value)} />
          </div>
        </div>

        <div>
          <label className="label">Montant (FCFA) *</label>
          <input
            type="number" required min="1" step="1"
            className="input text-right font-mono text-lg"
            placeholder="0"
            max={reste}
            value={form.montant}
            onChange={e => set('montant', e.target.value)}
          />
          {Number(form.montant) > reste && (
            <p className="text-xs text-red-600 mt-1">⚠ Dépasse le reste à payer ({fmt(reste)} FCFA)</p>
          )}
        </div>

        <div>
          <label className="label">Notes</label>
          <textarea rows={2} className="input resize-none" placeholder="Référence, mode de paiement…"
            value={form.notes} onChange={e => set('notes', e.target.value)} />
        </div>

        <p className="text-xs text-gray-400 bg-gray-50 rounded p-2">
          Une opération d'entrée sera automatiquement créée dans le journal de caisse.
        </p>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          <button type="submit" disabled={loading || Number(form.montant) > reste} className="btn-primary">
            {loading ? 'Enregistrement…' : 'Enregistrer le versement'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
