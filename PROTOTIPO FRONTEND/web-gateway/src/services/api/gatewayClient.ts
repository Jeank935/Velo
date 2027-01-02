import axios from 'axios';

let bearer = '';
export function setBearer(value: string) {
  bearer = value;
}

export const gatewayClient = axios.create({
  baseURL: import.meta.env.VITE_API_GATEWAY_URL || '/api/v1',
  timeout: 15000,
});

gatewayClient.interceptors.request.use((config) => {
  if (bearer && !config.headers.Authorization) config.headers.Authorization = 'Bearer ' + bearer;
  return config;
});

gatewayClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      bearer &&
      error.response?.status === 401 &&
      error.config?.headers.Authorization === 'Bearer ' + bearer
    ) {
      window.dispatchEvent(new Event('session-expired'));
    }
    return Promise.reject(error);
  },
);

export async function get<T>(path: string, signal: AbortSignal, params?: object): Promise<T> {
  return (await gatewayClient.get<T>(path, { signal, params })).data;
}
