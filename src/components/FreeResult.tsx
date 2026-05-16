/**
 * 免费版结果展示组件
 * 展示四柱、日主信息、性格描述 + 付费升级入口
 */

import React from 'react';
import type { FreeResponse } from '../types/fate';
import PillarDisplay from './PillarDisplay';
import PayWall from './PayWall';

interface FreeResultProps {
  data: FreeResponse;
  isUnlocked: boolean;
  onUpgradeClick: () => void;
}

const FreeResult: React.FC<FreeResultProps> = ({ data, isUnlocked, onUpgradeClick }) => {
  const { pillars, dayMaster, personalitySummary } = data;

  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* 标题 */}
      <div className="text-center mb-2">
        <h2 className="font-serif text-xl golden-text tracking-widest">命盘解析</h2>
        <p className="text-fate-text-dim text-xs mt-1">基于生辰八字排盘</p>
      </div>

      {/* 四柱八字 */}
      <PillarDisplay
        year={pillars.year}
        month={pillars.month}
        day={pillars.day}
        hour={pillars.hour}
      />

      {/* 日主五行 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">日主分析</h3>

        <div className="flex items-center gap-4">
          {/* 日主天干大字 */}
          <div
            className="flex-shrink-0 w-16 h-16 rounded-full flex items-center justify-center font-serif text-3xl font-bold border-2"
            style={{
              borderColor: 'var(--fate-gold)',
              background: 'rgba(212, 175, 55, 0.08)',
              color: 'var(--fate-gold)',
            }}
          >
            {dayMaster.stem}
          </div>

          <div className="flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="tag tag-gold">五行：{dayMaster.element}</span>
              <span className="tag tag-blue">阴阳：{dayMaster.yinYang}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`tag ${
                ['极旺', '偏旺'].includes(dayMaster.strength) ? 'tag-red' :
                ['偏弱', '极弱'].includes(dayMaster.strength) ? 'tag-blue' :
                'tag-gold'
              }`}>
                强弱：{dayMaster.strength}
              </span>
            </div>
          </div>
        </div>

        <p className="text-sm text-fate-text-dim mt-3 leading-relaxed pl-1 border-l-2 border-fate-gold/30">
          {dayMaster.description}
        </p>
      </div>

      {/* 性格概述 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">性格概要</h3>
        <div className="space-y-2.5">
          {personalitySummary.split('\n').filter((line) => line.trim()).map((line, idx) => (
            <p key={idx} className="text-sm leading-relaxed text-fate-text/90 flex items-start gap-2">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-fate-gold mt-2 flex-shrink-0" />
              {line.trim()}
            </p>
          ))}
        </div>
      </div>

      {/* 付费墙区域 - 专业版内容（模糊锁定） */}
      {!isUnlocked && (
        <PayWall onUpgradeClick={onUpgradeClick} />
      )}
    </div>
  );
};

export default FreeResult;
