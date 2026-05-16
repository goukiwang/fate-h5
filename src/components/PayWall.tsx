/**
 * 付费墙遮罩组件
 * 在免费结果页中展示专业版内容的锁定状态
 */

import React from 'react';

interface PayWallProps {
  onUpgradeClick: () => void;
}

const PayWall: React.FC<PayWallProps> = ({ onUpgradeClick }) => {
  return (
    <div className="relative animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
      {/* 模糊内容预览 */}
      <div className="blur-mask">
        <div className="fate-card p-4 huiborder space-y-4">
          {/* 四家投票 */}
          <div>
            <h3 className="golden-text font-serif text-base mb-2">四家命理师解读</h3>
            <div className="space-y-2 text-sm text-fate-text/60">
              <div className="p-2 rounded bg-fate-bg-light">徐乐吾 · 格局调候分析...</div>
              <div className="p-2 rounded bg-fate-bg-light">梁湘润 · 三轨金不换法...</div>
              <div className="p-2 rounded bg-fate-bg-light">袁树珊 · 十六字法论断...</div>
              <div className="p-2 rounded bg-fate-bg-light">韦千里 · 八步法推演...</div>
            </div>
          </div>

          {/* 大运流年 */}
          <div>
            <h3 className="golden-text font-serif text-base mb-2">大运十年排列</h3>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="p-2 rounded bg-fate-bg-light text-xs text-center h-12" />
              ))}
            </div>
          </div>

          {/* 四维简评 */}
          <div>
            <h3 className="golden-text font-serif text-base mb-2">四维人生简评</h3>
            <div className="grid grid-cols-2 gap-2">
              {['财运', '事业', '婚姻', '健康'].map((item) => (
                <div key={item} className="p-3 rounded bg-fate-bg-light text-sm h-16" />
              ))}
            </div>
          </div>

          {/* 紫微斗数 */}
          <div>
            <h3 className="golden-text font-serif text-base mb-2">紫微斗数十二宫</h3>
            <div className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="p-2 rounded bg-fate-bg-light text-xs h-14 text-center" />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 遮罩层 + 按钮 */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          background: 'linear-gradient(180deg, rgba(10,10,26,0.6) 0%, rgba(10,10,26,0.85) 60%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center px-6 space-y-4">
          {/* 锁图标 */}
          <div className="w-14 h-14 mx-auto rounded-full bg-fate-gold/15 border border-fate-gold/30 flex items-center justify-center animate-pulse-glow">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d4af37" strokeWidth="1.8">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
              <circle cx="12" cy="16" r="1.5" fill="#d4af37" />
            </svg>
          </div>

          <div>
            <h4 className="font-serif text-lg golden-text tracking-wider mb-1">
              专业版完整解读
            </h4>
            <p className="text-xs text-fate-text-dim leading-relaxed max-w-[240px] mx-auto">
              四家命理师投票法 · 大运流年详解<br />
              紫微十二宫排盘 · 五行喜忌分析
            </p>
          </div>

          <button
            onClick={onUpgradeClick}
            className="btn-gold py-3 px-8 rounded-xl text-sm tracking-[0.25em] font-serif shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
          >
            解锁完整解读
          </button>

          <p className="text-[11px] text-fate-text-dim/50">一次解锁，永久有效</p>
        </div>
      </div>
    </div>
  );
};

export default PayWall;
