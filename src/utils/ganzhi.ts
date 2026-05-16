/**
 * 天干地支转换工具函数
 * 基于传统历法规则实现四柱排盘
 */

import type {
  HeavenlyStem,
  EarthlyBranch,
  FiveElement,
  YinYang,
  Pillar,
} from '../types/fate';

/** 十天干 */
export const STEMS: HeavenlyStem[] = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

/** 十二地支 */
export const BRANCHES: EarthlyBranch[] = [
  '子', '丑', '寅', '卯', '辰', '巳',
  '午', '未', '申', '酉', '戌', '亥'
];

/** 天干对应五行 */
export const STEM_ELEMENTS: Record<HeavenlyStem, FiveElement> = {
  '甲': '木', '乙': '木',
  '丙': '火', '丁': '火',
  '戊': '土', '己': '土',
  '庚': '金', '辛': '金',
  '壬': '水', '癸': '水',
};

/** 地支对应五行 */
export const BRANCH_ELEMENTS: Record<EarthlyBranch, FiveElement> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木',
  '辰': '土', '巳': '火', '午': '火', '未': '土',
  '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

/** 天干阴阳 */
export const STEM_YINYANG: Record<HeavenlyStem, YinYang> = {
  '甲': '阳', '乙': '阴', '丙': '阳', '丁': '阴',
  '戊': '阳', '己': '阴', '庚': '阳', '辛': '阴',
  '壬': '阳', '癸': '阴',
};

/** 地支阴阳 */
export const BRANCH_YINYANG: Record<EarthlyBranch, YinYang> = {
  '子': '阳', '丑': '阴', '寅': '阳', '卯': '阴',
  '辰': '阳', '巳': '阴', '午': '阳', '未': '阴',
  '申': '阳', '酉': '阴', '戌': '阳', '亥': '阴',
};

/** 地支配藏干（主气 + 中气 + 余气） */
export const HIDDEN_STEMS: Record<EarthlyBranch, HeavenlyStem[]> = {
  '子': ['癸'],
  '丑': ['己', '癸', '辛'],
  '寅': ['甲', '丙', '戊'],
  '卯': ['乙'],
  '辰': ['戊', '乙', '癸'],
  '巳': ['丙', '庚', '戊'],
  '午': ['丁', '己'],
  '未': ['己', '丁', '乙'],
  '申': ['庚', '壬', '戊'],
  '酉': ['辛'],
  '戌': ['戊', '辛', '丁'],
  '亥': ['壬', '甲'],
};

/** 十二地支对应生肖 */
export const BRANCH_ANIMAL: Record<EarthlyBranch, string> = {
  '子': '鼠', '丑': '牛', '寅': '虎', '卯': '兔',
  '辰': '龙', '巳': '蛇', '午': '马', '未': '羊',
  '申': '猴', '酉': '鸡', '戌': '狗', '亥': '猪',
};

/** 月支起止节气索引（简化版：按农历月直接映射） */
const MONTH_BRANCH_START: EarthlyBranch[] = [
  '丑', '寅', '卯', '辰', '巳', '午',
  '未', '申', '酉', '戌', '亥', '子'
];

/**
 * 根据年份获取年柱
 * 使用六十甲子周期计算
 * @param year 公历年份
 * @returns 年柱对象
 */
export function getYearPillar(year: number): { stem: HeavenlyStem; branch: EarthlyBranch } {
  // 六十甲子从甲子年开始，以公元4年为甲子年基准
  let offset = (year - 4) % 60;
  if (offset <= 0) offset += 60;
  return {
    stem: STEMS[(offset - 1) % 10],
    branch: BRANCHES[(offset - 1) % 12],
  };
}

/**
 * 根据月份获取月柱
 * @param year 公历年份
 * @param month 农历月份 (1-12)
 * @returns 月柱对象（含天干根据年干推算）
 */
export function getMonthPillar(year: number, month: number): { stem: HeavenlyStem; branch: EarthlyBranch } {
  const monthIndex = ((month - 1) % 12 + 12) % 12; // 确保在0-11范围
  const branch = MONTH_BRANCH_START[monthIndex];

  // 年上起月法（五虎遁）
  const yearStem = getYearPillar(year).stem;
  const yearStemIndex = STEMS.indexOf(yearStem);

  // 甲/己年起丙寅 → 年干为甲或己时，正月从丙开始
  let startStemIndex: number;
  if (yearStem === '甲' || yearStem === '己') startStemIndex = 2;      // 丙
  else if (yearStem === '乙' || yearStem === '庚') startStemIndex = 4;   // 戊
  else if (yearStem === '丙' || yearStem === '辛') startStemIndex = 6;   // 庚
  else startStemIndex = 8; // 丁/壬

  const stemIndex = (startStemIndex + monthIndex) % 10;

  return {
    stem: STEMS[stemIndex],
    branch,
  };
}

