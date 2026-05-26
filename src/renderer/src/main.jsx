import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { UsersProvider } from './context/UsersContext'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <UsersProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </UsersProvider>
  </React.StrictMode>
)
