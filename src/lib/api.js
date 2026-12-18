export const API_URL = (process.env.NEXT_PUBLIC_API_URL || '/api/proxy').trim();

export const getHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export const api = {
  auth: {
    login: async (email, password) => {
      const formData = new URLSearchParams();
      formData.append('username', email);
      formData.append('password', password);

      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString()
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Login failed');
      }
      return res.json();
    },
    register: async (email, password, fullName, role) => {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, full_name: fullName, role })
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Registration failed');
      }
      return res.json();
    },
    googleLogin: async (accessToken, role) => {
      const res = await fetch(`${API_URL}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: accessToken, role })
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Google login failed');
      }
      return res.json();
    },
    me: async () => {
      const res = await fetch(`${API_URL}/users/me`, {
        headers: getHeaders()
      });
      if (!res.ok) throw new Error('Not authenticated');
      return res.json();
    }
  },
  users: {
    getOnboardingStatus: async () => {
      try {
        const res = await fetch(`${API_URL}/users/onboarding/status`, {
          headers: getHeaders()
        });
        if (res.ok) return await res.json();
        if (res.status === 404) {
          const me = await api.auth.me();
          return {
            onboarding_status: me.onboarding_status || (me.profile?.title ? 'COMPLETED' : 'IN_PROGRESS'),
            onboarding_step: me.onboarding_step || 1
          };
        }
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to fetch onboarding status');
      } catch (err) {
        return { onboarding_status: 'IN_PROGRESS', onboarding_step: 1 };
      }
    },
    startOnboarding: async () => {
      try {
        const res = await fetch(`${API_URL}/users/onboarding/start`, {
          method: 'POST',
          headers: getHeaders()
        });
        if (res.ok) return await res.json();
        if (res.status === 404) return { onboarding_status: 'IN_PROGRESS' };
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to start onboarding');
      } catch (_) {
        return { onboarding_status: 'IN_PROGRESS' };
      }
    },
    saveOnboardingStep: async (stepData) => {
      try {
        const res = await fetch(`${API_URL}/users/onboarding/step`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify(stepData)
        });
        if (res.ok) return await res.json();
        if (res.status === 404) {
          return await api.users.updateProfile(stepData);
        }
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to save onboarding step');
      } catch (err) {
        return await api.users.updateProfile(stepData);
      }
    },
    completeOnboarding: async () => {
      try {
        const res = await fetch(`${API_URL}/users/onboarding/complete`, {
          method: 'POST',
          headers: getHeaders()
        });
        if (res.ok) return await res.json();
        if (res.status === 404) return { onboarding_status: 'COMPLETED' };
        const error = await res.json().catch(() => ({}));
        const msg = typeof error.detail === 'string' ? error.detail : (error.detail?.message || 'Failed to complete onboarding');
        throw new Error(msg);
      } catch (err) {
        return { onboarding_status: 'COMPLETED' };
      }
    },
    updateProfile: async (data) => {
      const formData = new FormData();
      Object.keys(data).forEach(key => {
        if (key === 'profile_picture_preview') return;
        
        if (data[key] !== null && data[key] !== undefined && data[key] !== '') {
          if (Array.isArray(data[key])) {
            data[key].forEach(item => formData.append(key, item));
          } else {
            formData.append(key, data[key]);
          }
        }
      });

      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      
      const res = await fetch(`${API_URL}/users/profile`, {
        method: 'PUT',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: formData
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to update profile');
      }
      return res.json();
    },
    updateSettings: async (userId, data) => {
      const res = await fetch(`${API_URL}/users/settings`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ user_id: userId, ...data })
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to update settings');
      }
      return res.json();
    }
  },
  projects: {
    getAll: async (params = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          qs.append(k, v);
        }
      });
      const queryStr = qs.toString() ? `?${qs.toString()}` : '';
      const res = await fetch(`${API_URL}/projects${queryStr}`, {
        headers: getHeaders()
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to fetch projects');
      }
      return res.json();
    },
    getById: async (id) => {
      const res = await fetch(`${API_URL}/projects/${id}`, {
        headers: getHeaders()
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Project not found');
      }
      return res.json();
    },
    report: async (projectId, payload) => {
      const res = await fetch(`${API_URL}/projects/${projectId}/report`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to report project');
      }
      return res.json();
    },
    create: async (data) => {
      const res = await fetch(`${API_URL}/projects`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(data)
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to create project');
      }
      return res.json();
    },
    submitProposal: async (projectId, proposalData) => {
      const res = await fetch(`${API_URL}/projects/${projectId}/proposals`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          project_id: projectId,
          ...proposalData
        })
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to submit proposal');
      }
      return res.json();
    }
  },
  freelancers: {
    getAll: async (params = {}) => {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          qs.append(k, v);
        }
      });
      const queryStr = qs.toString() ? `?${qs.toString()}` : '';
      const res = await fetch(`${API_URL}/freelancers${queryStr}`, {
        headers: getHeaders()
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to fetch freelancers');
      }
      return res.json();
    },
    getById: async (id) => {
      const freelancers = await api.freelancers.getAll();
      const match = freelancers.find(f => f.id === parseInt(id));
      if (!match) throw new Error('Freelancer not found');
      return match;
    }
  },
  notifications: {
    getAll: async (userId = null) => {
      const url = userId ? `${API_URL}/notifications?user_id=${userId}` : `${API_URL}/notifications`;
      const res = await fetch(url, { headers: getHeaders() });
      if (!res.ok) throw new Error('Failed to fetch notifications');
      return res.json();
    },
    markAsRead: async (id) => {
      const res = await fetch(`${API_URL}/notifications/${id}/read`, {
        method: 'PATCH',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error('Failed to mark notification as read');
      return res.json();
    },
    markAllAsRead: async (userId = null) => {
      const url = userId ? `${API_URL}/notifications/read-all?user_id=${userId}` : `${API_URL}/notifications/read-all`;
      const res = await fetch(url, {
        method: 'PATCH',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error('Failed to mark all notifications as read');
      return res.json();
    }
  },
  messages: {
    getConversations: async (userId) => {
      if (!userId) return [];
      const res = await fetch(`${API_URL}/messages?user_id=${userId}`, { headers: getHeaders() });
      if (!res.ok) throw new Error('Failed to fetch conversations');
      return res.json();
    },
    getThread: async (userId, partnerId) => {
      if (!userId || !partnerId) return [];
      const res = await fetch(`${API_URL}/messages/thread?user_id=${userId}&partner_id=${partnerId}`, { headers: getHeaders() });
      if (!res.ok) throw new Error('Failed to fetch message thread');
      return res.json();
    },
    send: async (senderId, receiverId, message, contractId = null) => {
      const res = await fetch(`${API_URL}/messages`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          sender_id: senderId,
          receiver_id: receiverId,
          message,
          contract_id: contractId
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to send message');
      }
      return res.json();
    },
    getContacts: async (excludeUserId = null) => {
      const url = excludeUserId ? `${API_URL}/contacts?exclude_user_id=${excludeUserId}` : `${API_URL}/contacts`;
      const res = await fetch(url, { headers: getHeaders() });
      if (!res.ok) throw new Error('Failed to fetch contacts');
      return res.json();
    }
  },
  clients: {
    getPublicProfile: async (clientId) => {
      const res = await fetch(`${API_URL}/clients/${clientId}`, { headers: getHeaders() });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Client profile not found');
      }
      return res.json();
    },
    getWorkspace: async (clientId) => {
      if (!clientId) throw new Error('clientId is required');
      const res = await fetch(`${API_URL}/client/workspace?client_id=${clientId}`, { headers: getHeaders() });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to load client workspace');
      }
      return res.json();
    },
    updateProjectStatus: async (projectId, clientId, status) => {
      const res = await fetch(`${API_URL}/projects/${projectId}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ client_id: clientId, status }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to update project status');
      }
      return res.json();
    },
    respondToProposal: async (proposalId, clientId, action) => {
      const res = await fetch(`${API_URL}/proposals/${proposalId}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ client_id: clientId, status: action }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to respond to proposal');
      }
      return res.json();
    },
    createMilestone: async (payload) => {
      const res = await fetch(`${API_URL}/milestones`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to create milestone');
      }
      return res.json();
    },
    approveMilestone: async (milestoneId, clientId) => {
      const res = await fetch(`${API_URL}/milestones/${milestoneId}/approve`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ client_id: clientId }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to approve milestone');
      }
      return res.json();
    },
    completeContract: async (contractId, clientId) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/complete`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ client_id: clientId }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to complete contract');
      }
      return res.json();
    }
  },
  ai: {
    getConversations: async (userId) => {
      if (!userId) return [];
      const res = await fetch(`${API_URL}/ai/conversations?user_id=${userId}`, { headers: getHeaders() });
      if (!res.ok) return [];
      return res.json();
    },
    deleteConversation: async (userId, conversationId) => {
      if (!userId || !conversationId) return { success: false };
      const res = await fetch(`${API_URL}/ai/conversations/${conversationId}?user_id=${userId}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      return res.json();
    },
    getHistory: async (userId, conversationId = null) => {
      if (!userId) return [];
      const qs = conversationId ? `user_id=${userId}&conversation_id=${conversationId}` : `user_id=${userId}`;
      const res = await fetch(`${API_URL}/ai/history?${qs}`, { headers: getHeaders() });
      if (!res.ok) return [];
      return res.json();
    },
    clearHistory: async (userId) => {
      if (!userId) return { success: true };
      const res = await fetch(`${API_URL}/ai/history?user_id=${userId}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      return res.json();
    },
    chat: async ({ userId, userName, userRole, message, conversationId = null }) => {
      const res = await fetch(`${API_URL}/ai/chat`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          user_id: userId || null,
          user_name: userName || null,
          user_role: userRole || 'freelancer',
          message,
          conversation_id: conversationId || null
        })
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'AI chat error');
      }
      return res.json();
    },
    recordApplied: async ({ userId, conversationId = null, submittedProjects = [] }) => {
      const res = await fetch(`${API_URL}/ai/applied`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          user_id: userId || null,
          conversation_id: conversationId || null,
          submitted_projects: submittedProjects
        })
      });
      if (!res.ok) return null;
      return res.json();
    }
  },
  proposals: {
    getAll: async (freelancerId = null) => {
      const url = freelancerId ? `${API_URL}/proposals?freelancer_id=${freelancerId}` : `${API_URL}/proposals`;
      const res = await fetch(url, { headers: getHeaders() });
      if (!res.ok) return [];
      return res.json();
    }
  }
};
