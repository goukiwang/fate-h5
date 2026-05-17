/**
 * 命盘演算进度条全屏遮罩组件
 *
 * 在用户提交排盘请求后显示，包含：
 * - 太极旋转动画（中央）
 * - "天机演算中" 金色渐变标题
 * - 五阶段分段进度条（模拟进度）
 * - 文案轮播卡片（12条抖机灵文案，3s切换）
 * - 底部提示文字
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';

/* ------------------------------------------------------------------ */
/*  常量定义                                                          */
/* ------------------------------------------------------------------ */

/** 五阶段配置 */
const STAGES = [
  { label: '排盘', startPercent: 0, endPercent: 20 },
  { label: '四柱', startPercent: 20, endPercent: 40 },
  { label: '四家', startPercent: 40, endPercent: 65 },
  { label: '紫微', startPercent: 65, endPercent: 85 },
  { label: '天命', startPercent: 85, endPercent: 100 },
] as const;

/** 时间线映射：每个时间点对应的百分比（单位：秒 → 百分比） */
const TIMELINE: readonly [number, number][] = [
  [0, 0],
  [8, 20],
  [15, 40],
  [23, 65],
  [30, 85],
  [40, 95],
] as const;

/** 文案轮播列表（12条） */
const LOADING_MESSAGES: readonly { main: string; sub?: string }[] = [
  { main: '正在推算五行生克关系...', sub: '水木相生，金多水浊' },
  { main: '排列天干地支组合中...', sub: '六十甲子循环往复' },
  { main: '四家命理师正在争论...', sub: '徐梁袁韦各执一词' },
  { main: '紫微星盘定位中...', sub: '命宫迁移宫依次落位' },
  { main: '分析大运流年走势...', sub: '十年一运，流年流转' },
  { main: '命宫迁移宫计算完毕', sub: '紫微十四主星已就位' },
  { main: '财帛官禄宫已就位', sub: '福德兄弟宫正在入盘' },
  { main: '子孙交友宫解析中...', sub: '田宅父母宫即将完成' },
  { main: '命硬不硬，马上揭晓' },
  { main: '天机不可泄露', sub: '（但可以偷偷看一眼）' },
  { main: '好事多磨，再等片刻' },
  { main: '你的八字比常人多两画', sub: '此乃贵象之兆' },
];

/* ------------------------------------------------------------------ */
/*  类型                                                              */
/* ------------------------------------------------------------------ */

interface CalculatingOverlayProps {
  visible: boolean;
}

/* ------------------------------------------------------------------ */
/*  子组件                                                            */
/* ------------------------------------------------------------------ */

/**
 * 太极图 SVG + 光晕脉冲层
 */
const TaijiSpinner: React.FC = () => (
  <div className="relative flex items-center justify-center">
    {/* 外围光晕脉冲 */}
    <div
      className="absolute w-36 h-36 rounded-full animate-aura-pulse"
      style={{
        background:
          'radial-gradient(circle, rgba(212,175,55,0.15) 0%, transparent 70%)',
      }}
    />

    {/* 太极 SVG */}
    <svg
      width="120"
      height="120"
      viewBox="0 0 120 120"
      className="animate-taiji-spin drop-shadow-lg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="taiji-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e8d48b" />
          <stop offset="50%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#c9a227" />
        </linearGradient>
      </defs>

      {/* 外圈 */}
      <circle
        cx="60"
        cy="60"
        r="56"
        fill="none"
        stroke="url(#taiji-gold)"
        strokeWidth="1.5"
        opacity="0.6"
      />

      {/* 太极主体 — 上半白(金) 下半黑 */}
      <clipPath id="taiji-clip">
        <circle cx="60" cy="60" r="52" />
      </clipPath>
      <g clipPath="url(#taiji-clip)">
        {/* 上半 — 金色（阳） */}
        <path d="M60 8 A52 52 0 0 1 60 112 A26 26 0 0 0 60 60 A26 26 0 0 1 60 8Z" fill="#d4af37" opacity="0.9" />
        {/* 下半 — 深色（阴） */}
        <path d="M60 8 A52 52 0 0 0 60 112 A26 26 0 0 1 60 60 A26 26 0 0 0 60 8Z" fill="#0a0a1a" stroke="#d4af37" strokeWidth="0.8" />

        {/* 阳中阴点 */}
        <circle cx="60" cy="34" r="7" fill="#0a0a1a" stroke="#d4af37" strokeWidth="0.6" />
        {/* 阴中阳点 */}
        <circle cx="60" cy="86" r="7" fill="#d4af37" opacity="0.9" stroke="#d4af37" strokeWidth="0.6" />
      </g>

      {/* 内圈装饰线 */}
      <circle
        cx="60"
        cy="60"
        r="52"
        fill="none"
        stroke="url(#taiji-gold)"
        strokeWidth="0.6"
        opacity="0.4"
      />
    </svg>
  </div>
);

/**
 * 单个阶段圆点标记
 */
interface StageDotProps {
  label: string;
  status: 'pending' | 'active' | 'done';
}

