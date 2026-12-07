import { useContext } from 'react';
import { MatchQueueContext } from './matchQueueContext';

export default function useMatchQueue() {
  const ctx = useContext(MatchQueueContext);
  if (!ctx) {
    throw new Error('useMatchQueue must be used within MatchQueueProvider');
  }
  return ctx;
}
