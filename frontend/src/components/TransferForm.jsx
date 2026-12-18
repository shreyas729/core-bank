import { useState } from 'react'
import { api } from '../api.js'

export default function TransferForm({ fromId, onSuccess }) {
  const [toId, setToId] = useState('')
  const [amount, setAmount] = useState('')
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleToIdChange(e) {
    setToId(e.target.value)
    setKey(crypto.randomUUID()) // different destination = different intention
  }

  function handleAmountChange(e) {
    setAmount(e.target.value)
    setKey(crypto.randomUUID()) // different amount = different intention
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')

    try {
      await api('/api/transactions/transfer', {
        method: 'POST',
        body: { fromId, toId: Number(toId), amount: Number(amount), key },
      })
      setToId('')
      setAmount('')
      setKey(crypto.randomUUID())
      onSuccess()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex flex-wrap gap-2">
        <input
          className="w-28 rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          type="number"
          placeholder="To account #"
          value={toId}
          onChange={handleToIdChange}
        />
        <input
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Transfer amount"
          value={amount}
          onChange={handleAmountChange}
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Transferring...' : 'Transfer'}
        </button>
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </form>
  )
}