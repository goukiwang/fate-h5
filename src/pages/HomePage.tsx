/**
 * 首页 - 生辰输入页
 * 展示表单收集用户出生信息
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import InputForm from '../components/InputForm';
import CalculatingOverlay from '../components/CalculatingOverlay';
import { useFateCalc } from '../hooks/useFateCalc';

import type { FormData } from '../types/fate';

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { loading, error, calculate, data, clear } = useFateCalc();

  const handleSubmit = async (formData: FormData) => {
    const result = await calculate(
      formData.birthDate,
      formData.birthTime,
      formData.gender as 'male' | 'female',
      formData.birthPlace
    );

    if (result) {
      // 存储结果到 sessionStorage（跨页面共享）
      try {
        sessionStorage.setItem('fate_result', JSON.stringify(result));
        sessionStorage.setItem('fate_birth_info', JSON.stringify(formData));
      } catch {
        // 忽略存储失败
      }
      navigate('/result');
    }
  };

  return (
    <div className="min-h-screen bagua-bg">
      {/* 命盘演算全屏遮罩 */}
      <CalculatingOverlay visible={loading} />

      {/* 头部 */}
      <header className="pt-8 pb-4 text-center relative z-10">
        <div className="mb-4">
          {/* 八卦图标装饰 */}
          <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-fate-gold/8 border border-fate-gold/20 flex items-center justify-center">
            <svg width="36" height="36" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="32" cy="32" r="30" stroke="#d4af37" strokeWidth="1.2" opacity="0.4"/>
              <circle cx="32" cy="32" r="22" stroke="#d4af37" strokeWidth="0.8" opacity="0.25"/>
              {/* 简化太极图案 */}
              <path d="M32 10 A12 12 0 0 1 32 44 A6 6 0 0 0 32 20 A12 12 0 0 1 32 54" 
                    fill="#d4af37" fillOpacity="0.15" stroke="#d4af37" strokeWidth="0.8"/>
              <circle cx="32" cy="17" r="3" fill="#d4af37" opacity="0.5"/>
              <circle cx="32" cy="47" r="3" fill="#0a0a1a" stroke="#d4af37" strokeWidth="0.8"/>
            </svg>
          </div>

          <h1 className="font-serif text-2xl golden-text tracking-[0.35em] font-bold mb-1">
            八字命理
          </h1>
          <p className="text-xs text-fate-text-dim tracking-widest mt-1">
            四柱排盘 · 四家解读 · 紫微斗数
          </p>
        </div>
      </header>

      {/* 表单区域 */}
      <main className="px-5 pb-10 max-w-md mx-auto relative z-10">
        <div className="fate-card p-5 huiborder">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-center">
              <span className="text-sm text-red-400">{error}</span>
            </div>
          )}

          <InputForm onSubmit={handleSubmit} loading={loading} />
        </div>

        {/* 底部说明 */}
        <div className="mt-6 text-center space-y-2">
          <p className="text-[11px] text-fate-text-dim/50 leading-relaxed px-4">
            本系统基于传统命理学方法论框架，仅供研究与自我认知参考。
            命理描述的是概率性倾向，非宿命决定论。
          </p>
          <p className="text-[10px] text-fate-text-dim/30">
            方法论来源：徐乐吾、梁湘润、袁树珊、韦千里
          </p>
        </div>
      </main>
    </div>
  );
};

export default HomePage;
