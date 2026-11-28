import { BACKEND_API_URL } from "../config/api";

import axios from 'axios'

const libraryApi = axios.create({
  baseURL: `${BACKEND_API_URL}/resources`,
  headers: {
    'Content-Type': 'application/json',
  },
})

libraryApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

export const getLibraryResources = async () => {
  const response = await libraryApi.get('/')
  return response.data
}
