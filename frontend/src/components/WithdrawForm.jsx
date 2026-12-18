import { useState } from 'react'
import { api } from '../api.js'

export default function WithdrawForm({ accountId, onSuccess }) {
  const [amount, setAmount] = useState('')
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleAmountChange(e) {
    setAmount(e.target.value)
    setKey(crypto.randomUUID()) // a different amount is a different intention
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')

    try {
      await api('/api/transactions/withdraw', {
        method: 'POST',
        body: { accountId, amount: Number(amount), key },
      })
      setAmount('')
      setKey(crypto.randomUUID()) // success: the next deposit is a new action
      onSuccess()
    } catch (err) {
      setError(err.message) // failure: keep the same key, so pressing again is a safe retry
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Withdraw amount"
          value={amount}
          onChange={handleAmountChange}
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
        >
          {loading ? 'Withdrawing...' : 'Withdraw'}
        </button>
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </form>
  )
}