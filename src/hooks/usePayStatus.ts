/**
 * 付费状态管理 Hook
 * 使用 localStorage 管理专业版解锁状态
 */

import { useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'fate_h5_pro_unlocked';

interface UsePayStatusReturn {
  isUnlocked: boolean;
  unlock: () => void;
  reset: () => void;
}

export function usePayStatus(): UsePayStatusReturn {
  const [isUnlocked, setIsUnlocked] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) === 'true';
      setIsUnlocked(stored);
    } catch {
      // localStorage 不可用时忽略
    }
  }, []);

  const unlock = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      // 忽略存储失败
    }
    setIsUnlocked(true);
  }, []);

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // 忽略
    }
    setIsUnlocked(false);
  }, []);

  return { isUnlocked, unlock, reset };
}
