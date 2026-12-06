import { api } from './api'
import { env } from '../lib/env'
import { travelService } from './travelService'

export const premiumService = {
  async getChecklist() {
    if (env.useMock || !travelService.lastTripId) return []
    const { data } = await api.get(`/vault/trips/${travelService.lastTripId}/checklist`)
    return data as Array<{ id: string; label: string; done: boolean }>
  },
  async generateChecklist() {
    if (env.useMock || !travelService.lastTripId) return []
    const { data } = await api.post(`/vault/trips/${travelService.lastTripId}/checklist/generate`)
    return data as Array<{ id: string; label: string; done: boolean }>
  },
  async addChecklist(label: string) {
    if (env.useMock || !travelService.lastTripId) return null
    const { data } = await api.post(`/vault/trips/${travelService.lastTripId}/checklist`, { label })
    return data
  },
  async updateChecklist(id: string, done: boolean) {
    if (env.useMock || !travelService.lastTripId) return null
    const { data } = await api.patch(`/vault/checklist/${id}`, { done })
    return data
  },
  async deleteChecklist(id: string) {
    if (!env.useMock && travelService.lastTripId) await api.delete(`/vault/checklist/${id}`)
  },
  async uploadDocument(tripId: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    const { data } = await api.post(`/vault/trips/${tripId}/documents`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
  async getDocuments(tripId: string) {
    const { data } = await api.get(`/vault/trips/${tripId}/documents`)
    return data
  },
  async getPlans() {
    const { data } = await api.get('/plans')
    return data
  },
  async getSubscription() {
    const { data } = await api.get('/subscriptions/me')
    return data
  },
  async getLoyalty() {
    const { data } = await api.get('/loyalty/me')
    return data
  },
  async getAdminUsers() {
    const { data } = await api.get('/admin/users')
    return data
  },
  async getAdminStats() {
    const { data } = await api.get('/admin/stats')
    return data
  },
}
