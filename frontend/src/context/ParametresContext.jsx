import { createContext, useContext, useState, useEffect } from 'react'
import { getParametres } from '../api/parametres'

const ParametresContext = createContext(null)

export function ParametresProvider({ children }) {
  const [parametres, setParametres] = useState({ nom_entreprise: 'ResidenceApp' })

  const reload = () => {
    if (!localStorage.getItem('access')) return
    getParametres()
      .then(r => setParametres(r.data))
      .catch(() => {})
  }

  useEffect(() => { reload() }, [])

  return (
    <ParametresContext.Provider value={{ parametres, reload }}>
      {children}
    </ParametresContext.Provider>
  )
}

export const useParametres = () => useContext(ParametresContext)
