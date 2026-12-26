import { api } from './api';

export const memberService = {
  async list() {
    const { data } = await api.get('/members');
    return data.data;
  },
  async invite(payload) {
    const { data } = await api.post('/members/invite', payload);
    return data.data;
  },
  async updateRole(memberId, role) {
    const { data } = await api.patch(`/members/${memberId}`, { role });
    return data.data.member;
  },
  async remove(memberId) {
    const { data } = await api.delete(`/members/${memberId}`);
    return data.data;
  },
  async revokeInvitation(invitationId) {
    const { data } = await api.delete(`/members/invitations/${invitationId}`);
    return data.data;
  },
};
