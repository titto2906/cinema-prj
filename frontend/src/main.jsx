import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

// TODO (FE1): bọc <BrowserRouter> và <AuthProvider> ở đây khi làm thẻ W1-F2.
createRoot(document.getElementById('root')).render(<App />)
