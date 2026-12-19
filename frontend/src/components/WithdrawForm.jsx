import { useState } from 'react'
import { api } from '../api.js'

export default function WithdrawForm({ accountId, onSuccess }) {
  const [amount, setAmount] = useState('')
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [duplicate, setDuplicate] = useState(false)

  function handleAmountChange(e) {
    setAmount(e.target.value)
    setKey(crypto.randomUUID())
    setDuplicate(false)
    setError('')
  }

  async function send(confirmDuplicate) {
    if (loading) return
    setLoading(true)
    setError('')

    try {
      await api('/api/transactions/withdraw', {
        method: 'POST',
        body: { accountId, amount: Number(amount), key, confirmDuplicate },
      })
      setAmount('')
      setKey(crypto.randomUUID())
      setDuplicate(false)
      onSuccess()
    } catch (err) {
      setError(err.message)
      setDuplicate(err.code === 'DUPLICATE_TRANSACTION')
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    send(false)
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
      {duplicate && (
        <button
          type="button"
          onClick={() => send(true)}
          disabled={loading}
          className="mt-1 rounded bg-red-600 px-3 py-1 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
        >
          Send anyway
        </button>
      )}
    </form>
  )
}