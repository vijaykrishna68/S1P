import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/index.css'
import { TestimonialsPage } from './TestimonialsPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TestimonialsPage />
  </StrictMode>,
)
