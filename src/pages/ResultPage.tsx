/**
 * 结果页 - 展示免费/专业版命理解读
 */

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FreeResult from '../components/FreeResult';
import ProResult from '../components/ProResult';
import { usePayStatus } from '../hooks/usePayStatus';
import type { ProResponse } from '../types/fate';

const ResultPage: React.FC = () => {
  const navigate = useNavigate();
  const { isUnlocked, unlock } = usePayStatus();
  const [result, setResult] = useState<ProResponse | null>(null);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('fate_result');
      if (stored) {
        setResult(JSON.parse(stored));
      } else {
        navigate('/');
      }
    } catch {
      navigate('/');
    }
  }, [navigate]);

  // 处理升级按钮点击
  const handleUpgradeClick = () => {
    navigate('/pay-success');
  };

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-fate-text-dim">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bagua-bg">
      {/* 头部导航 */}
      <header className="sticky top-0 z-20 bg-fate-bg/90 backdrop-blur-md border-b border-fate-border/30 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button
            onClick={() => navigate('/')}
            className="text-fate-text-dim hover:text-fate-gold transition-colors text-sm flex items-center gap-1"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            返回
          </button>

          <span className="font-serif text-sm golden-text tracking-widest">命盘详解</span>

          {/* 解锁状态指示 */}
          {isUnlocked ? (
            <span className="text-xs text-green-400 flex items-center gap-1">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20,6 9,17 4,12" />
              </svg>
              专业版已解锁
            </span>
          ) : (
            <button
              onClick={handleUpgradeClick}
              className="text-xs text-fate-gold border border-fate-gold/30 rounded-full px-3 py-1 hover:bg-fate-gold/10 transition-all"
            >
              升级专业版
            </button>
          )}
        </div>
      </header>

      {/* 内容区 */}
      <main className="px-4 pb-10 pt-4 max-w-md mx-auto relative z-10">
        {isUnlocked ? (
          <ProResult data={result} />
        ) : (
          <FreeResult data={result} isUnlocked={false} onUpgradeClick={handleUpgradeClick} />
        )}

        {/* 底部免责声明 */}
        <div className="mt-8 text-center space-y-2">
          <p className="text-[11px] text-fate-text-dim/40 leading-relaxed">
            以上解读基于传统命理学框架生成，仅供参考与娱乐。
          </p>
          {!isUnlocked && (
            <button
              onClick={() => navigate('/')}
              className="text-xs text-fate-text-dim/50 hover:text-fate-gold transition-colors underline"
              >
              重新排盘
            </button>
          )}
        </div>
      </main>
    </div>
  );
};

export default ResultPage;
