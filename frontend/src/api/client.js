import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

export function setApiKey(key) {
  apiClient.defaults.headers.common['X-API-Key'] = key;
}

export function clearApiKey() {
  delete apiClient.defaults.headers.common['X-API-Key'];
}

export default apiClient;
