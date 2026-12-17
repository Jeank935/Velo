import axios from 'axios';
import { mockGatewayAdapter } from '@/services/api/mockGatewayAdapter';
import { logger } from '@/shared/utils/logger';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_GATEWAY !== 'false';

export const gatewayClient = axios.create({
  baseURL: import.meta.env.VITE_API_GATEWAY_URL || '/api/v1',
  timeout: 12000,
  adapter: USE_MOCK ? mockGatewayAdapter : undefined,
});

gatewayClient.interceptors.request.use((config) => {
  try {
    const raw = sessionStorage.getItem('lojagas_session_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { token?: string; role?: string };
      if (parsed.token) {
        config.headers.Authorization = `Bearer ${parsed.token}`;
      }
      if (parsed.role) {
        config.headers['X-User-Role'] = parsed.role;
      }
    }
  } catch {
    // ignore sessionStorage access issues
  }
  config.headers['X-Client-App'] = 'web-gateway';
  return config;
});

gatewayClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.name !== 'CanceledError' && error?.name !== 'AbortError') {
      logger.warn('gatewayClient', 'Error en petición al API Gateway', {
        url: error?.config?.url,
        status: error?.response?.status,
      });
    }
    return Promise.reject(error);
  }
);
