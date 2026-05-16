/**
 * 支付成功页 - 模拟支付确认
 * 用户点击"立即解锁"后跳转到此页，确认后标记为已解锁
 */

import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePayStatus } from '../hooks/usePayStatus';

const PaySuccessPage: React.FC = () => {
  const navigate = useNavigate();
  const { isUnlocked, unlock } = usePayStatus();

  // 如果已经解锁，直接返回结果页
  useEffect(() => {
    if (isUnlocked) {
      navigate('/result', { replace: true });
    }
  }, [isUnlocked, navigate]);

  const handleConfirm = () => {
    unlock();
    navigate('/result', { replace: true });
  };

  return (
    <div className="min-h-screen bagua-bg flex flex-col items-center justify-center px-6">
      <div className="fate-card p-8 max-w-sm w-full text-center huiborder">
        {/* 成功图标 */}
        <div className="w-20 h-20 mx-auto mb-5 rounded-full bg-green-500/10 border border-green-500/25 flex items-center justify-center animate-pulse-glow"
          style={{ boxShadow: '0 0 30px rgba(74,222,128,0.1)' }}
        >
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2">
            <polyline points="20,6 9,17 4,12" />
          </svg>
        </div>

        <h2 className="font-serif text-xl text-white mb-2 tracking-wider">支付确认</h2>
        <p className="text-sm text-fate-text-dim mb-6 leading-relaxed">
          即将解锁专业版完整解读内容
        </p>

        {/* 解锁内容清单 */}
        <div className="text-left mb-6 p-3 rounded-lg bg-fate-bg-light space-y-2">
          <span className="text-xs text-fate-gold block mb-2">解锁后将获得：</span>
          {[
            '四家命理师投票法详细解读',
            '大运十年排列与流年流月分析',
            '五行喜忌深度分析',
            '财运 / 事业 / 婚姻 / 健康四维简评',
            '紫微斗数十二宫完整排盘',
            '综合建议与人生指导',
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-fate-text-dim/80">
              <span className="text-green-400 mt-0.5">&#10003;</span>
              {item}
            </div>
          ))}
        </div>

        {/* 价格提示（模拟） */}
        <div className="mb-6 p-3 rounded-lg bg-fate-gold/8 border border-fate-gold/15">
          <span className="text-xs text-fate-text-dim block">模拟价格</span>
          <span className="font-serif text-2xl golden-text font-bold">￥9.90</span>
          <span className="text-xs text-fate-text-dim line-through ml-2">￥99.00</span>
        </div>

        {/* 操作按钮 */}
        <button
          onClick={handleConfirm}
          className="w-full btn-gold py-3.5 rounded-xl font-serif tracking-[0.25em] text-base shadow-lg hover:shadow-xl transition-all transform hover:scale-[1.02] active:scale-[0.98]"
        >
          立即解锁
        </button>

        <button
          onClick={() => navigate(-1)}
          className="mt-3 w-full py-2 text-xs text-fate-text-dim hover:text-fate-text transition-colors"
        >
          暂不需要
        </button>
      </div>

      {/* 底部安全提示 */}
      <p className="mt-6 text-[11px] text-fate-text-dim/30 text-center max-w-[280px] leading-relaxed">
        本为演示产品，模拟支付流程。实际使用时请接入真实支付渠道。
      </p>
    </div>
  );
};

export default PaySuccessPage;
