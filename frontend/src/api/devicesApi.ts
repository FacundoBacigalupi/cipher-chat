import http from './httpClient'

export interface PreKeyBundle {
  identitySigningPublicKey: string
  identityDhPublicKey: string
  signedPreKeyId: number
  signedPreKeyPublicKey: string
  signedPreKeySignature: string
  oneTimePreKeyId: number | null
  oneTimePreKeyPublicKey: string | null
}

export interface Device {
  id: string
  name: string
  fingerprint: string
  lastSeenAt: string | null
  createdAt: string
}

export interface DeviceVerificationCodeResponse {
  message: string
  devCode?: string | null
}

export async function getPreKeyBundle(deviceId: string, consumeOneTimePreKey = true): Promise<PreKeyBundle> {
  const res = await http.get<PreKeyBundle>(`/devices/${deviceId}/prekey-bundle`, {
    params: { consumeOneTimePreKey },
  })
  return res.data
}

export async function uploadOneTimePreKeys(
  deviceId: string,
  keys: { keyId: number; publicKey: string }[],
): Promise<void> {
  await http.post(`/devices/${deviceId}/one-time-prekeys`, { oneTimePreKeys: keys })
}

export async function requestDeviceVerificationCode(): Promise<DeviceVerificationCodeResponse> {
  const res = await http.post<DeviceVerificationCodeResponse>('/devices/verification-code')
  return res.data
}

export async function revokeDevice(deviceId: string, verificationCode: string): Promise<void> {
  await http.delete(`/devices/${deviceId}`, { data: { verificationCode } })
}

export async function getUserDevices(userId: string): Promise<Device[]> {
  const res = await http.get<Device[]>(`/users/${userId}/devices`)
  return res.data
}
