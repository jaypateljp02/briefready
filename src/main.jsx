import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ClientPage from './components/ClientPage.jsx'

// A link like /?c=<id> opens the client's answer page instead of the freelancer app.
const clientId = new URLSearchParams(window.location.search).get('c')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {clientId ? <ClientPage id={clientId} /> : <App />}
  </StrictMode>,
)
