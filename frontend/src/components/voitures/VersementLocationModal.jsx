import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import Modal from '../modals/Modal'
import { createVersementLocation } from '../../api/voitures'

const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')
const today = () => new Date().toISOString().slice(0, 10)

export default function VersementLocationModal({ open, onClose, location, onSaved }) {
  const [form, setForm] = useState({ type_versement: 'PAIEMENT', date_versement: today(), montant: '', notes: '' })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) setForm({ type_versement: 'PAIEMENT', date_versement: today(), montant: '', notes: '' })
  }, [open])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async e => {
    e.preventDefault()
    if (!form.montant || Number(form.montant) <= 0) {
      toast.error('Le montant doit être supérieur à 0.')
      return
    }
    setLoading(true)
    try {
      await createVersementLocation({ ...form, location: location.id, montant: Number(form.montant) })
      toast.success('Versement enregistré.')
      onSaved()
      onClose()
    } catch (err) {
      const d = err.response?.data
      toast.error(d?.detail || d?.non_field_errors?.[0] || Object.values(d || {})[0]?.[0] || 'Erreur.')
    } finally {
      setLoading(false)
    }
  }

  if (!location) return null
  const reste = Number(location.reste_a_payer)

  return (
    <Modal open={open} onClose={onClose} title="Enregistrer un versement" size="sm">
      <div className="bg-blue-50 rounded-lg p-3 mb-4 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">Total dû :</span>
          <span className="font-semibold">{fmt(location.montant_total)} FCFA</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Déjà versé :</span>
          <span className="text-green-700 font-semibold">{fmt(location.total_verse)} FCFA</span>
        </div>
        <div className="flex justify-between border-t border-blue-200 mt-1 pt-1">
          <span className="text-gray-700 font-medium">Reste à payer :</span>
          <span className="text-red-600 font-bold">{fmt(reste)} FCFA</span>
        </div>
      </div>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Type *</label>
            <select className="input" value={form.type_versement} onChange={e => set('type_versement', e.target.value)}>
              <option value="ACOMPTE">Acompte</option>
              <option value="SOLDE">Solde</option>
              <option value="PAIEMENT">Paiement</option>
            </select>
          </div>
          <div>
            <label className="label">Date *</label>
            <input type="date" required className="input" value={form.date_versement} onChange={e => set('date_versement', e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label">Montant (FCFA) *</label>
          <input type="number" required min="1" max={reste} step="1" className="input text-right font-mono"
            placeholder="0" value={form.montant} onChange={e => set('montant', e.target.value)} />
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea rows={2} className="input resize-none" value={form.notes} onChange={e => set('notes', e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
