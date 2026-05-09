import api from './axios'

// Types de voiture
export const getTypesVoiture = (params = {}) => api.get('/types-voiture/', { params })
export const createTypeVoiture = (data) => api.post('/types-voiture/', data)
export const updateTypeVoiture = (id, data) => api.put(`/types-voiture/${id}/`, data)

// Voitures
export const getVoitures = (params = {}) => api.get('/voitures/', { params })
export const getVoiture = (id) => api.get(`/voitures/${id}/`)
export const createVoiture = (data) => api.post('/voitures/', data)
export const updateVoiture = (id, data) => api.patch(`/voitures/${id}/`, data)
export const getDisponiblesVoiture = (params = {}) => api.get('/voitures/disponibles/', { params })

// Locations
export const getLocations = (params = {}) => api.get('/locations/', { params })
export const getLocation = (id) => api.get(`/locations/${id}/`)
export const createLocation = (data) => api.post('/locations/', data)
export const updateLocation = (id, data) => api.patch(`/locations/${id}/`, data)
export const deleteLocation = (id) => api.delete(`/locations/${id}/`)
export const changerStatutLocation = (id, statut) => api.patch(`/locations/${id}/statut/`, { statut })
export const getStatsLocations = (params = {}) => api.get('/locations/stats/', { params })
export const getHistoriqueLocation = (id) => api.get(`/locations/${id}/historique/`)

// Versements
export const getVersementsLocation = (params = {}) => api.get('/versements-location/', { params })
export const createVersementLocation = (data) => api.post('/versements-location/', data)
