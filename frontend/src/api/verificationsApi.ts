import http from './httpClient'

export interface VerificationStatus {
  userId: string
  verified: boolean
  fingerprint: string | null
  verifiedAt: string | null
}

export async function getVerification(userId: string): Promise<VerificationStatus> {
  const res = await http.get<VerificationStatus>(`/verifications/${userId}`)
  return res.data
}

export async function verifyUser(userId: string, fingerprint: string): Promise<VerificationStatus> {
  const res = await http.put<VerificationStatus>(`/verifications/${userId}`, { fingerprint })
  return res.data
}
