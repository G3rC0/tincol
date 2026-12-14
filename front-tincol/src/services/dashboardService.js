import { api } from '../utils/api'

export async function getDashboardData() {
  return api.get('/admin/dashboard')
}
