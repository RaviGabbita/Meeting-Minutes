import { useState, useEffect } from 'react';
import { setApiKey, clearApiKey } from '../api/client';

const STORAGE_KEY = 'mm_api_key';

export function useApiKey() {
  const [apiKey, setApiKeyState] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [maskedKey, setMaskedKey] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Restore from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setApiKeyState(stored);
    }
  }, []);

  const connect = async (key) => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/validate-key', {
        method: 'POST',
        headers: { 'X-API-Key': key },
      });
      if (res.ok) {
        const data = await res.json();
        setApiKeyState(key);
        setIsConnected(true);
        setMaskedKey(data.masked);
        // WARNING: storing in localStorage is convenient but the key is readable
        // by any JS on this origin. Use only on trusted devices / in secure contexts.
        localStorage.setItem(STORAGE_KEY, key);
        setApiKey(key);
      } else {
        clearApiKey();
        setIsConnected(false);
        setError('Invalid API key — please check and try again.');
      }
    } catch {
      clearApiKey();
      setIsConnected(false);
      setError('Cannot reach the backend. Make sure it is running on port 8000.');
    } finally {
      setIsLoading(false);
    }
  };

  const disconnect = () => {
    clearApiKey();
    setApiKeyState('');
    setIsConnected(false);
    setMaskedKey('');
    setError('');
    localStorage.removeItem(STORAGE_KEY);
  };

  return { apiKey, isConnected, maskedKey, error, isLoading, connect, disconnect };
}
