// src/main.tsx - Code chuẩn
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// XÓA HẾT CÁC DÒNG: import * as kv..., Deno.env.get..., createDemoUserData...

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)