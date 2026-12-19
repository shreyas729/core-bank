import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../api.js'

const LIMIT = 10

export default function History() {
  const { id } = useParams()
  const accountId = Number(id)
  const [page, setPage] = useState(1)
  const [transactions, setTransactions] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      setError('')
      try {
        const data = await api(
          `/api/transactions?accountId=${accountId}&page=${page}&limit=${LIMIT}`
        )
        setTransactions(data.transactions)
      } catch (err) {
        setError(err.message)
      }
    }
    load()
  }, [accountId, page])

  function describe(t) {
    if (t.type === 'deposit') return 'Deposit'
    if (t.type === 'withdraw') return 'Withdrawal'
    if (t.type === 'card_payment') return `Card payment to ${t.merchant}`
    if (t.from_account_id === accountId) return `Transfer to #${t.to_account_id}`
    return `Transfer from #${t.from_account_id}`
  }

  function isCredit(t) {
    if (t.type === 'deposit') return true
    if (t.type === 'withdraw') return false
    return t.to_account_id === accountId
  }

  return (
    <div>
      <Link to="/" className="text-sm text-blue-600 hover:underline">
        &larr; Back to accounts
      </Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold text-gray-800">
        History for account #{accountId}
      </h1>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {transactions.length === 0 ? (
        <p className="text-gray-600">No transactions on this page.</p>
      ) : (
        <ul className="divide-y divide-gray-200 rounded-lg bg-white shadow">
          {transactions.map((t) => (
            <li key={t.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="font-medium text-gray-800">{describe(t)}</p>
                <p className="text-xs text-gray-500">
                  {new Date(t.created_at).toLocaleString()}
                </p>
              </div>
              <p
                className={`font-semibold ${
                  isCredit(t) ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {isCredit(t) ? '+' : '-'}
                {Number(t.amount).toFixed(2)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex items-center justify-between">
        <button
          onClick={() => setPage(page - 1)}
          disabled={page === 1}
          className="rounded bg-gray-800 px-3 py-2 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-sm text-gray-600">Page {page}</span>
        <button
          onClick={() => setPage(page + 1)}
          disabled={transactions.length < LIMIT}
          className="rounded bg-gray-800 px-3 py-2 text-sm text-white hover:bg-gray-700 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  )
}