import api from './axios'

// Types de logement
export const getTypesLogement = (params = {}) => api.get('/types-logement/', { params })
export const createTypeLogement = (data) => api.post('/types-logement/', data)
export const updateTypeLogement = (id, data) => api.put(`/types-logement/${id}/`, data)
export const deleteTypeLogement = (id) => api.delete(`/types-logement/${id}/`)

// Options de logement
export const getOptionsLogement = (params = {}) => api.get('/options-logement/', { params })
export const createOptionLogement = (data) => api.post('/options-logement/', data)
export const updateOptionLogement = (id, data) => api.put(`/options-logement/${id}/`, data)

// Logements
export const getLogements = (params = {}) => api.get('/logements/', { params })
export const getLogement = (id) => api.get(`/logements/${id}/`)
export const createLogement = (data) => api.post('/logements/', data)
export const updateLogement = (id, data) => api.patch(`/logements/${id}/`, data)
export const deleteLogement = (id) => api.delete(`/logements/${id}/`)
export const getDisponibles = (params = {}) => api.get('/logements/disponibles/', { params })

// Clients
export const getClients = (params = {}) => api.get('/clients/', { params })
export const createClient = (data) => api.post('/clients/', data)
export const updateClient = (id, data) => api.patch(`/clients/${id}/`, data)

// Réservations
export const getReservations = (params = {}) => api.get('/reservations/', { params })
export const getReservation = (id) => api.get(`/reservations/${id}/`)
export const createReservation = (data) => api.post('/reservations/', data)
export const updateReservation = (id, data) => api.patch(`/reservations/${id}/`, data)
export const deleteReservation = (id) => api.delete(`/reservations/${id}/`)
export const changerStatutReservation = (id, statut) => api.patch(`/reservations/${id}/statut/`, { statut })
export const getStatsReservations = (params = {}) => api.get('/reservations/stats/', { params })
export const getStatsParType = (params = {}) => api.get('/logements/stats-par-type/', { params })

// Versements
export const getVersements = (params = {}) => api.get('/versements/', { params })
export const createVersement = (data) => api.post('/versements/', data)

// Historique
export const getHistoriqueReservation = (id) => api.get(`/reservations/${id}/historique/`)
