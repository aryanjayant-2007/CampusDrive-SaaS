import { api } from './api';

export const organizationService = {
  async list(all = false) {
    const { data } = await api.get('/organizations', { params: all ? { all: 'true' } : undefined });
    return data.data.organizations;
  },
  async create(payload) {
    const { data } = await api.post('/organizations', payload);
    return data.data;
  },
  async getById(id) {
    const { data } = await api.get(`/organizations/${id}`);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/organizations/${id}`, payload);
    return data.data.organization;
  },
  async getPlatformOverview() {
    const { data } = await api.get('/admin/overview');
    return data.data;
  },
  async adminUpdateOrganization(id, payload) {
    const { data } = await api.patch(`/admin/organizations/${id}`, payload);
    return data.data.organization;
  },
};
