import { useMemo, useState } from 'react'
import { getSeat } from '../../data/inventory'
import { computeTotals, validateCustomer, type CustomerDetails } from '../../engines/booking'
import { useApp } from '../../store/useApp'
import { fmt } from '../../utils/stats'
import { Drawer } from './Drawer'

export function Checkout() {
  const holds = useApp((s) => s.holds)
  const checkout = useApp((s) => s.checkout)
  const setPanel = useApp((s) => s.setPanel)
  const toast = useApp((s) => s.toast)
  const seats = useMemo(() => Object.keys(holds).map((id) => getSeat(id)!).filter(Boolean), [holds])
  const totals = computeTotals(seats)
  const [form, setForm] = useState<CustomerDetails>({ name: '', email: '', phone: '', cardLast4: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerDetails, string>>>({})
  const [busy, setBusy] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!seats.length) return toast('Your hold expired — pick seats again')
    const v = validateCustomer(form)
    setErrors(v.errors)
    if (!v.ok) return
    setBusy(true)
    setTimeout(() => { checkout(form); setBusy(false) }, 1400) // simulated processing
  }
  const field = (k: keyof CustomerDetails, label: string, type = 'text', hint?: string, mode?: 'numeric' | 'tel') => (
    <label className="block">
      <span className="label">{label}</span>
      <input
        type={type} value={form[k]} inputMode={mode} autoComplete={k === 'name' ? 'name' : k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'off'}
        maxLength={k === 'cardLast4' ? 4 : 80}
        onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-err` : undefined}
        className="mt-1" placeholder={hint}
      />
      {errors[k] && <span id={`${k}-err`} role="alert" className="mt-1 block text-xs text-[#ff8da1]">{errors[k]}</span>}
    </label>
  )
  return (
    <Drawer title="Checkout">
      <div className="border border-lavender/40 bg-violet/10 p-3 text-xs text-lavender">SIMULATED TRANSACTION — no real payment is taken. Do not enter real card details.</div>
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        {field('name', 'Full name', 'text', 'Ada Lovelace')}
        {field('email', 'Email', 'email', 'ada@example.com')}
        {field('phone', 'Phone', 'tel', '+1 555 010 2030', 'tel')}
        {field('cardLast4', 'Demo payment code (any 4 digits)', 'text', '4242', 'numeric')}
        <div className="space-y-1 border-t border-white/10 pt-4 text-sm">
          <div className="flex justify-between text-silver/70"><span>{seats.length} ticket{seats.length === 1 ? '' : 's'}</span><span>{fmt(totals.subtotal)}</span></div>
          <div className="flex justify-between text-silver/70"><span>Service fee</span><span>{fmt(totals.fee)}</span></div>
          <div className="flex justify-between text-lg font-bold text-white"><span>Total</span><span>{fmt(totals.total)}</span></div>
        </div>
        <button type="submit" className="btn btn-gold min-h-12 w-full" disabled={busy || !seats.length}>{busy ? 'Processing demo payment…' : `Pay ${fmt(totals.total)} (demo)`}</button>
        <button type="button" className="btn w-full" onClick={() => setPanel('cart')} disabled={busy}>Back to cart</button>
      </form>
    </Drawer>
  )
}
