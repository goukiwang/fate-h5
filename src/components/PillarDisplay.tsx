/**
 * 四柱八字展示组件
 * 展示年、月、日、时四柱，含藏干信息
 */

import React from 'react';
import type { Pillar } from '../types/fate';
import { STEM_ELEMENTS, BRANCH_ELEMENTS, getElementColor } from '../utils/ganzhi';

interface PillarDisplayProps {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
}

const PillarItem: React.FC<{ label: string; pillar: Pillar }> = ({ label, pillar }) => {
  const stemColor = getElementColor(pillar.stemElement);
  const branchColor = getElementColor(pillar.branchElement);

  return (
    <div className="pillar-item">
      <div className="pillar-label">{label}</div>
      <span className="pillar-stem" style={{ color: stemColor }}>{pillar.stem}</span>
      <span className="pillar-branch" style={{ color: branchColor }}>{pillar.branch}</span>
      <div className="pillar-hidden">
        藏干: {pillar.hiddenStems.join(' ')}
      </div>
    </div>
  );
};

const PillarDisplay: React.FC<PillarDisplayProps> = ({ year, month, day, hour }) => {
  return (
    <div className="fate-card p-4 huiborder animate-fade-in-up">
      <h3 className="text-center golden-text font-serif text-lg mb-4 tracking-widest">
        四柱八字
      </h3>
      <div className="grid grid-cols-4 gap-2 justify-items-center">
        <PillarItem label="年柱" pillar={year} />
        <PillarItem label="月柱" pillar={month} />
        <PillarItem label="日柱" pillar={day} />
        <PillarItem label="时柱" pillar={hour} />
      </div>

      {/* 五行标注 */}
      <div className="mt-3 pt-3 border-t border-fate-border flex justify-center gap-3 flex-wrap">
        {[
          { name: '年', el: year.stemElement },
          { name: '月', el: month.stemElement },
          { name: '日', el: day.stemElement },
          { name: '时', el: hour.stemElement },
        ].map((item) => (
          <span
            key={item.name}
            className="tag tag-gold"
            style={{ borderColor: getElementColor(item.el) + '60', color: getElementColor(item.el) }}
          >
            {item.name}: {item.el}
          </span>
        ))}
      </div>
    </div>
  );
};

export default PillarDisplay;
