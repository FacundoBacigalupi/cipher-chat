import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios'

let _getToken: (() => string | null) | null = null
let _refreshFn: (() => Promise<string | null>) | null = null

export function configureHttpClient(
  getToken: () => string | null,
  refresh: () => Promise<string | null>,
): void {
  _getToken = getToken
  _refreshFn = refresh
}

const http: AxiosInstance = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = _getToken?.()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshing: Promise<string | null> | null = null

http.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err.config
    const canRefresh = err.response?.status === 401 || err.response?.status === 403
    if (canRefresh && !original._retry && _refreshFn) {
      original._retry = true
      if (!refreshing) refreshing = _refreshFn().finally(() => { refreshing = null })
      const newToken = await refreshing
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`
        return http(original)
      }
    }
    return Promise.reject(err)
  },
)

export default http
