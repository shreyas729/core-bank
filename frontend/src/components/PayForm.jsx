import { useState } from 'react'
import { api } from '../api.js'

export default function PayForm({ cardId }) {
  const [amount, setAmount] = useState('')
  const [merchant, setMerchant] = useState('')
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [duplicate, setDuplicate] = useState(false)

  function handleAmountChange(e) {
    setAmount(e.target.value)
    setKey(crypto.randomUUID())
    setDuplicate(false)
    setError('')
  }

  function handleMerchantChange(e) {
    setMerchant(e.target.value)
    setKey(crypto.randomUUID())
    setDuplicate(false)
    setError('')
  }

  async function send(confirmDuplicate) {
    if (loading) return
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const data = await api(`/api/cards/${cardId}/pay`, {
        method: 'POST',
        body: { amount: Number(amount), merchant, key, confirmDuplicate },
      })
      setMessage(`Paid. Account balance is now ${Number(data.balance).toFixed(2)}`)
      setAmount('')
      setMerchant('')
      setKey(crypto.randomUUID())
      setDuplicate(false)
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
    <form onSubmit={handleSubmit} className="mt-3 border-t border-gray-200 pt-3">
      <p className="mb-1 text-xs font-medium uppercase text-gray-500">Pay with this card</p>
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
          placeholder="Merchant"
          value={merchant}
          onChange={handleMerchantChange}
        />
        <input
          className="w-28 rounded border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Amount"
          value={amount}
          onChange={handleAmountChange}
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-purple-600 px-3 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
        >
          {loading ? 'Paying...' : 'Pay'}
        </button>
      </div>
      {message && <p className="mt-1 text-sm text-green-600">{message}</p>}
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