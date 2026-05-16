/** 天干地支基础类型 */

/** 十天干 */
export type HeavenlyStem =
  | '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸';

/** 十二地支 */
export type EarthlyBranch =
  | '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥';

/** 五行 */
export type FiveElement = '木' | '火' | '土' | '金' | '水';

/** 阴阳 */
export type YinYang = '阳' | '阴';

/** 性别 */
export type Gender = 'male' | 'female';

/** 单柱信息 */
export interface Pillar {
  stem: HeavenlyStem;        // 天干
  branch: EarthlyBranch;     // 地支
  hiddenStems: HeavenlyStem[]; // 藏干
  yinStem: YinYang;          // 天干阴阳
  yinBranch: YinYang;        // 地支阴阳
  stemElement: FiveElement;  // 天干五行
  branchElement: FiveElement;// 地支五行
}

/** 日主信息 */
export interface DayMaster {
  stem: HeavenlyStem;
  element: FiveElement;
  yinYang: YinYang;
  strength: '极旺' | '偏旺' | '中和' | '偏弱' | '极弱';
  strengthScore: number; // -100 ~ 100
  description: string;
}

/** 四家投票结果 */
export interface SchoolAnalysis {
  schoolName: string;
  schoolFullName: string;
  analysis: string;
  confidence: '高' | '中' | '低';
  keyPoint: string;
}

/** 大运 */
export interface MajorPeriod {
  label: string;           // 如 "第一步大运"
  startAge: number;
  endAge: number;
  stem: HeavenlyStem;
  branch: EarthlyBranch;
  element: FiveElement;
  isCurrent: boolean;
  briefAnalysis: string;
  favorability: '吉' | '平' | '凶' | '大吉' | '大凶';
}

/** 流年分析 */
export interface AnnualAnalysis {
  year: number;
  ganzhi: string;          // 年柱干支
  overallRating: '大吉' | '吉' | '平' | '凶' | '大凶';
  careerTrend: string;
  wealthTrend: string;
  relationshipTrend: string;
  healthNote: string;
  keyFocus: string[];
}

/** 五行喜忌 */
export interface FiveElementAnalysis {
  favorable: FiveElement[];    // 喜用神
  unfavorable: FiveElement[];  // 忌神
  usefulGod: FiveElement;      // 用神（最关键）
  description: string;
}

/** 四维简评 */
export interface DimensionReview {
  dimension: string;
  rating: number;            // 1-5 星
  summary: string;
  detail: string;
  advice: string;
}

/** 紫微斗数宫位 */
export interface ZiweiPalace {
  name: string;
  mainStars: string[];
  minorStars?: string[];
  briefReading: string;
}

/** 紫微斗数概要 */
export interface ZiweiSummary {
  mingGong: {
    palaceName: string;
    mainStar: string;
    reading: string;
  };
  shenGong: {
    palaceName: string;
    reading: string;
  };
  twelvePalaces: ZiweiPalace[];
}

/** 免费版 API 响应 */
export interface FreeResponse {
  pillars: {
    year: Pillar;
    month: Pillar;
    day: Pillar;
    hour: Pillar;
  };
  dayMaster: DayMaster;
  personalitySummary: string;
  isProAvailable: true;
}

/** 专业版 API 响应 */
export interface ProResponse extends FreeResponse {
  fourSchools: SchoolAnalysis[];
  majorPeriods: MajorPeriod[];
  annualAnalysis: AnnualAnalysis;
  fiveElements: FiveElementAnalysis;
  dimensions: {
    career: DimensionReview;
    wealth: DimensionReview;
    marriage: DimensionReview;
    health: DimensionReview;
  };
  ziwei: ZiweiSummary;
  comprehensiveAdvice: string;
}

/** 计算请求 */
export interface CalculateRequest {
  birth_date: string;      // "YYYY-MM-DD"
  birth_time: string;      // "HH:mm"
  gender: Gender;
  birth_place: string;
}

/** 表单数据 */
export interface FormData {
  birthDate: string;
  birthTime: string;
  gender: Gender | '';
  birthPlace: string;
}