/**
 * 获取日柱
 * 使用简化算法基于已知基准日推算
 * 基准日：1900年1月1日 = 甲戌日（偏移值）
 * 实际使用更精确的公式
 * @param date 日期字符串 YYYY-MM-DD
 * @returns 日柱对象
 */
export function getDayPillar(dateStr: string): { stem: HeavenlyStem; branch: EarthlyBranch } {
  const date = new Date(dateStr);
  const baseDate = new Date(1900, 0, 31); // 1900-01-31 为基准（约等于某个甲子日）
  const diffTime = date.getTime() - baseDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  // 校准偏移量使1900-01-01约为甲戌日附近
  const adjustedDays = diffDays + 10; // 微调校准

  return {
    stem: STEMS[((adjustedDays % 10) + 10) % 10],
    branch: BRANCHES[((adjustedDays % 12) + 12) % 12],
  };
}

/**
 * 根据出生时辰获取时柱
 * @param dayStem 日干
 * @param hour 小时数 (0-23)
 * @returns 时柱对象
 */
export function getHourPillar(dayStem: HeavenlyStem, hour: number): { stem: HeavenlyStem; branch: EarthlyBranch } {
  // 时辰地支映射
  const hourToBranch: [number, EarthlyBranch][] = [
    [23, '子'], [1, '丑'], [3, '寅'], [5, '卯'],
    [7, '辰'], [9, '巳'], [11, '午'], [13, '未'],
    [15, '申'], [17, '酉'], [19, '戌'], [21, '亥'],
  ];

  // 找到对应的时辰地支
  let branch: EarthlyBranch = '子';
  for (let i = hourToBranch.length - 1; i >= 0; i--) {
    if (hour >= hourToBranch[i][0]) {
      branch = hourToBranch[i][1];
      break;
    }
  }

  // 日上起时法（五鼠遁）
  const dayStemIndex = STEMS.indexOf(dayStem);
  let startStemIndex: number;
  if (dayStem === '甲' || dayStem === '己') startStemIndex = 0;       // 甲
  else if (dayStem === '乙' || dayStem === '庚') startStemIndex = 2;   // 丙
  else if (dayStem === '丙' || dayStem === '辛') startStemIndex = 4;   // 戊
  else startStemIndex = 6; // 丁/壬 或 戊/癸

  // 计算时辰序号
  const hourBranchIndex = BRANCHES.indexOf(branch);
  const stemIndex = (startStemIndex + hourBranchIndex) % 10;

  return {
    stem: STEMS[stemIndex],
    branch,
  };
}

/**
 * 构建完整的柱信息（含藏干、五行、阴阳等）
 */
export function buildFullPillar(
  stem: HeavenlyStem,
  branch: EarthlyBranch
): Pillar {
  return {
    stem,
    branch,
    hiddenStems: HIDDEN_STEMS[branch],
    yinStem: STEM_YINYANG[stem],
    yinBranch: BRANCH_YINYANG[branch],
    stemElement: STEM_ELEMENTS[stem],
    branchElement: BRANCH_ELEMENTS[branch],
  };
}

/**
 * 五行相生关系
 */
export const ELEMENT_GENERATES: Record<FiveElement, FiveElement> = {
  '木': '火', '火': '土', '土': '金', '金': '水', '水': '木',
};

/**
 * 五行相克关系
 */
export const ELEMENT_OVERCOMES: Record<FiveElement, FiveElement> = {
  '木': '土', '火': '金', '土': '水', '金': '木', '水': '火',
};

/**
 * 获取五行的颜色表示（用于UI显示）
 */
export function getElementColor(element: FiveElement): string {
  const colors: Record<FiveElement, string> = {
    '木': '#4a9c5a',
    '火': '#d45040',
    '土': '#b8860b',
    '金': '#c0c0c0',
    '水': '#3a7ca5',
  };
  return colors[element];
}

/**
 * 获取强度等级描述
 */
export function getStrengthLabel(score: number): { label: string; level: string } {
  if (score >= 60) return { label: '极旺', level: '极旺' };
  if (score >= 30) return { label: '偏旺', level: '偏旺' };
  if (score >= -10) return { label: '中和', level: '中和' };
  if (score >= -40) return { label: '偏弱', level: '偏弱' };
  return { label: '极弱', level: '极弱' };
}
