import api from './axios'

export const getParametres = () => api.get('/parametres/')
export const updateParametres = (data) => api.patch('/parametres/', data, {
  headers: { 'Content-Type': 'multipart/form-data' },
})
