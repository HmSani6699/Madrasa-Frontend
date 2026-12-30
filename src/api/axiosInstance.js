import axios from 'axios';
import { resolveMediaInPayload, stripMediaInPayload } from '../utils/imageUpload';

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach JWT Token & normalize `/uploads/...` paths
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data && !(config.data instanceof FormData)) {
      config.data = stripMediaInPayload(config.data);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Helper: Check if current path is a protected route that requires redirection on auth failure
const isProtectedRoute = () => {
  if (typeof window === 'undefined') return false;
  const currentPath = window.location.pathname;
  return (
    currentPath.startsWith('/admin') ||
    currentPath.startsWith('/super-admin') ||
    currentPath.startsWith('/teacher') ||
    currentPath.startsWith('/student') ||
    currentPath.startsWith('/guardian') ||
    currentPath.startsWith('/talimat') ||
    currentPath.startsWith('/accounting') ||
    currentPath.startsWith('/staff') ||
    currentPath.startsWith('/students')
  );
};

let refreshPromise = null;

// Response Interceptor: Resolve `/uploads/...` URLs for live & handle global errors
axiosInstance.interceptors.response.use(
  (response) => {
    if (response?.data && typeof response.data === 'object') {
      response.data = resolveMediaInPayload(response.data);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Handle 401 Unauthorized errors (skip refresh endpoint itself)
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !String(originalRequest.url || '').includes('/auth/v1/refresh-token') &&
      !String(originalRequest.url || '').includes('/auth/v1/login')
    ) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${import.meta.env.VITE_API_URL}/auth/v1/refresh-token`, {
                refreshToken,
              })
              .then((res) => {
                if (res.data?.success && res.data?.accessToken) {
                  localStorage.setItem('accessToken', res.data.accessToken);
                  if (res.data.refreshToken) {
                    localStorage.setItem('refreshToken', res.data.refreshToken);
                  }
                  return res.data.accessToken;
                }
                throw new Error('Refresh response missing accessToken');
              })
              .finally(() => {
                refreshPromise = null;
              });
          }

          const newAccessToken = await refreshPromise;
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          console.error('Token refresh failed:', refreshError);
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          if (isProtectedRoute()) {
            window.location.href = '/login';
          }
        }
      } else {
        const rawBackup = localStorage.getItem('superAdminBackup');
        if (rawBackup) {
          try {
            const backup = JSON.parse(rawBackup);
            if (backup?.accessToken) {
              localStorage.setItem('accessToken', backup.accessToken);
            } else {
              localStorage.removeItem('accessToken');
            }
            if (backup?.refreshToken) {
              localStorage.setItem('refreshToken', backup.refreshToken);
            }
            if (backup?.user) {
              localStorage.setItem('user', JSON.stringify(backup.user));
            }
            localStorage.removeItem('currentMadrasa');
            localStorage.removeItem('superAdminBackup');
            window.location.href = '/super-admin/madrasas';
            return Promise.reject(error);
          } catch {
            localStorage.removeItem('superAdminBackup');
          }
        }
        localStorage.removeItem('accessToken');
        localStorage.removeItem('user');
        if (isProtectedRoute()) {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