const StageDot: React.FC<StageDotProps> = ({ label, status }) => {
  const dotClasses: Record<StageDotProps['status'], string> = {
    pending: 'bg-transparent border border-fate-text-dim/30',
    active: 'bg-fate-gold animate-dot-pulse',
    done: 'bg-fate-gold',
  };

  const textClasses: Record<StageDotProps['status'], string> = {
    pending: 'text-fate-text-dim/35',
    active: 'text-fate-gold font-medium',
    done: 'text-fate-gold',
  };

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className={`w-2.5 h-2.5 rounded-full ${dotClasses[status]}`} />
      <span className={`text-[10px] tracking-wider ${textClasses[status]}`}>{label}</span>
    </div>
  );
};

/**
 * 五阶段分段进度条
 */
const StageProgressBar: React.FC<{ percent: number }> = ({ percent }) => {
  /** 根据当前百分比判断各阶段状态 */
  const getStageStatus = (stageIndex: number): StageDotProps['status'] => {
    const stage = STAGES[stageIndex];
    if (percent >= stage.endPercent) return 'done';
    if (percent > stage.startPercent) return 'active';
    return 'pending';
  };

  /** 天命阶段特殊处理：卡在 95% 不走到 100% */
  const displayPercent = percent >= 95 ? 95 : percent;

  return (
    <div className="w-full max-w-xs mx-auto">
      {/* 进度条轨道 */}
      <div className="relative h-1 bg-fate-gold/15 rounded-full mb-4 overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-all duration-700 ease-out"
          style={{
            width: `${displayPercent}%`,
            background: 'linear-gradient(90deg, #c9a227, #d4af37, #e8d48b)',
          }}
        />
      </div>

      {/* 阶段圆点行 */}
      <div className="relative">
        {/* 隐式连线 */}
        <div className="absolute top-[5px] left-[5%] right-[5%] h-px bg-fate-gold/20" />

        <div className="flex justify-between relative">
          {STAGES.map((stage, idx) => (
            <StageDot key={stage.label} label={stage.label} status={getStageStatus(idx)} />
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * 文案轮播卡片
 */
const MessageCarousel: React.FC = () => {
  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const advance = useCallback(() => {
    setFading(true); // 触发淡出

    timerRef.current = setTimeout(() => {
      setIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
      setFading(false); // 新内容淡入
    }, 300); // 淡出等待时间
  }, []);

  useEffect(() => {
    const interval = setInterval(advance, 3000);

    return () => {
      clearInterval(interval);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [advance]);

  const msg = LOADING_MESSAGES[index];
  // 用 index 做 key 强制 DOM 替换以配合 CSS transition
  // 这里用 CSS class 控制透明度，不依赖 key

  return (
    <div className="fate-card p-4 w-full max-w-xs mx-auto text-center min-h-[68px] flex items-center justify-center">
      <div
        className="transition-opacity duration-300 ease-in-out"
        style={{ opacity: fading ? 0 : 1 }}
      >
        <p
          className={`text-sm leading-relaxed ${fading ? '' : 'animate-message-fade-in'}`}
          style={{ color: '#e8e0d0' }}
        >
          {msg.main}
        </p>
        {msg.sub && (
          <p
            className={`text-xs mt-1 ${fading ? '' : 'animate-message-fade-in'}`}
            style={{ color: '#9a9080', animationDelay: '50ms' }}
          >
            {msg.sub}
          </p>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  主组件                                                            */
/* ------------------------------------------------------------------ */

const CalculatingOverlay: React.FC<CalculatingOverlayProps> = ({ visible }) => {
  /* ---------- 模拟进度状态 ---------- */
  const [percent, setPercent] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);

  /* 使用 requestAnimationFrame 驱动平滑进度 */
  useEffect(() => {
    if (!visible) {
      setPercent(0);
      startTimeRef.current = null;
      return;
    }

    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (startTimeRef.current === null) return;
      const elapsed = (now - startTimeRef.current) / 1000; // 秒

      // 根据 TIMELINE 线性插值
      let currentPercent = 0;
      for (let i = 0; i < TIMELINE.length - 1; i++) {
        const [t0, p0] = TIMELINE[i];
        const [t1, p1] = TIMELINE[i + 1];
        if (elapsed >= t0 && elapsed <= t1) {
          const ratio = (elapsed - t0) / (t1 - t0);
          currentPercent = p0 + (p1 - p0) * ratio;
          break;
        }
      }
      // 超出最后时间点则保持 95%
      if (elapsed > TIMELINE[TIMELINE.length - 1][0]) {
        currentPercent = 95;
      }

      setPercent(currentPercent);
      frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [visible]);

  /* ---------- 渲染 ---------- */
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center px-6"
      style={{
        background: 'rgba(10, 10, 26, 0.97)',
        backdropFilter: 'blur(12px)',
      }}
    >
      {/* 太极旋转动画 */}
      <div className="mb-8">
        <TaijiSpinner />
      </div>

      {/* 主标题 */}
      <h2 className="font-serif text-xl golden-text tracking-[0.4em] font-bold mb-8">
        天机演算中
      </h2>

      {/* 五阶段进度条 */}
      <div className="mb-8 w-full">
        <StageProgressBar percent={percent} />
      </div>

      {/* 文案轮播卡片 */}
      <div className="mb-10">
        <MessageCarousel />
      </div>

      {/* 底部提示 */}
      <p className="text-[11px] text-fate-text-dim/40 tracking-widest">
        命理精微 · 稍安勿躁
      </p>
    </div>
  );
};

export default CalculatingOverlay;
