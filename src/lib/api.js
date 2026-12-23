import { clearPageCache } from './pageCache';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || '/api/proxy').trim();

const _memCache = new Map();
const _inflight = new Map();
const ME_STORAGE_KEY = 'fm_me_cache_v1';

function readCached(key) {
  const hit = _memCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.data;
  if (hit) _memCache.delete(key);
  return undefined;
}

function writeCached(key, data, ttlMs) {
  _memCache.set(key, { data, exp: Date.now() + ttlMs });
}

function invalidateCache(prefix) {
  for (const k of _memCache.keys()) {
    if (k.startsWith(prefix)) _memCache.delete(k);
  }
}

function dedupedGet(key, ttlMs, fetcher) {
  const cached = readCached(key);
  if (cached !== undefined) return Promise.resolve(cached);
  const existing = _inflight.get(key);
  if (existing) return existing;
  const p = (async () => {
    try {
      const data = await fetcher();
      writeCached(key, data, ttlMs);
      return data;
    } finally {
      _inflight.delete(key);
    }
  })();
  _inflight.set(key, p);
  return p;
}

function clearAuthCache() {
  invalidateCache('me:');
  clearPageCache();
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(ME_STORAGE_KEY);
    } catch (_) {}
  }
}

export const getHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

export const api = {
  auth: {
    clearCache: clearAuthCache,
    sendOtp: async (email) => {
      const res = await fetch(`${API_URL}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.detail || 'Could not send code');
        if (data.retryAfter) err.retryAfter = data.retryAfter;
        throw err;
      }
      return data;
    },
    forgotPassword: async (email) => {
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.detail || 'Could not send code');
        if (data.retryAfter) err.retryAfter = data.retryAfter;
        throw err;
      }
      return data;
    },
    resetPassword: async (email, code, password) => {
      const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not reset password');
      if (typeof window !== 'undefined' && data.access_token) {
        clearAuthCache();
        _memCache.clear();
        localStorage.setItem('token', data.access_token);
        if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);
      }
      return data;
    },
    verifyOtp: async (email, code) => {
      const res = await fetch(`${API_URL}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Verification failed');
      if (typeof window !== 'undefined' && data.access_token) {
        clearAuthCache();
        _memCache.clear();
        localStorage.setItem('token', data.access_token);
        if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);
      }
      return data;
    },
    login: async (email, password) => {
      clearAuthCache();
      _memCache.clear();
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
        const err = new Error(error.detail || 'Login failed');
        if (error.code) err.code = error.code;
        throw err;
      }
      const data = await res.json();
      if (typeof window !== 'undefined' && data?.refresh_token) {
        localStorage.setItem('refresh_token', data.refresh_token);
      }
      return data;
    },
    register: async (email, password, fullName, role) => {
      clearAuthCache();
      _memCache.clear();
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
      clearAuthCache();
      _memCache.clear();
      const res = await fetch(`${API_URL}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: accessToken, role })
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Google login failed');
      }
      const data = await res.json();
      if (typeof window !== 'undefined' && data?.refresh_token) {
        localStorage.setItem('refresh_token', data.refresh_token);
      }
      return data;
    },
    me: async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) throw new Error('Not authenticated');
      const tokenKey = token.slice(-24);
      const cacheKey = `me:${tokenKey}`;

      const hit = readCached(cacheKey);
      if (hit !== undefined) return hit;

      if (typeof window !== 'undefined') {
        try {
          const raw = sessionStorage.getItem(ME_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.tokenKey === tokenKey && parsed?.exp > Date.now() && parsed?.data) {
              writeCached(cacheKey, parsed.data, parsed.exp - Date.now());
              return parsed.data;
            }
          }
        } catch (_) {}
      }

      return dedupedGet(cacheKey, 60000, async () => {
        const res = await fetch(`${API_URL}/users/me`, {
          headers: getHeaders()
        });
        if (res.status === 401 && typeof window !== 'undefined') {
          const refreshTok = localStorage.getItem('refresh_token');
          if (refreshTok) {
            const rRes = await fetch(`${API_URL}/auth/refresh`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh_token: refreshTok }),
            }).catch(() => null);
            if (rRes && rRes.ok) {
              const rData = await rRes.json().catch(() => null);
              if (rData?.access_token) {
                localStorage.setItem('token', rData.access_token);
                if (rData.refresh_token) localStorage.setItem('refresh_token', rData.refresh_token);
                const retry = await fetch(`${API_URL}/users/me`, {
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${rData.access_token}` }
                });
                if (retry.ok) {
                  const freshUser = await retry.json();
                  const newKey = rData.access_token.slice(-24);
                  writeCached(`me:${newKey}`, freshUser, 60000);
                  try {
                    sessionStorage.setItem(
                      ME_STORAGE_KEY,
                      JSON.stringify({ tokenKey: newKey, exp: Date.now() + 60000, data: freshUser })
                    );
                  } catch (_) {}
                  return freshUser;
                }
              }
            }
          }
          localStorage.removeItem('token');
          localStorage.removeItem('refresh_token');
          clearAuthCache();
          window.dispatchEvent(new CustomEvent('auth-expired'));
          throw new Error('Not authenticated');
        }
        if (!res.ok) {
          clearAuthCache();
          throw new Error('Not authenticated');
        }
        const data = await res.json();
        if (typeof window !== 'undefined') {
          try {
            sessionStorage.setItem(
              ME_STORAGE_KEY,
              JSON.stringify({ tokenKey, exp: Date.now() + 60000, data })
            );
          } catch (_) {}
        }
        return data;
      });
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
        if (res.ok) {
          clearAuthCache();
          return await res.json();
        }
        if (res.status === 404) {
          clearAuthCache();
          return { onboarding_status: 'COMPLETED' };
        }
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
      clearAuthCache();
      return res.json();
    },
    // Uploads an image straight to storage; returns its public URL.
    // kind: 'avatar' | 'banner' | 'project'
    uploadProfileMedia: async (kind, file) => {
      if (!file) throw new Error('No file selected');
      if (!/^image\/(png|jpe?g|gif|webp)$/i.test(file.type)) {
        throw new Error('Please choose a PNG, JPG, GIF or WebP image');
      }
      if (file.size > 5 * 1024 * 1024) throw new Error('Images must be 5 MB or smaller');
      const res = await fetch(`${API_URL}/users/profile-media/upload`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ kind, file_name: file.name }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Could not start upload');
      }
      const { uploadUrl, fields } = await res.json();
      const form = new FormData();
      Object.entries(fields).forEach(([key, value]) => form.append(key, value));
      form.append('file', file);
      const uploaded = await fetch(uploadUrl, { method: 'POST', body: form });
      const data = await uploaded.json().catch(() => ({}));
      if (!uploaded.ok || !data.secure_url) {
        throw new Error(data.error?.message || 'Image upload failed');
      }
      return data.secure_url;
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
      clearAuthCache();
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
      return dedupedGet(`projects:${queryStr}`, 10000, async () => {
        const res = await fetch(`${API_URL}/projects${queryStr}`, {
          headers: getHeaders()
        });
        if (!res.ok) {
          const error = await res.json().catch(() => ({}));
          throw new Error(error.detail || 'Failed to fetch projects');
        }
        return res.json();
      });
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
      invalidateCache('projects:');
      invalidateCache('ws:');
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
        const err = new Error(error.detail || 'Failed to submit proposal');
        if (error.suitability) err.suitability = error.suitability;
        throw err;
      }
      invalidateCache('projects:');
      invalidateCache('proposals:');
      invalidateCache('ws:');
      return res.json();
    },
    // Rule-based suitability check: mandatory skills + experience level.
    checkEligibility: async (projectId) => {
      const res = await fetch(`${API_URL}/projects/${projectId}/eligibility`, {
        headers: getHeaders()
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Could not check eligibility');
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
      return dedupedGet(`freelancers:${queryStr}`, 20000, async () => {
        const res = await fetch(`${API_URL}/freelancers${queryStr}`, {
          headers: getHeaders()
        });
        if (!res.ok) {
          const error = await res.json().catch(() => ({}));
          throw new Error(error.detail || 'Failed to fetch freelancers');
        }
        return res.json();
      });
    },
    getById: async (id) => {
      const freelancers = await api.freelancers.getAll();
      const match = freelancers.find(f => f.id === parseInt(id));
      if (!match) throw new Error('Freelancer not found');
      return match;
    },
    getPublicProfile: async (id) => {
      const res = await fetch(`${API_URL}/users/freelancers/${id}/public`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Freelancer profile not found');
      }
      return res.json();
    }
  },
  notifications: {
    getAll: async (userId = null) => {
      const url = userId ? `${API_URL}/notifications?user_id=${userId}` : `${API_URL}/notifications`;
      return dedupedGet(`notifs:${userId || 'all'}`, 15000, async () => {
        const res = await fetch(url, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch notifications');
        return res.json();
      });
    },
    markAsRead: async (id) => {
      const res = await fetch(`${API_URL}/notifications/${id}/read`, {
        method: 'PATCH',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error('Failed to mark notification as read');
      invalidateCache('notifs:');
      return res.json();
    },
    markAllAsRead: async (userId = null) => {
      const url = userId ? `${API_URL}/notifications/read-all?user_id=${userId}` : `${API_URL}/notifications/read-all`;
      const res = await fetch(url, {
        method: 'PATCH',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error('Failed to mark all notifications as read');
      invalidateCache('notifs:');
      return res.json();
    }
  },
  messages: {
    getConversations: async (userId) => {
      if (!userId) return [];
      return dedupedGet(`convs:${userId}`, 10000, async () => {
        const res = await fetch(`${API_URL}/messages?user_id=${userId}`, { headers: getHeaders() });
        if (!res.ok) throw new Error('Failed to fetch conversations');
        return res.json();
      });
    },
    // peek: load without marking the messages as read (background pre-loading)
    getThread: async (userId, partnerId, { peek = false } = {}) => {
      if (!userId || !partnerId) return [];
      const res = await fetch(
        `${API_URL}/messages/thread?user_id=${userId}&partner_id=${partnerId}${peek ? '&mark_read=0' : ''}`,
        { headers: getHeaders() }
      );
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
      invalidateCache('convs:');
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
    getWorkspace: async (clientId, force = false) => {
      if (!clientId) throw new Error('clientId is required');
      if (force) invalidateCache(`ws:${clientId}`);
      return dedupedGet(`ws:${clientId}`, 15000, async () => {
        const res = await fetch(`${API_URL}/client/workspace?client_id=${clientId}`, { headers: getHeaders() });
        if (!res.ok) {
          const error = await res.json().catch(() => ({}));
          throw new Error(error.detail || 'Failed to load client workspace');
        }
        return res.json();
      });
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
      invalidateCache('ws:');
      invalidateCache('projects:');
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
      invalidateCache('ws:');
      invalidateCache('projects:');
      invalidateCache('proposals:');
      return res.json();
    },
    toggleProposalShortlist: async (proposalId, clientId, isShortlisted) => {
      const res = await fetch(`${API_URL}/proposals/${proposalId}/shortlist`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ client_id: clientId, is_shortlisted: isShortlisted }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to update shortlist');
      }
      invalidateCache('ws:');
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
      invalidateCache('ws:');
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
      invalidateCache('ws:');
      return res.json();
    },
    deleteMilestone: async (milestoneId, clientId) => {
      const res = await fetch(`${API_URL}/milestones/${milestoneId}?client_id=${clientId}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to delete milestone');
      }
      invalidateCache('ws:');
      return res.json();
    },
    createPaymentOrder: async (payload) => {
      const res = await fetch(`${API_URL}/payments/create-order`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to start payment');
      }
      return res.json();
    },
    verifyPayment: async (payload) => {
      const res = await fetch(`${API_URL}/payments/verify-payment`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || 'Failed to verify payment');
      }
      invalidateCache('ws:');
      invalidateCache('projects:');
      invalidateCache('proposals:');
      invalidateCache('notifs:');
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
      invalidateCache('ws:');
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
      return dedupedGet(`proposals:${freelancerId || 'all'}`, 10000, async () => {
        const res = await fetch(url, { headers: getHeaders() });
        if (!res.ok) return [];
        return res.json();
      });
    }
  },
  discussions: {
    listMine: async () => {
      const res = await fetch(`${API_URL}/discussions/my`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load discussions');
      }
      return res.json();
    },
    getProjectDiscussion: async (projectId, { proposalId = null, freelancerId = null, peek = false } = {}) => {
      const qs = new URLSearchParams();
      if (proposalId) qs.append('proposal_id', proposalId);
      if (freelancerId) qs.append('freelancer_id', freelancerId);
      if (peek) qs.append('mark_read', '0');
      const qStr = qs.toString() ? `?${qs.toString()}` : '';
      const res = await fetch(`${API_URL}/discussions/projects/${projectId}${qStr}`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load project discussion');
      }
      return res.json();
    },
    uploadFile: async (projectId, file, participant) => {
      const res = await fetch(`${API_URL}/discussions/projects/${projectId}/uploads`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ ...participant, file_name: file.name }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to start upload');
      }
      const { uploadUrl, fields } = await res.json();

      // The file goes straight to storage, which avoids the hosting limit on request size
      const form = new FormData();
      Object.entries(fields).forEach(([key, value]) => form.append(key, value));
      form.append('file', file);
      const uploaded = await fetch(uploadUrl, { method: 'POST', body: form });
      if (!uploaded.ok) {
        const err = await uploaded.json().catch(() => ({}));
        throw new Error(err.error?.message || 'Failed to upload file');
      }
      return { name: file.name, size: file.size, public_id: fields.public_id };
    },
    sendMessage: async (projectId, payload) => {
      const res = await fetch(`${API_URL}/discussions/projects/${projectId}/messages`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to send message');
      }
      invalidateCache('convs:');
      return res.json();
    },
  },
  offers: {
    listForProject: async (projectId, freelancerId = null) => {
      const qs = freelancerId ? `?freelancer_id=${freelancerId}` : '';
      const res = await fetch(`${API_URL}/offers/projects/${projectId}${qs}`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load offers');
      }
      return res.json();
    },
    getById: async (offerId) => {
      const res = await fetch(`${API_URL}/offers/${offerId}`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load offer');
      }
      return res.json();
    },
    create: async (payload) => {
      const res = await fetch(`${API_URL}/offers`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to create offer');
      }
      invalidateCache('ws:');
      invalidateCache('proposals:');
      return res.json();
    },
    updateDraft: async (offerId, payload) => {
      const res = await fetch(`${API_URL}/offers/${offerId}/draft`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to update draft');
      }
      return res.json();
    },
    sendDraft: async (offerId) => {
      const res = await fetch(`${API_URL}/offers/${offerId}/send`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to send offer');
      }
      invalidateCache('proposals:');
      return res.json();
    },
    counteroffer: async (offerId, payload) => {
      const res = await fetch(`${API_URL}/offers/${offerId}/counteroffer`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to submit counteroffer');
      }
      invalidateCache('proposals:');
      return res.json();
    },
    accept: async (offerId, note = null) => {
      const res = await fetch(`${API_URL}/offers/${offerId}/accept`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ note }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to accept offer');
      }
      invalidateCache('proposals:');
      return res.json();
    },
    decline: async (offerId, note = null) => {
      const res = await fetch(`${API_URL}/offers/${offerId}/decline`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ note }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to decline offer');
      }
      return res.json();
    },
    withdraw: async (offerId, note = null) => {
      const res = await fetch(`${API_URL}/offers/${offerId}/withdraw`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ note }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to withdraw offer');
      }
      return res.json();
    },
  },
  contracts: {
    listMine: async () => {
      const res = await fetch(`${API_URL}/contracts`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load contracts');
      }
      return res.json();
    },
    generateFromOffer: async (offerId, contractId = null) => {
      const res = await fetch(`${API_URL}/contracts/generate-from-offer`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ offer_id: offerId, contract_id: contractId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to generate contract draft');
      }
      invalidateCache('ws:');
      return res.json();
    },
    getWorkspace: async (contractId) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load contract workspace');
      }
      return res.json();
    },
    downloadPdf: async (contractId, versionId = null) => {
      const qs = versionId ? `?version_id=${versionId}` : '';
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const res = await fetch(`${API_URL}/contracts/${contractId}/pdf${qs}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to download contract PDF');
      }
      return res.blob();
    },
    requestChanges: async (contractId, reason) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/request-changes`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to request contract changes');
      }
      invalidateCache('ws:');
      return res.json();
    },
    accept: async (contractId, payload = {}) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/accept`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to accept contract');
      }
      invalidateCache('ws:');
      invalidateCache('proposals:');
      return res.json();
    },
    proposeAmendment: async (contractId, payload) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/amendments`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to propose amendment');
      }
      return res.json();
    },
    respondAmendment: async (contractId, amendmentId, payload) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/amendments/${amendmentId}/respond`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to respond to amendment');
      }
      invalidateCache('ws:');
      return res.json();
    },
    getClosureSummary: async (contractId) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/closure-summary`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load closure summary');
      }
      return res.json();
    },
    close: async (contractId, closureNotes = null) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/close`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ closure_notes: closureNotes }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to close contract');
      }
      invalidateCache('ws:');
      return res.json();
    },
    recordPayment: async (contractId, payload) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/payments`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to record payment');
      }
      invalidateCache('ws:');
      return res.json();
    },
    getReview: async (contractId) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/review`, {
        headers: getHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load contract review');
      }
      return res.json();
    },
    submitReview: async (contractId, payload) => {
      const res = await fetch(`${API_URL}/contracts/${contractId}/review`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to submit review');
      }
      invalidateCache('ws:');
      return res.json();
    },
  },
  milestones: {
    getById: async (milestoneId) => {
      const res = await fetch(`${API_URL}/milestones/${milestoneId}`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load milestone');
      }
      return res.json();
    },
    start: async (milestoneId) => {
      const res = await fetch(`${API_URL}/milestones/${milestoneId}/start`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to start milestone');
      }
      invalidateCache('ws:');
      return res.json();
    },
    // Uploads one deliverable file straight to storage; returns { name, url, size, type }.
    uploadDeliverable: async (file) => {
      if (!file) throw new Error('No file selected');
      if (file.size > 25 * 1024 * 1024) throw new Error('Files must be 25 MB or smaller');
      const res = await fetch(`${API_URL}/milestones/deliverable-upload`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ file_name: file.name }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Could not start upload');
      }
      const { uploadUrl, fields } = await res.json();
      const form = new FormData();
      Object.entries(fields).forEach(([key, value]) => form.append(key, value));
      form.append('file', file);
      const uploaded = await fetch(uploadUrl, { method: 'POST', body: form });
      const data = await uploaded.json().catch(() => ({}));
      if (!uploaded.ok || !data.secure_url) {
        throw new Error(data.error?.message || 'File upload failed');
      }
      return { name: file.name, url: data.secure_url, size: file.size, type: file.type || null };
    },
    submit: async (milestoneId, payload) => {
      const res = await fetch(`${API_URL}/milestones/${milestoneId}/submit`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to submit deliverables');
      }
      invalidateCache('ws:');
      return res.json();
    },
    review: async (milestoneId, payload) => {
      const res = await fetch(`${API_URL}/milestones/${milestoneId}/review`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to review submission');
      }
      invalidateCache('ws:');
      return res.json();
    },
    complete: async (milestoneId) => {
      const res = await fetch(`${API_URL}/milestones/${milestoneId}/complete`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to complete milestone');
      }
      invalidateCache('ws:');
      return res.json();
    },
  },
  payouts: {
    getAccount: async () => {
      const res = await fetch(`${API_URL}/payouts/account`, { headers: getHeaders() });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to load payout account');
      }
      return res.json();
    },
    saveAccount: async (payload) => {
      const res = await fetch(`${API_URL}/payouts/account`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to save payout account');
      }
      return res.json();
    },
  },
  payments: {
    confirm: async (paymentId, payload) => {
      const res = await fetch(`${API_URL}/payments/${paymentId}/confirm`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to confirm payment');
      }
      invalidateCache('ws:');
      return res.json();
    },
  },
};
