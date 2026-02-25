import type { Artifact, ParsedDataResponse } from '../types'
import { apiClient } from './client'

export async function uploadArtifact(file: File): Promise<Artifact> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<Artifact>('/artifacts/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function parseArtifact(artifactId: string): Promise<ParsedDataResponse> {
  const { data } = await apiClient.post<ParsedDataResponse>(`/artifacts/${artifactId}/parse`)
  return data
}
