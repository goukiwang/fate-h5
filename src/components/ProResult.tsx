/**
 * 专业版结果展示组件
 * 展示完整的专业命理解读内容
 */

import React from 'react';
import type { ProResponse } from '../types/fate';
import PillarDisplay from './PillarDisplay';
import { getElementColor } from '../utils/ganzhi';

interface ProResultProps {
  data: ProResponse;
}

/** 星级渲染 */
const StarRating: React.FC<{ count: number }> = ({ count }) => (
  <span className="inline-flex gap-0.5">
    {Array.from({ length: 5 }).map((_, i) => (
      <svg
        key={i}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill={i < count ? '#d4af37' : 'rgba(212,175,55,0.15)'}
        stroke="none"
      >
        <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
      </svg>
    ))}
  </span>
);

const ProResult: React.FC<ProResultProps> = ({ data }) => {
  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* 标题区 */}
      <div className="text-center mb-2">
        <h2 className="font-serif text-xl golden-text tracking-widest">专业版 · 完整命盘</h2>
        <p className="text-fate-text-dim text-xs mt-1">四家投票法 + 紫微斗数双系统解析</p>
      </div>

      {/* ====== 免费版内容（完整展示） ====== */}
      {/* 四柱八字 */}
      <PillarDisplay
        year={data.pillars.year}
        month={data.pillars.month}
        day={data.pillars.day}
        hour={data.pillars.hour}
      />

      {/* 日主分析 */}
      <div className="fate-card p-4 huiborder">
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">日主分析</h3>
        <div className="flex items-center gap-4 mb-3">
          <div
            className="flex-shrink-0 w-16 h-16 rounded-full flex items-center justify-center font-serif text-3xl font-bold border-2"
            style={{
              borderColor: 'var(--fate-gold)',
              background: 'rgba(212, 175, 55, 0.08)',
              color: 'var(--fate-gold)',
            }}
          >
            {data.dayMaster.stem}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="tag tag-gold">五行：{data.dayMaster.element}</span>
              <span className="tag tag-blue">阴阳：{data.dayMaster.yinYang}</span>
            </div>
            <span className={`tag ${
              ['极旺', '偏旺'].includes(data.dayMaster.strength) ? 'tag-red' :
              ['偏弱', '极弱'].includes(data.dayMaster.strength) ? 'tag-blue' : 'tag-gold'
            }`}>
              强弱：{data.dayMaster.strength}
            </span>
          </div>
        </div>
        <p className="text-sm text-fate-text-dim leading-relaxed pl-1 border-l-2 border-fate-gold/30">
          {data.dayMaster.description}
        </p>
      </div>

      {/* 性格概要 */}
      <div className="fate-card p-4 huiborder">
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">性格概要</h3>
        <div className="space-y-2.5">
          {data.personalitySummary.split('\n').filter((l) => l.trim()).map((line, idx) => (
            <p key={idx} className="text-sm leading-relaxed text-fate-text/90 flex items-start gap-2">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-fate-gold mt-2 flex-shrink-0" />
              {line.trim()}
            </p>
          ))}
        </div>
      </div>

      {/* ====== 专业版专属内容 ====== */}

      {/* 四家投票法 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.05s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">四家命理师解读</h3>
        <p className="text-xs text-fate-text-dim mb-3">徐乐吾、梁湘润、袁树珊、韦千里四家并行，投票定共识</p>
        <div className="space-y-3">
          {data.fourSchools.map((school, idx) => {
            const confidenceColor =
              school.confidence === '高' ? 'text-green-400' :
              school.confidence === '中' ? 'text-yellow-400' : 'text-red-400';

            const borderColor =
              school.confidence === '高' ? 'rgba(74,156,90,0.3)' :
              school.confidence === '中' ? 'rgba(184,134,11,0.3)' : 'rgba(196,30,58,0.3)';

            return (
              <div
                key={idx}
                className="p-3 rounded-lg border"
                style={{ background: 'rgba(10,10,26,0.6)', borderColor }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-serif text-sm font-semibold text-fate-gold-light">
                    {school.schoolName}
                  </span>
                  <span className={`text-xs ${confidenceColor}`}>
                    置信度：{school.confidence}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-fate-text/85">{school.analysis}</p>
                {school.keyPoint && (
                  <p className="text-xs text-fate-gold mt-2 pt-2 border-t border-white/5 italic">
                    「{school.keyPoint}」
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 大运十年排列 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">大运排列</h3>
        <div className="space-y-3">
          {data.majorPeriods.map((period, idx) => (
            <div
              key={idx}
              className={`flex items-center gap-3 p-2.5 rounded-lg transition-all ${
                period.isCurrent
                  ? 'bg-fate-gold/10 border border-fate-gold/25'
                  : 'hover:bg-fate-bg-light'
              }`}
            >
              {/* 运柱 */}
              <div className="flex-shrink-0 text-center min-w-[52px]">
                <span className="font-serif text-xl block" style={{ color: getElementColor(period.element) }}>
                  {period.stem}{period.branch}
                </span>
                <span className="text-[10px] text-fate-text-dim">{period.element}</span>
              </div>

              {/* 信息 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-sm font-medium truncate">
                    {period.label}（{period.startAge}-{period.endAge}岁）
                  </span>
                  {period.isCurrent && <span className="tag tag-red text-[10px]">当前</span>}
                </div>
                <p className="text-xs text-fate-text-dim truncate">{period.briefAnalysis}</p>
              </div>

              {/* 吉凶标签 */}
              <span className={`tag text-[10px] flex-shrink-0 ${
                period.favorability === '大吉' ? 'tag-gold' :
                period.favorability === '吉' ? 'tag-gold' :
                period.favorability === '平' ? 'tag-blue' :
                period.favorability === '凶' || period.favorability === '大凶' ? 'tag-red' :
                'tag-blue'
              }`}>
                {period.favorability}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 流年流月关键提示 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.15s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">
          {data.annualAnalysis.year}年 流年概览
        </h3>

        <div className="mb-3 p-2.5 rounded-lg bg-fate-bg-light text-center">
          <span className="text-xs text-fate-text-dim">年柱：</span>
          <span className="font-serif text-base ml-1 golden-text">{data.annualAnalysis.ganzhi}</span>
          <span className={`ml-3 tag text-[10px] ${
            ['大吉', '吉'].includes(data.annualAnalysis.overallRating) ? 'tag-gold' :
            data.annualAnalysis.overallRating === '平' ? 'tag-blue' : 'tag-red'
          }`}>
            {data.annualAnalysis.overallRating}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { label: '事业', text: data.annualAnalysis.careerTrend },
            { label: '财运', text: data.annualAnalysis.wealthTrend },
            { label: '感情', text: data.annualAnalysis.relationshipTrend },
            { label: '健康', text: data.annualAnalysis.healthNote },
          ].map((item) => (
            <div key={item.label} className="p-2.5 rounded-lg bg-fate-bg-light">
              <span className="text-xs text-fate-text-dim block mb-1">{item.label}</span>
              <p className="text-xs leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>

        {data.annualAnalysis.keyFocus.length > 0 && (
          <div className="mt-3 pt-3 border-t border-fate-border">
            <span className="text-xs text-fate-gold block mb-2">本年重点</span>
            <ul className="space-y-1">
              {data.annualAnalysis.keyFocus.map((focus, i) => (
                <li key={i} className="text-xs text-fate-text-dim flex items-start gap-1.5">
                  <span className="text-fate-red mt-0.5">&#9679;</span>
                  {focus}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 五行喜忌分析 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">五行喜忌</h3>

        <div className="mb-3">
          <div className="flex items-baseline gap-2 mb-1.5">
            <span className="text-xs text-fate-text-dim">用神（最关键）:</span>
            <span
              className="font-serif text-lg font-bold"
              style={{ color: getElementColor(data.fiveElements.usefulGod) }}
            >
              {data.fiveElements.usefulGod}
            </span>
          </div>
          <p className="text-xs text-fate-text-dim pl-0.5 leading-relaxed">
            {data.fiveElements.description}
          </p>
        </div>

        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[120px] p-2.5 rounded-lg bg-green-500/5 border border-green-500/15">
            <span className="text-xs text-green-400 block mb-1.5">喜用神</span>
            <div className="flex gap-1.5 flex-wrap">
              {data.fiveElements.favorable.map((el) => (
                <span
                  key={el}
                  className="px-2 py-0.5 rounded text-xs font-semibold"
                  style={{ color: getElementColor(el), background: `${getElementColor(el)}18` }}
                >
                  {el}
                </span>
              ))}
            </div>
          </div>
          <div className="flex-1 min-w-[120px] p-2.5 rounded-lg bg-red-500/5 border border-red-500/15">
            <span className="text-xs text-red-400 block mb-1.5">忌神</span>
            <div className="flex gap-1.5 flex-wrap">
              {data.fiveElements.unfavorable.map((el) => (
                <span
                  key={el}
                  className="px-2 py-0.5 rounded text-xs font-semibold"
                  style={{ color: getElementColor(el), background: `${getElementColor(el)}18` }}
                >
                  {el}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 四维简评 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.25s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">四维人生简评</h3>

        {(['career', 'wealth', 'marriage', 'health'] as const).map((key) => {
          const dim = data.dimensions[key];
          return (
            <div key={key} className="mb-3 last:mb-0 pb-3 last:pb-0 border-b last:border-b-0 border-fate-border">
              <div className="flex items-center justify-between mb-2">
                <span className="font-serif text-sm text-fate-gold-light">
                  {{ career: '事业运', wealth: '财运', marriage: '婚姻', health: '健康' }[key]}
                </span>
                <StarRating count={dim.rating} />
              </div>
              <p className="text-sm text-fate-text/90 leading-relaxed mb-1">{dim.summary}</p>
              <p className="text-xs text-fate-text-dim leading-relaxed">{dim.detail}</p>
              <p className="text-xs text-fate-gold mt-1.5 pt-1.5 border-t border-white/5">
                建议：{dim.advice}
              </p>
            </div>
          );
        })}
      </div>

      {/* 紫微斗数十二宫 */}
      <div className="fate-card p-4 huiborder animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider">紫微斗数十二宫</h3>

        {/* 命宫与身宫 */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="p-3 rounded-lg bg-fate-bg-light border border-fate-gold/20">
            <span className="text-xs text-fate-gold block mb-1">命宫</span>
            <span className="font-serif text-base block">{data.ziwei.mingGong.mainStar}</span>
            <span className="text-[11px] text-fate-text-dim block mt-1">{data.ziwei.mingGong.reading}</span>
          </div>
          <div className="p-3 rounded-lg bg-fate-bg-light border border-fate-gold/20">
            <span className="text-xs text-fate-gold block mb-1">身宫</span>
            <span className="font-serif text-base block">{data.ziwei.shenGong.palaceName}</span>
            <span className="text-[11px] text-fate-text-dim block mt-1">{data.ziwei.shenGong.reading}</span>
          </div>
        </div>

        {/* 十二宫网格 */}
        <div className="grid grid-cols-3 gap-1.5">
          {data.ziwei.twelvePalaces.map((palace, idx) => (
            <div
              key={idx}
              className="p-2 rounded-md bg-fate-bg-light text-center hover:bg-fate-gold/5 transition-colors"
            >
              <span className="text-[10px] text-fate-text-dim block mb-0.5">{palace.name}</span>
              <span className="text-xs font-semibold block truncate" title={palace.mainStars.join(' ')}>
                {palace.mainStars[0] || '-'}
              </span>
              {palace.minorStars && palace.minorStars.length > 0 && (
                <span className="text-[9px] text-fate-text-dim/50 block truncate">
                  +{palace.minorStars.length}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="mt-3 pt-3 border-t border-fate-border max-h-32 overflow-y-auto">
          <span className="text-xs text-fate-gold block mb-2">各宫详批</span>
          <div className="space-y-2">
            {data.ziwei.twelvePalaces.slice(0, 6).map((palace, idx) => (
              <div key={idx} className="text-xs space-y-0.5">
                <span className="text-fate-gold-light font-medium">{palace.name}</span>
                {' '}
                <span className="text-fate-text/70">
                  [{palace.mainStars.join('、')}]{' '}
                  {palace.briefReading}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 综合建议 */}
      <div className="fate-card p-4 huiborder border-fate-gold/40 animate-pulse-glow animate-fade-in-up" style={{ animationDelay: '0.35s' }}>
        <h3 className="golden-text font-serif text-base mb-3 tracking-wider text-center">综合建议与注意事项</h3>
        <div className="text-sm leading-loose text-fate-text/90 whitespace-pre-line">
          {data.comprehensiveAdvice}
        </div>
        <div className="divider-gold mt-3" />
        <p className="text-[11px] text-fate-text-dim/60 text-center italic">
          "知命非为认命，知命是为正命。"
        </p>
      </div>
    </div>
  );
};

export default ProResult;
