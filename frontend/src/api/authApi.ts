import http from './httpClient'

export interface RegisterPayload {
  username: string
  email: string
  password: string
  deviceName: string
  deviceType: string
  identitySigningPublicKey: string
  identityDhPublicKey: string
  fingerprint: string
  verificationCode?: string
  historyDhPublicKey?: string
}

export interface DeviceInfo {
  id: string
  name: string
  fingerprint: string
  createdAt: string
}

export interface UserInfo {
  id: string
  username: string
  userTag: string
  email: string
  avatarDataUrl?: string | null
  presenceStatus?: 'online' | 'busy' | 'offline'
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  user: UserInfo
  device: DeviceInfo | null
  registeredDevices?: DeviceInfo[]
}

export type RegisterDevicePayload = Omit<RegisterPayload, 'username' | 'email' | 'password'>

export interface DeviceVerificationCodeResponse {
  message: string
  devCode?: string | null
}

export async function addDevice(payload: RegisterDevicePayload): Promise<DeviceInfo> {
  const res = await http.post<DeviceInfo>('/devices', payload)
  return res.data
}

export async function requestDeviceVerificationCode(): Promise<DeviceVerificationCodeResponse> {
  const res = await http.post<DeviceVerificationCodeResponse>('/devices/verification-code')
  return res.data
}

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
  const res = await http.post<AuthResponse>('/auth/register', payload)
  return res.data
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const res = await http.post<AuthResponse>('/auth/login', { email, password })
  return res.data
}

export async function refresh(refreshToken: string): Promise<AuthResponse> {
  const res = await http.post<AuthResponse>('/auth/refresh', { refreshToken })
  return res.data
}

export async function logout(refreshToken: string): Promise<void> {
  await http.post('/auth/logout', { refreshToken })
}
