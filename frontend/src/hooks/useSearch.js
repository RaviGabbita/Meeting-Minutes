import { useState, useCallback } from 'react';
import apiClient from '../api/client';

export function useSearch() {
  const [results, setResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const search = useCallback(async (q, filters = {}) => {
    if (!q.trim()) {
      setResults(null);
      return;
    }
    setIsSearching(true);
    setError('');
    setQuery(q);
    try {
      const { data } = await apiClient.post('/search', { query: q, filters });
      setResults(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Search failed.');
      setResults(null);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const clear = useCallback(() => {
    setResults(null);
    setQuery('');
    setError('');
  }, []);

  return { results, isSearching, error, query, search, clear };
}
