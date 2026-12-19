import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../api.js'
import PayForm from '../components/PayForm.jsx'
function CardItem({ card }) {
  const [step, setStep] = useState('masked') // masked -> otp -> revealed
  const [otp, setOtp] = useState('')
  const [revealed, setRevealed] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function requestOtp() {
    setError('')
    setMessage('')
    try {
      await api('/api/otps/request', {
        method: 'POST',
        body: { purpose: 'reveal_card' },
      })
      setStep('otp')
      setMessage('OTP sent. For now, check your backend terminal for the code.')
    } catch (err) {
      setError(err.message)
    }
  }

  async function reveal(e) {
    e.preventDefault()
    setError('')
    try {
      const data = await api(`/api/cards/${card.id}/reveal`, {
        method: 'POST',
        body: { otp },
      })
      setRevealed(data)
      setStep('revealed')
      setOtp('')
      setMessage('')
    } catch (err) {
      setError(err.message)
    }
  }

  function hide() {
    setRevealed(null)
    setStep('masked')
  }

  return (
    <li className="rounded-lg bg-white p-4 shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-lg tracking-wider text-gray-800">
            {step === 'revealed'
              ? revealed.number.replace(/(.{4})/g, '$1 ').trim()
              : `**** **** **** ${card.last4}`}
          </p>
          <p className="text-xs text-gray-500">
            Expiry {step === 'revealed' ? revealed.expiry : card.expiry}
          </p>
        </div>

        {step === 'masked' && (
          <button
            onClick={requestOtp}
            className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Reveal
          </button>
        )}
        {step === 'revealed' && (
          <button
            onClick={hide}
            className="rounded bg-gray-800 px-3 py-2 text-sm font-medium text-white hover:bg-gray-700"
          >
            Hide
          </button>
        )}
      </div>

      {step === 'otp' && (
        <form onSubmit={reveal} className="mt-3 flex gap-2">
          <input
            className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            placeholder="6-digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
          />
          <button
            type="submit"
            className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Confirm
          </button>
        </form>
      )}

      {message && <p className="mt-2 text-sm text-gray-600">{message}</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <PayForm cardId={card.id} />
    </li>
  )
}

export default function Cards() {
  const { id } = useParams()
  const accountId = Number(id)
  const [cards, setCards] = useState([])
  const [error, setError] = useState('')

  async function loadCards() {
    try {
      const data = await api(`/api/cards?accountId=${accountId}`)
      setCards(data)
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    loadCards()
  }, [accountId])

  async function handleCreate() {
    setError('')
    try {
      await api('/api/cards', { method: 'POST', body: { accountId } })
      loadCards()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div>
      <Link to="/" className="text-sm text-blue-600 hover:underline">
        &larr; Back to accounts
      </Link>

      <div className="mb-4 mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">
          Cards for account #{accountId}
        </h1>
        <button
          onClick={handleCreate}
          className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Create card
        </button>
      </div>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {cards.length === 0 ? (
        <p className="text-gray-600">No cards yet.</p>
      ) : (
        <ul className="space-y-4">
          {cards.map((card) => (
            <CardItem key={card.id} card={card} />
          ))}
        </ul>
      )}
    </div>
  )
}