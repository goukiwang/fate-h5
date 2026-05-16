/**
 * API 调用 Hook - 用于调用后端排盘接口
 */

import { useState, useCallback } from 'react';
import type { ProResponse } from '../types/fate';

/** snake_case → camelCase: "hidden_stems" → "hiddenStems" */
function snakeToCamel(s: string): string {
  return s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

/** 递归将后端 snake_case 响应转换为前端 camelCase */
function toCamelCase<T>(obj: unknown): T {
  if (obj === null || typeof obj !== 'object') return obj as T;
  if (Array.isArray(obj)) return obj.map(toCamelCase) as unknown as T;

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    result[snakeToCamel(key)] = toCamelCase(value);
  }
  return result as T;
}

interface UseFateCalcReturn {
  loading: boolean;
  error: string | null;
  data: ProResponse | null;
  calculate: (birthDate: string, birthTime: string, gender: 'male' | 'female', birthPlace: string) => Promise<ProResponse | null>;
  clear: () => void;
}

export function useFateCalc(): UseFateCalcReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ProResponse | null>(null);

  const calculate = useCallback(async (
    birthDate: string,
    birthTime: string,
    gender: 'male' | 'female',
    birthPlace: string
  ): Promise<ProResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birth_date: birthDate,
          birth_time: birthTime,
          gender,
          birth_place: birthPlace,
        }),
      });

      if (!response.ok) {
        throw new Error(`服务器错误 (${response.status})`);
      }

      const raw = await response.json();
      const result: ProResponse = toCamelCase<ProResponse>(raw);
      setData(result);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : '网络连接失败';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { loading, error, data, calculate, clear };
}
