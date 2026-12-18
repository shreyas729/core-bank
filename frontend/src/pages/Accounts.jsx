import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import DepositForm from '../components/DepositForm.jsx'
import WithdrawForm from '../components/WithdrawForm.jsx'
import TransferForm from '../components/TransferForm.jsx'

export default function Accounts() {
  const [accounts, setAccounts] = useState([])
  const [error, setError] = useState('')

  async function loadAccounts() {
    try {
      const data = await api('/api/accounts')
      setAccounts(data)
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    loadAccounts()
  }, [])

  async function handleCreate() {
    setError('')
    try {
      await api('/api/accounts', { method: 'POST' })
      loadAccounts()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">My Accounts</h1>
        <button
          onClick={handleCreate}
          className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Create account
        </button>
      </div>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {accounts.length === 0 ? (
        <p className="text-gray-600">No accounts yet.</p>
      ) : (
        <ul className="space-y-4">
          {accounts.map((account) => (
            <li key={account.id} className="rounded-lg bg-white p-4 shadow">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-gray-500">Account #{account.id}</p>
                  <p className="text-2xl font-bold text-gray-800">
                    {Number(account.balance).toFixed(2)}
                  </p>
                </div>
                <div className="flex gap-3 text-sm">
                  <Link
                    to={`/accounts/${account.id}/history`}
                    className="text-blue-600 hover:underline"
                  >
                    History
                  </Link>
                  <Link
                    to={`/accounts/${account.id}/cards`}
                    className="text-blue-600 hover:underline"
                  >
                    Cards
                  </Link>
                </div>
              </div>

              <div className="mt-4 space-y-3 border-t border-gray-200 pt-4">
                <div>
                  <p className="mb-1 text-xs font-medium uppercase text-gray-500">Deposit</p>
                  <DepositForm accountId={account.id} onSuccess={loadAccounts} />
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium uppercase text-gray-500">Withdraw</p>
                  <WithdrawForm accountId={account.id} onSuccess={loadAccounts} />
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium uppercase text-gray-500">Transfer</p>
                  <TransferForm fromId={account.id} onSuccess={loadAccounts} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}