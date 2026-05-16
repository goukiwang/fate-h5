/**
 * 生辰输入表单组件
 * 收集用户出生信息：日期（年/月/日下拉）、时间、性别
 */

import React, { useState, useMemo } from 'react';
import type { FormData } from '../types/fate';

interface InputFormProps {
  onSubmit: (data: FormData) => void;
  loading: boolean;
}

const FULL_TIME_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: '请选择出生时辰' },
  { value: '00:30', label: '子时 (23:00-01:00)' },
  { value: '02:00', label: '丑时 (01:00-03:00)' },
  { value: '04:00', label: '寅时 (03:00-05:00)' },
  { value: '06:00', label: '卯时 (05:00-07:00)' },
  { value: '08:00', label: '辰时 (07:00-09:00)' },
  { value: '10:00', label: '巳时 (09:00-11:00)' },
  { value: '12:00', label: '午时 (11:00-13:00)' },
  { value: '14:00', label: '未时 (13:00-15:00)' },
  { value: '16:00', label: '申时 (15:00-17:00)' },
  { value: '18:00', label: '酉时 (17:00-19:00)' },
  { value: '20:00', label: '戌时 (19:00-21:00)' },
  { value: '22:00', label: '亥时 (21:00-23:00)' },
];

/** 生成年份列表：1940 ~ 今年 */
const YEAR_OPTIONS = (() => {
  const now = new Date().getFullYear();
  const years: { value: string; label: string }[] = [{ value: '', label: '年' }];
  for (let y = now; y >= 1940; y--) {
    years.push({ value: String(y), label: `${y}年` });
  }
  return years;
})();

const MONTH_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: '月' },
  ...Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1).padStart(2, '0'),
    label: `${i + 1}月`,
  })),
];

function getDaysInMonth(year: string, month: string): number {
  if (!year || !month) return 31;
  return new Date(Number(year), Number(month), 0).getDate();
}

const InputForm: React.FC<InputFormProps> = ({ onSubmit, loading }) => {
  /** 分离存储年月日，方便联动 */
  const [birthYear, setBirthYear] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthDay, setBirthDay] = useState('');

  const [birthTime, setBirthTime] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | ''>('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  /** 根据年/月动态生成日期选项 */
  const dayOptions = useMemo(() => {
    const maxDay = getDaysInMonth(birthYear, birthMonth);
    const days: { value: string; label: string }[] = [{ value: '', label: '日' }];
    for (let d = 1; d <= maxDay; d++) {
      days.push({ value: String(d).padStart(2, '0'), label: `${d}日` });
    }
    return days;
  }, [birthYear, birthMonth]);

  /** 年或月变更时，如果当前日超出范围则清空 */
  const handleYearChange = (y: string) => {
    setBirthYear(y);
    if (getDaysInMonth(y, birthMonth) < Number(birthDay || 0)) {
      setBirthDay('');
    }
  };

  const handleMonthChange = (m: string) => {
    setBirthMonth(m);
    if (getDaysInMonth(birthYear, m) < Number(birthDay || 0)) {
      setBirthDay('');
    }
  };

  /** 拼接 YYYY-MM-DD */
  const birthDate = useMemo(() => {
    if (birthYear && birthMonth && birthDay) {
      return `${birthYear}-${birthMonth}-${birthDay}`;
    }
    return '';
  }, [birthYear, birthMonth, birthDay]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!birthDate) newErrors.birthDate = '请选择完整的出生日期';
    if (!birthTime) newErrors.birthTime = '请选择出生时辰';
    if (!gender) newErrors.gender = '请选择性别';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      onSubmit({
        birthDate,
        birthTime,
        gender,
        birthPlace: '',
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* ========== 出生日期：年 / 月 / 日 三列下拉 ========== */}
      <div>
        <label className="block text-sm text-fate-text-dim mb-1.5 tracking-wide">
          出生日期（阳历）
        </label>
        <div className="grid grid-cols-3 gap-2">
          {/* 年 */}
          <select
            className="fate-select text-center"
            value={birthYear}
            onChange={(e) => handleYearChange(e.target.value)}
          >
            {YEAR_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* 月 */}
          <select
            className="fate-select text-center"
            value={birthMonth}
            onChange={(e) => handleMonthChange(e.target.value)}
          >
            {MONTH_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* 日 */}
          <select
            className="fate-select text-center"
            value={birthDay}
            onChange={(e) => setBirthDay(e.target.value)}
          >
            {dayOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {errors.birthDate && (
          <p className="text-fate-red text-xs mt-1">{errors.birthDate}</p>
        )}
      </div>

      {/* 出生时辰 */}
      <div>
        <label className="block text-sm text-fate-text-dim mb-1.5 tracking-wide">
          出生时辰
        </label>
        <select
          className="fate-select"
          value={birthTime}
          onChange={(e) => setBirthTime(e.target.value)}
        >
          {FULL_TIME_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {errors.birthTime && (
          <p className="text-fate-red text-xs mt-1">{errors.birthTime}</p>
        )}
      </div>

      {/* 性别 */}
      <div>
        <label className="block text-sm text-fate-text-dim mb-1.5 tracking-wide">
          性别
        </label>
        <div className="grid grid-cols-2 gap-3">
          {['male', 'female'].map((g) => (
            <button
              key={g}
              type="button"
              className={`py-3 px-4 rounded-lg border text-center transition-all ${
                gender === g
                  ? 'border-fate-gold bg-fate-gold/10 text-fate-gold'
                  : 'border-fate-border bg-fate-bg-light text-fate-text-dim hover:border-fate-gold/40'
              }`}
              onClick={() => setGender(g as 'male' | 'female')}
            >
              {g === 'male' ? '男' : '女'}
            </button>
          ))}
        </div>
        {errors.gender && (
          <p className="text-fate-red text-xs mt-1">{errors.gender}</p>
        )}
      </div>

      {/* 提交按钮 */}
      <button
        type="submit"
        disabled={loading}
        className={`w-full btn-primary py-3.5 rounded-xl text-base font-serif tracking-[0.3em] mt-6 ${
          loading ? 'opacity-60 cursor-not-allowed' : ''
        }`}
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            排盘演算中...
          </span>
        ) : (
          '排 命 盘'
        )}
      </button>
    </form>
  );
};

export default InputForm;
