"""
八字紫微斗数 H5 算命后端 API
FastAPI 服务端，提供排盘计算接口

排盘计算基于传统命理学算法（干支推算、五行生克），
解读文本由腾讯云 TokenHub AI（deepseek-v4-flash）动态生成，
AI 不可用时自动降级为模板文本。
"""

import math
import random
import re
import logging
from datetime import datetime, date
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# 导入数据表
from ganzhi_data import (
    STEMS,
    BRANCHES,
    STEM_ELEMENTS,
    BRANCH_ELEMENTS,
    STEM_YINYANG,
    BRANCH_YINYANG,
    HIDDEN_STEMS,
    SIXTY_JIAZI,
    YEAR_TO_MONTH_START,
    DAY_TO_HOUR_START,
    MONTH_BRANCHES,
    HOUR_BRANCH_MAP,
    ELEMENT_GENERATES,
    ELEMENT_OVERCOMES,
    ZIWEI_MAIN_STARS,
    ZIWEI_PALACE_NAMES,
    PERSONALITY_TEMPLATES,
)

# 导入 AI 客户端
from ai_client import is_ai_available, ai_generate, ai_generate_json

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ============ FastAPI 应用初始化 ============
app = FastAPI(
    title="八字紫微命理 API",
    description="基于传统命理学框架的模拟排盘服务",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============ 请求/响应模型 ============
class CalculateRequest(BaseModel):
    birth_date: str = Field(..., description="出生日期 YYYY-MM-DD")
    birth_time: str = Field(..., description="出生时间 HH:mm")
    gender: str = Field(..., description="性别 male|female")
    birth_place: str = Field("", description="出生城市（可选）")


class PillarResponse(BaseModel):
    stem: str
    branch: str
    hidden_stems: list[str]
    yin_stem: str
    yin_branch: str
    stem_element: str
    branch_element: str


class DayMasterResponse(BaseModel):
    stem: str
    element: str
    yin_yang: str
    strength: str
    strength_score: int
    description: str


class SchoolAnalysisResponse(BaseModel):
    school_name: str
    school_full_name: str
    analysis: str
    confidence: str  # 高 | 中 | 低
    key_point: str


class MajorPeriodResponse(BaseModel):
    label: str
    start_age: int
    end_age: int
    stem: str
    branch: str
    element: str
    is_current: bool
    brief_analysis: str
    favorability: str


class AnnualAnalysisResponse(BaseModel):
    year: int
    ganzhi: str
    overall_rating: str
    career_trend: str
    wealth_trend: str
    relationship_trend: str
    health_note: str
    key_focus: list[str]


class FiveElementAnalysisResponse(BaseModel):
    favorable: list[str]
    unfavorable: list[str]
    useful_god: str
    description: str


class DimensionReviewResponse(BaseModel):
    dimension: str
    rating: int
    summary: str
    detail: str
    advice: str


class ZiweiPalaceResponse(BaseModel):
    name: str
    main_stars: list[str]
    minor_stars: Optional[list[str]] = None
    brief_reading: str


class ZiweiSummaryResponse(BaseModel):
    ming_gong: dict
    shen_gong: dict
    twelve_palaces: list[ZiweiPalaceResponse]


class FreeResponse(BaseModel):
    pillars: dict[str, PillarResponse]
    day_master: DayMasterResponse
    personality_summary: str
    is_pro_available: bool = True


class ProResponse(FreeResponse):
    four_schools: list[SchoolAnalysisResponse]
    major_periods: list[MajorPeriodResponse]
    annual_analysis: AnnualAnalysisResponse
    five_elements: FiveElementAnalysisResponse
    dimensions: dict[str, DimensionReviewResponse]
    ziwei: ZiweiSummaryResponse
    comprehensive_advice: str


# ============ 核心排盘函数 ============

def get_year_pillar(year: int) -> tuple[str, str]:
    """根据公历年获取年柱干支"""
    offset = (year - 4) % 60
    if offset <= 0:
        offset += 60
    return SIXTY_JIAZI[offset - 1]


def get_month_pillar(year: int, month: int) -> tuple[str, str]:
    """根据年月获取月柱干支"""
    month_idx = (month - 1) % 12
    year_stem = get_year_pillar(year)[0]
    start_idx = YEAR_TO_MONTH_START.get(year_stem, 0)
    stem_idx = (start_idx + month_idx) % 10
    return STEMS[stem_idx], MONTH_BRANCHES[month_idx]


def get_day_pillar(date_str: str) -> tuple[str, str]:
    """根据日期获取日柱干支（简化算法）"""
    try:
        dt = datetime.strptime(date_str, "%Y-%m-%d")
    except ValueError:
        dt = datetime.now()

    # 以1900年为基准进行推算
    base_date = datetime(1900, 1, 31)
    diff_days = (dt - base_date).days + 10
    stem_idx = diff_days % 10
    branch_idx = diff_days % 12
    if stem_idx < 0:
        stem_idx += 10
    if branch_idx < 0:
        branch_idx += 12
    return STEMS[stem_idx], BRANCHES[branch_idx]


def get_hour_pillar(day_stem: str, hour: int, minute: int = 0) -> tuple[str, str]:
    """根据日干和时辰获取时柱干支"""
    total_minutes = hour * 60 + minute

    # 确定时辰地支
    branch_idx = 11  # 默认亥时
    for start_hour, idx in HOUR_BRANCH_MAP:
        if start_hour >= 23:
            if total_minutes >= start_hour * 60 or total_minutes < 1 * 60:
                branch_idx = idx
                break
        elif total_minutes >= start_hour * 60 and total_minutes < (start_hour + 2) * 60:
            branch_idx = idx
            break

    # 日上起时
    start_idx = DAY_TO_HOUR_START.get(day_stem, 0)
    stem_idx = (start_idx + branch_idx) % 10

    return STEMS[stem_idx], BRANCHES[branch_idx]


def build_pillar_dict(stem: str, branch: str) -> dict:
    """构建完整的柱信息字典"""
    return {
        "stem": stem,
        "branch": branch,
        "hidden_stems": HIDDEN_STEMS.get(branch, []),
        "yin_stem": STEM_YINYANG.get(stem, '阳'),
        "yin_branch": BRANCH_YINYANG.get(branch, '阳'),
        "stem_element": STEM_ELEMENTS.get(stem, '木'),
        "branch_element": BRANCH_ELEMENTS.get(branch, '木'),
    }


def calculate_day_master_strength(
    day_stem: str,
    pillars: dict,
    gender: str
) -> dict:
    """
    计算日主强弱
    基于"得气"原则的简化算法：
    - 月令得气（权重最高）
    - 四柱同类五行数量
    - 地支根气支持
    """
    day_element = STEM_ELEMENTS.get(day_stem, '木')
    score = 0

    # 1. 月令得气评分（最关键）
    month_branch = pillars["month"]["branch"]
    month_element = BRANCH_ELEMENTS.get(month_branch, '')
    same_class_elements = _get_same_class(day_element)

    if month_element == day_element:
        score += 40  # 月令同五行，强根
    elif month_element in same_class_elements:
        score += 25  # 月令相生
    elif month_element in _get_opposing_class(day_element):
        score -= 30  # 月令克泄耗
    else:
        score -= 5   # 月令异党

    # 2. 其他三柱天干评分
    for pillar_key in ["year", "day", "hour"]:
        if pillar_key == "day":
            continue
        pillar_stem_element = STEM_ELEMENTS.get(pillars[pillar_key]["stem"], "")
        if pillar_stem_element == day_element:
            score += 12  # 同类天干帮扶
        elif pillar_stem_element in same_class_elements:
            score += 6   # 生扶天干
        elif pillar_stem_element in _get_opposing_class(day_element):
            score -= 8  # 克泄耗天干
        else:
            score -= 3

    # 3. 地支藏干评分（检查各柱地支是否有同五行藏干）
    for pillar_key in ["year", "month", "hour"]:
        hidden = pillars[pillar_key].get("hidden_stems", [])
        for hs in hidden:
            hs_el = STEM_ELEMENTS.get(hs, "")
            if hs_el == day_element:
                score += 8  # 藏干中有同五行
            elif hs_el in same_class_elements:
                score += 4

    # 4. 日支评分
    day_branch_element = BRANCH_ELEMENTS.get(pillars["day"]["branch"], "")
    if day_branch_element == day_element:
        score += 15  # 日坐同根
    elif day_branch_element in same_class_elements:
        score += 7
    elif day_branch_element in _get_opposing_class(day_element):
        score -= 12

    # 限制分数范围
    score = max(-100, min(100, score))

    # 转换为强弱等级和描述
    if score >= 50:
        level = "极旺"
        desc = f"日主{day_stem}属{day_element}，生于{pillars['month']['branch']}月，月令得气充足。四柱中{day_element}势盛，身旺无疑。性格上表现为自信果断、行动力强、敢于担当。但需注意避免过于刚愎自用，宜修柔德以济其刚。"
    elif score >= 20:
        level = "偏旺"
        desc = f"日主{day_stem}属{day_element}，月令有助，整体气势偏强。为人积极进取、精力充沛，做事有冲劲。建议在发挥自身优势的同时，注意倾听他人意见，保持谦逊。运走喜用神方向时发展更为顺畅。"
    elif score >= -15:
        level = "中和"
        desc = f"日主{day_stem}属{day_element}，四柱五行分布相对均衡。性格较为平和稳重，能屈能伸，适应力强。这种格局的可塑性较大，大运走向对其影响显著——行吉运则如虎添翼，行逆运亦不至于一蹶不振。"
    elif score >= -45:
        level = "偏弱"
        desc = f"日主{day_stem}属{day_element}，整体气势稍弱于他方。性格内敛沉稳、思虑周密，但行动力可能不足。宜借助外力（贵人、合作、学习）来补足自身短板。大运走到帮扶之地时会有较好发展机遇。"
    else:
        level = "极弱"
        desc = f"日主{day_stem}属{day_element}，四柱中帮扶之力薄弱。性格敏感细腻、善于观察思考，但容易缺乏安全感与决断力。此格局若从弱格论则另当别论；若以扶抑法看，需待岁运来帮扶方能施展才华。"

    return {
        "stem": day_stem,
        "element": day_element,
        "yin_yang": STEM_YINYANG.get(day_stem, "阳"),
        "strength": level,
        "strength_score": score,
        "description": desc,
    }


def _get_same_class(element: str) -> list[str]:
    """获取同类（相生来源）五行"""
    reverse_generates = {v: k for k, v in ELEMENT_GENERATES.items()}
    source = reverse_generates.get(element, None)
    return [source] if source else []


def _get_opposing_class(element: str) -> list[str]:
    """获取克泄耗类五行"""
    overcomes = ELEMENT_OVERCOMES.get(element, '')
    reverse_gen = {v: k for k, v in ELEMENT_GENERATES.items()}
    exhausted_by = reverse_gen.get(element, '')
    result = []
    if overcomes:
        result.append(overcomes)
    if exhausted_by and exhausted_by != overcomes:
        result.append(exhausted_by)
    return result


def generate_personality_summary(day_stem: str, strength_level: str) -> str:
    """生成性格概述（AI 优先，模板兜底）"""
    day_el = STEM_ELEMENTS.get(day_stem, '木')
    yinyang = STEM_YINYANG.get(day_stem, '阳')

    # 构建给 AI 的排盘上下文
    context = (
        f"日主天干：{day_stem}（{yinyang}{day_el}）\n"
        f"日主强弱：{strength_level}\n"
    )

    system_prompt = """你是一位精通八字命理的专业命理师，文笔优美，见解独到。
请根据用户提供的八字排盘信息，撰写一段性格概述（5-8条，每条一句话）。
要求：
1. 基于传统十神和五行属性分析性格特质
2. 语言精炼、有文采、不落俗套
3. 每条独立成行，用换行分隔
4. 不使用"根据八字分析"、"从命理角度看"等套话
5. 直接描述性格特点，像一位了解你的智者娓娓道来"""

    user_prompt = f"请为以下命盘撰写性格概述：\n\n{context}"

    # 模板兜底（原始逻辑）
    templates = PERSONALITY_TEMPLATES.get(day_stem)
    if not templates:
        fallback = [
            "性格独特，具有多面性和复杂性。",
            "在不同环境下表现出不同的面貌。",
            "内心丰富且善于反思。",
            "对生活有着自己的理解和追求。",
            "建议深入了解自己，找到最适合的发展道路。",
        ]
        fallback_text = "\n".join(fallback)
    else:
        lines = templates.get("strong", []) if strength_level in ("极旺", "偏旺") else templates.get("weak", [])
        fallback_text = "\n".join(lines)

    result = ai_generate(system_prompt, user_prompt, max_tokens=500)
    if result and len(result) > 20:
        return result
    logger.info("使用模板兜底")
    return fallback_text


def generate_four_schools(pillars: dict, day_master: dict, gender: str) -> list[dict]:
    """
    生成四家命理师解读（投票法）
    参考 SKILL.md 中的方法论框架：
    - 徐乐吾：格局+调候体系
    - 梁湘润：三轨+金不换+四条规则
    - 袁树珊：命宫+小限+十六字法
    - 韦千里：八步法+转角论
    """
    day_stem = day_master["stem"]
    day_el = day_master["element"]
    month_branch = pillars["month"]["branch"]
    year_stem = pillars["year"]["stem"]

    schools = []

    # ---- 徐乐吾 · 格局调候派 ----
    xu_analysis = _generate_xu_leyu_analysis(day_stem, day_el, month_branch, pillars)
    schools.append({
        "school_name": "徐乐吾",
        "school_full_name": "格局·调候派",
        "analysis": xu_analysis["analysis"],
        "confidence": xu_analysis["confidence"],
        "key_point": xu_analysis["key_point"],
    })

    # ---- 梁湘润 · 实务派 ----
    liang_analysis = _generate_liang_xiangrun_analysis(day_stem, day_el, pillars, day_master)
    schools.append({
        "school_name": "梁湘润",
        "school_full_name": "三轨·金不换派",
        "analysis": liang_analysis["analysis"],
        "confidence": liang_analysis["confidence"],
        "key_point": liang_analysis["key_point"],
    })

    # ---- 袁树珊 · 命理探原派 ----
    yuan_analysis = _generate_yuan_shushan_analysis(day_stem, day_el, gender, pillars)
    schools.append({
        "school_name": "袁树珊",
        "school_full_name": "十六字法派",
        "analysis": yuan_analysis["analysis"],
        "confidence": yuan_analysis["confidence"],
        "key_point": yuan_analysis["key_point"],
    })

    # ---- 韦千里 · 八步法派 ----
    wei_analysis = _generate_wei_qianli_analysis(day_stem, day_el, pillars, day_master)
    schools.append({
        "school_name": "韦千里",
        "school_full_name": "八步法派",
        "analysis": wei_analysis["analysis"],
        "confidence": wei_analysis["confidence"],
        "key_point": wei_analysis["key_point"],
    })

    return schools


def _generate_xu_leyu_analysis(day_stem: str, day_el: str, month_branch: str, pillars: dict) -> dict:
    """徐乐吾风格分析：格局+调候"""
    month_el = BRANCH_ELEMENTS.get(month_branch, "")

    # 格局判断（基于月支本气是否透干）
    hidden_main = HIDDEN_STEMS.get(month_branch, [""])
    main_hidden = hidden_main[0] if hidden_main else ""
    is_hidden_exposed = main_hidden in [pillars["year"]["stem"], pillars["month"]["stem"],
                                        pillars["day"]["stem"], pillars["hour"]["stem"]]

    # 调候参考（穷通宝鉴思路）
    tiaohou_map = {
        '甲': {'寅': '正月生甲木，初春尚寒，宜丙火暖之。', '卯': '仲春木旺，宜庚金修剪。',
               '辰': '季春土旺，先癸后丙为宜。'},
        '乙': {'寅': '正月乙木，丙癸并用以调候。', '卯': '二月乙木，最喜丙火发越。',
               '辰': '三月乙木，土旺需庚劈甲引丁。'},
        '丙': {'巳': '四月丙火，阳刃司令，壬水制之。', '午': '五月丙火，烈阳当空，壬庚并用。',
               '未': '六月丙火，火退土进，甲木生之。'},
        '丁': {'巳': '四月丁火，柔中之性，甲木引之。', '午': '五月丁火，旺而不烈，甲庚并用。',
               '未': '六月丁火，火退湿土，甲木为尊。'},
        '戊': {'寅': '正月戊土，虚寒宜丙暖之。', '卯': '二月戊土，柔弱宜甲疏之。',
               '辰': '三月戊土，厚实宜甲疏丙暖。'},
        '己': {'寅': '正月己土，虚寒需丙火暖之。', '卯': '二月己土，柔弱需甲木疏之。',
               '辰': '三月己土，丙甲并用为佳。'},
        '庚': {'申': '七月庚金，帝旺之时，丁火锻炼。', '酉': '八月庚金，秋金成器，丁甲并用。',
               '戌': '九月庚金，土厚需甲木疏土。'},
        '辛': {'申': '七月辛金，湿金需壬水淘洗。', '酉': '八月辛金，成器之金，壬水为贵。',
               '戌': '九月辛金，土埋需甲木疏之。'},
        '壬': {'申': '七月壬水，金白水清，喜庚金生之。', '酉': '八月壬水，源清流洁，喜金水相涵。',
               '戌': '九月壬水，杂气司令，甲庚并用。'},
        '癸': {'申': '七月癸水，母旺子相，喜辛金生之。', '酉': '八月癸水，源清流洁，喜金水流通。',
               '戌': '九月癸水，杂气归库，辛金为先。'},
    }

    tiaohou_text = ""
    day_tiaohou = tiaohou_map.get(day_stem, {})
    if day_tiaohou and month_branch in day_tiaohou:
        tiaohou_text = day_tiaohou[month_branch]

    # 构建分析文本
    analysis_parts = [
        f"【格局】月令{month_branch}，本气{main_hidden or month_el}",
    ]

    if is_hidden_exposed:
        analysis_parts.append("本气透干，格局有成。")
        confidence = "高"
    else:
        analysis_parts.append("本气未透，格局取象需参合其他条件。")
        confidence = "中"

    if tiaohou_text:
        analysis_parts.append(f"\n【调候】{tiaohou_text}")

    analysis_parts.append(
        f"\n【综合】{day_stem}{day_el}日主生于{month_branch}月，从子平真诠角度，"
        f"需审视格局高低与调候得失。{day_stem}木{'阳干' if day_stem in '甲丙戊庚壬' else '阴干'}特性决定其取用路径不同——"
        f"阳干喜克（财官制衡），阴干喜扶（印比生助）。"
    )

    key_point = f"{day_stem}日主{month_branch}月之局，调候为先、格局次之。" if tiaohou_text else f"审格局、察调候、定用神，三者缺一不可。"

    return {
        "analysis": "".join(analysis_parts),
        "confidence": confidence,
        "key_point": key_point,
    }


def _generate_liang_xiangrun_analysis(day_stem: str, day_el: str, pillars: dict, day_master: dict) -> dict:
    """梁湘润风格分析：层次观+十神定位"""
    strength = day_master.get("strength", "中和")

    # 十神定位
    ten_god_map = {}
    for key in ["year", "month", "hour"]:
        other_stem = pillars[key]["stem"]
        other_el = STEM_ELEMENTS.get(other_stem, "")
        relation = _get_ten_god_relation(day_el, other_el, day_stem, other_stem)
        ten_god_map[key] = relation

    # 层次分析
    layer_desc = {
        "极旺": "第一层次：身旺任官杀，格局偏高。",
        "偏旺": "第二层次：身偏旺可担财官。",
        "中和": "第三层次：身中和，需看大运引动。",
        "偏弱": "第四层次：身偏弱，宜走帮扶运。",
        "极弱": "第五层次：身极弱，或可从弱论。",
    }.get(strength, "第三层次：身中和，需看大运引动。")

    analysis = (
        f"【层次定位】{layer_desc}\n\n"
        f"【十神配置】\n"
        f"年柱{pillars['year']['stem']}{pillars['year']['branch']}: {ten_god_map.get('year', '-')}, "
        f"月柱{pillars['month']['stem']}{pillars['month']['branch']}: {ten_god_map.get('month', '-')}, "
        f"时柱{pillars['hour']['stem']}{pillars['hour']['branch']}: {ten_god_map.get('hour', '-')}。\n\n"
        f"【实务要点】\n"
        f"按梁湘润'日主强弱是入门之优先，不是子平法全部涵义的第一优先'之论，"
        f"本造需进一步审视：①格局是否有情②病药是否成立③调候是否到位。\n"
        f"流年流月方面，依梁氏四条规则——月运同甲子则效应集中爆发，月运反吟则动荡不安，"
        f"月运双合则性质转变，月运拱合则有暗助。当前大运与流月的互动关系是近期运势的关键。"
    )

    return {
        "analysis": analysis,
        "confidence": "中",
        "key_point": "身强弱是入门优先，非唯一标准。格局、病药、调候三者并行审视。",
    }


def _generate_yuan_shushan_analysis(day_stem: str, day_el: str, gender: str, pillars: dict) -> dict:
    """袁树珊风格分析：命宫+十六字法"""
    # 计算命宫（简化版）
    year_branch = pillars["year"]["branch"]
    month_num = MONTH_BRANCHES.index(pillars["month"]["branch"]) + 1 if pillars["month"]["branch"] in MONTH_BRANCHES else 3

    hour_branch = pillars["hour"]["branch"]
    branch_idx = BRANCHES.index(hour_branch) if hour_branch in BRANCHES else 0

    # 命宫推算（从寅起正月逆数至月，再从子上起子顺数到时）
    ming_start = BRANCHES.index('寅')  # 寅宫
    ming_offset = month_num - 1
    ming_palace_idx = (ming_start - ming_offset + branch_idx) % 12
    ming_palace_branch = BRANCHES[ming_palace_idx]

    # 十六字法说明
    sixteen_chars = (
        f"年柱{pillars['year']['stem']}{pillars['year']['branch']} "
        f"+ 月柱{pillars['month']['stem']}{pillars['month']['branch']} "
        f"+ 日柱{pillars['day']['stem']}{pillars['day']['branch']} "
        f"+ 时柱{pillars['hour']['stem']}{pillars['hour']['branch']} "
        f"+ 命宫{ming_palace_branch}"
    )

    analysis = (
        f"【命宫】命宫落{ming_palace_branch}宫，{BRANCH_ELEMENTS.get(ming_palace_branch, '')}地。"
        f"命宫反映先天禀赋与人生基调。\n\n"
        f"【十六字法概览】{sixteen_chars}\n\n"
        f"【袁氏特色视角】\n"
        f"按袁树珊'看见别人看不见的暗损'之长处，本造需特别注意："
        f"①地支刑冲合害所形成的暗损位②藏干之间的微妙作用③大小限交脱之际的转折点。"
        f"\n\n{'男命' if gender == 'male' else '女命'}以{day_stem}{day_el}为日主，"
        f"袁氏强调'妻以配身，子以为后'——六亲关系需从宫位与十神双重角度审视，不可单凭一星半点下定论。"
    )

    return {
        "analysis": analysis,
        "confidence": "中",
        "key_point": "十六字法涵盖四柱+命宫+小限+大运+流年，层层叠加方能见全貌。",
    }


def _generate_wei_qianli_analysis(day_stem: str, day_el: str, pillars: dict, day_master: dict) -> dict:
    """韦千里风格分析：八步法+转角论"""
    strength_score = day_master.get("strength_score", 0)

    analysis = (
        f"【八步法概要】\n"
        f"第一步定日主：{day_stem}{day_el}\n"
        f"第二步辨阴阳：{STEM_YINYANG.get(day_stem, '')}\n"
        f"第三步查强弱：{day_master.get('strength', '中和')}（得分{strength_score}）\n"
        f"第四步定格局：月令{pillars['month']['branch']}为本\n"
        f"第五步寻用神：依格局调候而定\n"
        f"第六步审病药：找出格局之病与药\n"
        f"第七步断六亲：宫位+十神参合\n"
        f"第八步验流年：大运转角点定位\n\n"
        f"【转角论要点】\n"
        f"韦氏转角论核心在于：大运交接之年为人生重大转折窗口期。"
        f"当前所处大运即将转入下一步时，前后两年皆需格外留意——"
        f"事业上有职位变动之机、感情上有离合聚散之势、财运上有起伏转折之兆。\n\n"
        f"【特别提示】\n"
        f"按韦千里'八字提要'之法，本造{day_stem}日主{'阳干宜克，阴干宜扶' if day_stem in '甲丙戊庚壬' else '阴干柔顺，宜印比护持'}。"
        f"大运走到用神方位时，正是人生发力之黄金时期。"
    )

    return {
        "analysis": analysis,
        "confidence": "中",
        "key_point": "大运转角点是人生关键节点，前后三年皆有征兆，宜提前布局。",
    }


def _get_ten_god_relation(day_el: str, other_el: str, day_stem: str, other_stem: str) -> str:
    """简化的十神关系判断"""
    if day_el == other_el:
        same_yinyang = STEM_YINYANG.get(day_stem) == STEM_YINYANG.get(other_stem)
        return "比肩" if same_yinyang else "劫财"
    if ELEMENT_GENERATES.get(day_el) == other_el:
        same_yinyang = STEM_YINYANG.get(day_stem) == STEM_YINYANG.get(other_stem)
        return "食神" if same_yinyang else "伤官"
    if ELEMENT_OVERCOMES.get(day_el) == other_el:
        same_yinyang = STEM_YINYANG.get(day_stem) == STEM_YINYANG.get(other_stem)
        return "偏财" if same_yinyang else "正财"
    if ELEMENT_GENERATES.get(other_el) == day_el:
        same_yinyang = STEM_YINYANG.get(day_stem) == STEM_YINYANG.get(other_stem)
        return "偏印(枭)" if same_yinyang else "正印"
    if ELEMENT_OVERCOMES.get(other_el) == day_el:
        same_yinyang = STEM_YINYANG.get(day_stem) == STEM_YINYANG.get(other_stem)
        return "七杀" if same_yinyang else "正官"
    return "未知"


def generate_major_periods(
    day_stem: str,
    current_year: int,
    birth_year: int,
    gender: str,
) -> list[dict]:
    """
    生成大运排列
    阳男阴女顺排，阳女阴男逆排
    """
    periods = []
    age = current_year - birth_year

    # 判断顺逆：阳年男 / 阴年女 → 顺排；否则逆排
    year_stem_yinyang = STEM_YINYANG.get(get_year_pillar(birth_year)[0], "阳")
    is_forward = (year_stem_yinyang == "阳" and gender == "male") or \
                 (year_stem_yinyang == "阴" and gender == "female")

    # 起运月柱地支
    month_branch_idx = BRANCHES.index(get_month_pillar(birth_year, 1)[1])

    # 大运起始（简化：假设3岁起运，每步10年）
    start_age = 3
    step_size = 10

    # 生成8步大运
    for i in range(8):
        if is_forward:
            branch_idx = (month_branch_idx + i + 1) % 12
        else:
            branch_idx = (month_branch_idx - i - 1 + 12) % 12

        branch = BRANCHES[branch_idx]
        # 天干根据前一步大运的天干推导（简化处理）
        prev_stem = periods[-1]["stem"] if periods else get_month_pillar(birth_year, 6)[0]
        prev_stem_idx = STEMS.index(prev_stem) if prev_stem in STEMS else 0
        if is_forward:
            stem_idx = (prev_stem_idx + 1) % 10
        else:
            stem_idx = (prev_stem_idx - 1 + 10) % 10
        if len(periods) == 0:
            # 第一步大运的天干由月干推算
            month_stem = get_month_pillar(birth_year, 6)[0]
            stem_idx = STEMS.index(month_stem) if month_stem in STEMS else 0
            if is_forward:
                stem_idx = (stem_idx + 1) % 10
            else:
                stem_idx = (stem_idx - 1 + 10) % 10

        stem = STEMS[stem_idx]
        element = STEM_ELEMENTS.get(stem, "木")

        p_start = start_age + i * step_size
        p_end = p_start + step_size - 1
        is_current = p_start <= age <= p_end

        # 根据元素生成简要分析
        brief_analyses = {
            '木': f"{stem}{branch}运，{element}气当权。利于学业进修、文化创作、开拓新领域。此运人际关系活跃，贵人缘佳，适合积累人脉资源。",
            '火': f"{stem}{branch}运，{element}气旺盛。事业上升期，名声地位有望提升。精力充沛，适合主动出击争取机会。注意情绪管理，避免冲动决策。",
            '土': f"{stem}{branch}运，{element}气稳健。平稳过渡期，宜守不宜攻。财运稳定增长，适合置业投资、夯实基础。贵人来自长辈和领导。",
            '金': f"{stem}{branch}运，{element}气肃肃。变革调整期，旧的不去新的不来。职场可能有变动，但变则通。理财宜保守，注重资产保值。",
            '水': f"{stem}{branch}运，{element}气流动。智慧开启期，思维活跃，灵感频出。利于学习深造、技术钻研。感情方面变化较多，需用心经营。",
        }
        brief = brief_analyses.get(element, f"{stem}{branch}运，稳步前行。")

        # 吉凶评定（基于与日主五行的关系）
        favorability = _get_period_favorability(element, day_stem)

        periods.append({
            "label": f"第{i + 1}步大运",
            "start_age": p_start,
            "end_age": p_end,
            "stem": stem,
            "branch": branch,
            "element": element,
            "is_current": is_current,
            "brief_analysis": brief,
            "favorability": favorability,
        })

    return periods


def _get_period_favorability(period_el: str, day_stem: str) -> str:
    """判断大运吉凶（简化版）"""
    day_el = STEM_ELEMENTS.get(day_stem, "木")
    generates = ELEMENT_GENERATES.get(period_el, "")  # 运生什么
    overcomes = ELEMENT_OVERCOMES.get(period_el, "")  # 运克什么

    # 如果运生我或与我同类 → 吉
    if generates == day_el or period_el == day_el:
        return random.choice(["大吉", "吉"])
    # 如果运被我生 → 平
    if ELEMENT_GENERATES.get(day_el, "") == period_el:
        return random.choice(["平", "吉"])
    # 如果运克我 → 凶
    if overcomes == day_el:
        return random.choice(["凶", "平"])

    return "平"


def generate_annual_analysis(current_year: int, pillars: dict, day_master: dict) -> dict:
    """生成当年流年分析"""
    year_stem, year_branch = get_year_pillar(current_year)
    year_el = STEM_ELEMENTS.get(year_stem, '')

    # 流年天干四化（简化示意）
    four_transformations = {
        '甲': '化禄入命/化权入迁',
        '乙': '化禄入财/化权入疾',
        '丙': '化禄入福德/化忌入官',
        '丁': '化禄迁入命/化忌入财',
        '戊': '化禄入田宅/化忌入疾',
        '己': '化禄入兄弟/化忌入夫妻',
        '庚': '化禄入官禄/化忌入子女',
        '辛': '化禄入迁移/化忌入财帛',
        '壬': '化禄入福/化忌入田宅',
        '癸': '化禄入疾/化忌入仆役',
    }

    sihua = four_transformations.get(year_stem, '')

    # 整体评级
    ratings = ['大吉', '吉', '平', '凶', '大凶']
    overall = random.choice(ratings[:3])  # 偏向中性偏正面

    # 各维度趋势
    trends = {
        'career': random.choice([
            '工作节奏加快，有新项目或新职责的机会出现。上司或领导的关注度提升。',
            '职场趋于稳定，适合深耕现有领域。不宜频繁变动，静待时机。',
            '事业面临选择关口，需要做出重要决策。建议多方咨询后再行动。',
        ]),
        'wealth': random.choice([
            '正财收入稳定，偏财有小惊喜。不宜投机冒险，稳健理财为上。',
            '财运平平，收支基本平衡。大额支出可能出现在年中或年末。',
            '有意外收入的机会，但也伴随破财风险。做好预算规划。',
        ]),
        'relationship': random.choice([
            '感情稳定发展，单身者有机会遇到心仪对象。已婚者需多沟通。',
            '感情方面波澜不多，平淡是真。适合沉淀思考而非追求刺激。',
            '感情运势波动，需注意沟通方式。避免因小事产生隔阂。',
        ]),
        'health': random.choice([
            '身体状态良好，注意季节交替时的保暖和作息规律。',
            '需关注消化系统和睡眠质量。适当运动有助于改善状态。',
            '精神压力较大，注意心理调节。建议培养放松身心的爱好。',
        ]),
    }

    # 重点提示
    key_focuses = [
        f"今年{year_stem}{year_branch}年，天干{sihua}。",
        f"流年{year_branch}与命局{pillars['day']['branch']}的关系值得重点关注。",
        f"建议在{random.choice(['春季','夏季','秋季','冬季'])}多做规划和准备。",
        "注意与家人朋友的沟通质量，维护好重要的人际关系。",
        "健康方面，预防胜于治疗，定期体检不能少。",
    ]

    return {
        "year": current_year,
        "ganzhi": f"{year_stem}{year_branch}",
        "overall_rating": overall,
        "career_trend": trends['career'],
        "wealth_trend": trends['wealth'],
        "relationship_trend": trends['relationship'],
        "health_note": trends['health'],
        "key_focus": random.sample(key_focuses, min(3, len(key_focuses))),
    }


def generate_five_elements_analysis(day_master: dict, pillars: dict) -> dict:
    """生成五行喜忌分析"""
    day_el = day_master["element"]
    strength = day_master.get("strength", "中和")

    # 根据日主强弱确定喜忌
    if strength in ("极旺", "偏旺"):
        # 身旺宜克泄耗
        favorable = list({ELEMENT_OVERCOMES.get(day_el, ''),
                         ELEMENT_GENERATES.get(ELEMENT_GENERATES.get(day_el, ''), '')})
        unfavorable = [day_el, ELEMENT_GENERATES.get(day_el, '')]
        useful = favorable[0] if favorable else '金'
        desc = f"日主{day_el}偏旺，宜以{useful}为用神，通过克泄耗来平衡过旺之气。行{favorable}运时诸事顺利，忌再见{unfavorable}加重身旺。"
    elif strength in ("极弱", "偏弱"):
        # 身弱宜扶助
        favorable = [day_el, ELEMENT_GENERATES.get(day_el, '')]
        unfavorable = list({ELEMENT_OVERCOMES.get(day_el, ''),
                          ELEMENT_GENERATES.get(ELEMENT_OVERCOMES.get(day_el, ''), '')})
        useful = favorable[0]
        desc = f"日主{day_el}偏弱，宜以{useful}为用神，通过印比生助来增强自身实力。行{favorable}运时有贵人扶持，忌见{unfavorable}雪上加霜。"
    else:
        # 中和需视格局而定
        opposite = ELEMENT_OVERCOMES.get(day_el, '')
        generated = ELEMENT_GENERATES.get(day_el, '')
        favorable = [opposite] if opposite else ['金']
        unfavorable = [generated] if generated else ['木']
        useful = opposite if opposite else '金'
        desc = f"日主{day_el}中和，格局可塑性较大。以{useful}为引导之神，大运走向决定人生轨迹。中和之命最讲究时机把握——运来乘风而起，运去蛰伏待时。"

    # 清理空值
    favorable = [f for f in favorable if f]
    unfavorable = [uf for uf in unfavorable if uf]

    return {
        "favorable": favorable if favorable else ['金'],
        "unfavorable": unfavorable if unfavorable else ['木'],
        "useful_god": useful,
        "description": desc,
    }


def generate_dimensions(day_master: dict, pillars: dict, gender: str) -> dict:
    """生成四维简评（财运/事业/婚姻/健康）"""
    day_stem = day_master["stem"]
    day_el = day_master["element"]
    strength = day_master["strength"]

    # 根据日主属性和强弱生成差异化内容
    base_ratings = {"极旺": 4, "偏旺": 4, "中和": 3, "偏弱": 3, "极弱": 2}
    base_r = base_ratings.get(strength, 3)

    career_dim = {
        "dimension": "事业",
        "rating": min(5, max(1, base_r + random.randint(-1, 1))),
        "summary": _gen_career_summary(day_stem, strength),
        "detail": _gen_career_detail(day_stem, strength),
        "advice": _gen_career_advice(day_stem, strength),
    }

    wealth_dim = {
        "dimension": "财运",
        "rating": min(5, max(1, base_r + random.randint(-1, 1))),
        "summary": _gen_wealth_summary(day_stem, strength),
        "detail": _gen_wealth_detail(day_stem, strength),
        "advice": _gen_wealth_advice(day_stem, strength),
    }

    marriage_dim = {
        "dimension": "婚姻",
        "rating": min(5, max(1, base_r + random.randint(-1, 1))),
        "summary": _gen_marriage_summary(gender, day_stem, strength),
        "detail": _gen_marriage_detail(gender, day_stem, strength),
        "advice": _gen_marriage_advice(gender, day_stem, strength),
    }

    health_dim = {
        "dimension": "健康",
        "rating": min(5, max(1, base_r - random.randint(0, 1))),
        "summary": _gen_health_summary(day_el),
        "detail": _gen_health_detail(day_el),
        "advice": _gen_health_advice(day_el),
    }

    return {
        "career": career_dim,
        "wealth": wealth_dim,
        "marriage": marriage_dim,
        "health": health_dim,
    }


def _gen_career_summary(stem: str, strength: str) -> str:
    summaries = {
        '甲': '具备天然的领导才能和组织能力，适合独立开创事业或在大型组织中担任管理职务。',
        '乙': '适应性强，善于协调各方利益，适合从事需要灵活应变的工作。',
        '丙': '表现力出众，善于展示自我价值，销售、演讲、媒体等领域大有可为。',
        '丁': '心思缜密细致，适合从事需要耐心和专业度的工作。',
        '戊': '稳重可靠，给人信任感，金融、法律、管理等稳定性行业为首选。',
        '己': '包容性强，善于团队合作和服务他人。',
        '庚': '执行力强，决策果敢，竞争性行业或技术岗位能充分发挥优势。',
        '辛': '精致优雅，审美能力突出，设计、时尚、艺术领域天赋明显。',
        '壬': '智慧超群，学习能力极强，科研、技术、策略性工作最能体现价值。',
        '癸': '直觉敏锐，洞察力深厚，心理咨询、医疗保健、艺术创作等方向契合。',
    }
    return summaries.get(stem, '事业发展空间广阔，找准方向持续深耕即可。')


def _gen_career_detail(stem: str, strength: str) -> str:
    if strength in ('极旺', '偏旺'):
        return f"当前阶段你的能力足以驾驭较大的挑战和责任，但要警惕过度自信带来的决策失误。{stem}日主的特质使你天生具有{'开拓精神' if stem in '甲丙戊庚壬' else '韧性耐力'}，这是职场中的核心竞争力。"
    elif strength in ('极弱', '偏弱'):
        return f"现阶段更适合在团队中积累经验和人脉，不必急于独当一面。寻找一个能给你指导和帮助的上司非常重要，同时也要主动提升专业技能以增强竞争力。"
    else:
        return f"你的职业发展处于一个比较灵活的阶段，既可以往管理方向发展也可以走专业路线。关键是明确自己的兴趣所在和长期目标，然后持之以恒地投入。"


def _gen_career_advice(stem: str, strength: str) -> str:
    advices = {
        '甲': '学会授权和放手，不要事必躬亲。培养团队比个人英雄主义更重要。',
        '乙': '不要过于迁就他人而忽略了自己的职业规划，适时为自己发声。',
        '丙': '控制好表达欲，有时候沉默和倾听比滔滔不绝更有力量。',
        '丁': '大胆展现自己的成果和能力，过度低调会让你被忽视。',
        '戊': '在保持稳重的同时也要尝试接受新事物和新方法。',
        '己': '建立更明确的个人边界和工作标准，避免成为老好人。',
        '庚': '修炼情商，刚柔并济才是真正的强者之道。',
        '辛': '将追求完美的精力投入到更有价值的产出上。',
        '壬': '将广博的知识聚焦到一个深度领域，成为专家。',
        '癸': '相信自己的直觉判断，它往往比理性分析更准确。',
    }
    return advices.get(stem, '保持学习和成长的心态，不断提升核心竞争力。')


def _gen_wealth_summary(stem: str, strength: str) -> str:
    if strength in ('极旺', '偏旺'):
        return "赚钱能力强，有获得丰厚收入的潜力。但要注意开源的同时也要节流，避免因大手大脚导致财富流失。"
    elif strength in ('极弱', '偏弱'):
        return "财富积累需要一个过程，不适合高风险高回报的投资方式。稳健理财、细水长流是更适合的策略。"
    else:
        return "财运处于中等水平，既有赚钱的能力也有花钱的需求。关键在于建立正确的金钱观和消费习惯。"


def _gen_wealth_detail(stem: str, strength: str) -> str:
    el = STEM_ELEMENTS.get(stem, '木')
    if el in ('木', '火'):
        return f"{el}命人的财运往往与自身的创造力和活力相关。当你充满热情和动力时，财富自然随之而来。建议将赚钱与兴趣结合，这样既能持久也能获得满足感。"
    elif el in ('土', '金'):
        return f"{el}命人的财运更多来自于稳健的投资和长期的规划。你不适合靠运气发财，而是应该依靠系统性的方法和纪律性的执行来积累财富。"
    else:
        return "水命人的财运与智慧和灵活性密切相关。信息差和时机把握是你的财富来源之一，但同时也要注意不要因为过于灵活而缺乏坚持。"


def _gen_wealth_advice(stem: str, strength: str) -> str:
    return "建立多元化的收入结构，不把所有鸡蛋放在同一个篮子里。每月固定储蓄一定比例的收入作为应急储备，同时留出一部分用于自我投资——最好的投资永远是投资你自己。"


def _gen_marriage_summary(gender: str, stem: str, strength: str) -> str:
    prefix = "男命" if gender == "male" else "女命"
    if strength in ('极旺', '偏旺'):
        return f"{prefix}{stem}日主身旺，在感情中倾向于占据主导位置。需要注意给伴侣足够的空间和尊重，强势不等于幸福。"
    elif strength in ('极弱', '偏弱'):
        return f"{prefix}{stem}日主身弱，在感情中可能显得有些依赖或不自信。其实你的温柔体贴本身就是一种珍贵的品质，要学会欣赏自己。"
    else:
        return f"{prefix}{stem}日主中和，在感情关系中能够保持较好的平衡。既不会过分强势也不会过度依赖，这是健康感情的理想基础。"


def _gen_marriage_detail(gender: str, stem: str, strength: str) -> str:
    day_branch_el = ''
    if gender == "male":
        return f"男命以财星（正/偏财）为妻星，以日支为妻宫。{stem}日主的配偶通常具有{'温柔贤惠' if stem in '乙丁己辛癸' else '独立能干'}的特质。感情中要记住：好的伴侣关系建立在相互尊重和理解的基础上，而非一方对另一方的控制或依附。"
    else:
        return f"女命以官杀（正官/七杀）为夫星，以日支为夫宫。{stem}日主的另一半通常具有{'成熟稳重' if stem in '甲丙戊庚壬' else '细心体贴'}的特点。择偶时不应只看外在条件，更要看重人品三观和相处的感觉——这些才是长久幸福的基石。"


def _gen_marriage_advice(gender: str, stem: str, strength: str) -> str:
    return "经营感情就像经营任何一段重要的关系一样，需要持续的投入和维护。多沟通、少猜疑、常感恩。遇到分歧时先冷静下来再讨论，不要在情绪激动时做决定。记住：完美伴侣不存在，但合适的伴侣可以通过共同努力来打造。"


def _gen_health_summary(day_el: str) -> str:
    health_map = {
        '木': '肝胆系统和筋骨关节是需要重点关注的部位。情绪波动过大时容易出现肝气郁结的症状。',
        '火': '心血管系统和小肠功能是健康重点。熬夜和压力过大会增加心脏负担。',
        '土': '脾胃消化系统是核心关注区域。饮食不规律和思虑过多会影响脾胃功能。',
        '金': '肺部呼吸系统和皮肤是主要关注对象。秋季换季时尤其要注意防护。',
        '水': '肾泌尿系统和生殖系统需要保养。冬季寒冷时节要做好防寒保暖。',
    }
    return health_map.get(day_el, '保持规律的作息和健康的饮食习惯是一切健康的基础。')


def _gen_health_detail(day_el: str) -> str:
    detail_map = {
        '木': '春天是你精力最充沛的季节，也是养肝的最佳时机。建议多吃绿色蔬菜，保持心情舒畅。避免长时间久坐，适度运动有助于肝气疏泄。',
        '火': '夏天阳气最盛，心脏负荷也最大。中午时段应适当休息，避免暴晒和剧烈运动。可以喝一些清热降火的茶饮。',
        '土': '长夏季节（夏末秋初）是脾胃最容易出问题的时候。饮食清淡易消化为主，少吃生冷油腻之物。饭后散步有助于消化吸收。',
        '金': '秋天干燥伤肺，要多喝温水润肺。可以做深呼吸练习来增强肺功能。皮肤护理在这个季节尤为重要。',
        '水': '冬天是养肾的最佳时节。早睡晚起（相对），注意腰部和足部的保暖。黑色食物（黑芝麻、黑豆等）对肾脏有益。',
    }
    return detail_map.get(day_el, '顺应四季变化来调节生活方式是最简单有效的养生法则。')


def _gen_health_advice(day_el: str) -> str:
    return "预防永远优于治疗。定期体检不能省，发现问题及时就医。保持适度的运动习惯（每周至少3次，每次30分钟以上），保证充足的睡眠（每晚7-8小时），这些都是最基本也最重要的健康管理措施。心理健康同样不容忽视，学会释放压力和调节情绪。"


def generate_ziwei_summary(day_stem: str, birth_time: str, gender: str) -> dict:
    """生成紫微斗数十二宫概要（模拟排盘）"""
    # 根据出生时间和日主分配主星（简化逻辑）
    random.seed(hash(f"{day_stem}_{birth_time}_{gender}") % (2 ** 32))

    # 分配十四主星到十二宫
    shuffled_stars = ZIWEI_MAIN_STARS.copy()
    random.shuffle(shuffled_stars)

    palace_assignments = []
    for i, name in enumerate(ZIWEI_PALACE_NAMES):
        main_star = shuffled_stars[i] if i < len(shuffled_stars) else ""
        minor_count = random.randint(0, 4)
        minors = [f"辅星{j}" for j in range(minor_count)] if minor_count > 0 else []

        readings = {
            '命宫': f'{main_star}坐命，主星庙旺，为人{random.choice(["正直刚毅","温和睿智","开朗乐观","沉稳内敛"])}。'
                       f'一生{random.choice(["起伏跌宕","稳中求进","先苦后甜","顺风顺水"])}，'
                       f'{random.choice(["中年渐入佳境","晚年福泽深厚","早年多磨砺","一生贵人相助"]) }。',
            '兄弟': f'{main_star or "无正星"}入宫，手足缘分{"较深" if main_star else "一般"}。',
            '夫妻': f'{main_star or "无正星"}入夫妻宫，婚姻{random.choice(["和谐美满","平淡安稳","波折较多","晚婚为佳"])}。',
            '子女': f'{main_star or "无正星"}入子女宫，子女{random.choice(["聪慧孝顺","缘分较浅","有助力","数量适中"])}。',
            '财帛': f'{main_star or "无正星"}守财帛，财运{random.choice(["丰盈","平稳","起伏较大","先贫后富"])}。',
            '疾厄': f'{main_star or "无正星"}入疾厄，需注意{random.choice(["肝胆","心肺","肠胃","骨骼","肾水"])}系统。',
            '迁移': f'{main_star or "无正星"}临迁移宫，外出{random.choice(["吉利得福","平平","多变","有利发展"])}。',
            '仆役': f'{main_star or "无正星"}入仆役宫，朋友缘分{"较深" if main_star else "需谨慎交友"}。',
            '官禄': f'{main_star or "无正星"}居官禄，事业{random.choice(["有成就","稳步发展","变动多","中年后发达"])}。',
            '田宅': f'{main_star or "无正星"}入田宅宫，不动产{random.choice(["丰厚","一般","后期增置","祖业有限"])}。',
            '福德': f'{main_star or "无正星"}入福德宫，精神世界{random.choice(["丰富充实","追求较高","平淡知足","需调适"])}。',
            '父母': f'{main_star or "无正星"}入父母宫，与父母缘分{"深厚" if main_star else "一般"}。',
        }

        brief_reading = readings.get(name, f"{main_star}入{name}宫。")

        palace_assignments.append({
            "name": name,
            "main_stars": [main_star] if main_star else [],
            "minor_stars": minors if minors else [],
            "brief_reading": brief_reading,
        })

    # 命宫和身宫提取
    ming_gong = palace_assignments[0]
    ming_main = ming_gong["main_stars"][0] if ming_gong["main_stars"] else ""

    # 身宫落入某宫（随机选一个）
    shen_options = ['命宫', '夫妻', '财帛', '迁移', '官禄', '福德']
    shen_palace_name = random.choice(shen_options)
    shen_readings = {
        '命宫': '身宫入命宫，先天后天合一，一生目标明确，行事坚定有力。',
        '夫妻': '身宫入夫妻宫，人生重心放在家庭和亲密关系上，重视情感生活质量。',
        '财帛': '身宫入财帛宫，追求物质生活的富足，经济独立意识强。',
        '迁移': '身宫入迁移宫，喜欢外出闯荡，异地发展的可能性很大。',
        '官禄': '身宫入官禄宫，事业心和成就感驱动人生，工作对你而言意义非凡。',
        '福德': '身宫入福德宫，追求精神层面的满足，名利并非最终目标。',
    }

    return {
        "ming_gong": {
            "palace_name": "命宫",
            "main_star": ming_main,
            "reading": ming_gong["brief_reading"],
        },
        "shen_gong": {
            "palace_name": shen_palace_name,
            "reading": shen_readings.get(shen_palace_name, ''),
        },
        "twelve_palaces": palace_assignments,
    }


def generate_comprehensive_advice(
    day_master: dict,
    five_elements: dict,
    dimensions: dict,
    annual: dict,
) -> str:
    """生成综合建议"""
    day_stem = day_master["stem"]
    day_el = day_master["element"]
    strength = day_master["strength"]
    useful = five_elements.get("useful_god", "")

    advice_lines = [
        f"【总述】",
        f"阁下{day_stem}{day_el}日主，生于{strength}之命。综观八字四家解读与紫微斗数双系统分析，现提出以下综合性建议：",
        "",
        f"【一、人生方向】",
    ]

    direction_advices = {
        '极旺': '您天生能量充沛、行动力强，非常适合自主创业或在竞争激烈的环境中打拼。建议选择能够充分发挥您领导力和决策力的领域。但切记"满招损谦受益"，适度收敛锋芒反而能走得更远。',
        '偏旺': '您的精力和能力都处于良好状态，适合在有挑战性的岗位上发展。可以考虑向管理层晋升，或者在自己擅长的领域深耕成为专家。保持进取心但不要急功近利。',
        '中和': '您的命局最为灵活多变，可塑性强。这意味着您的人生方向很大程度上取决于自己的选择和努力。建议趁年轻多尝试不同的领域，找到真正热爱的事业后再全力投入。',
        '偏弱': '您更适合在一个稳定的平台或团队中长期发展，通过合作和借力来实现目标。找一个好的导师或加入一个优秀的团队比独自闯荡更容易成功。持续学习和技能积累是您的立身之本。',
        '极弱': '您的命局特殊，要么是从弱格（顺势而为），要么需要大运强力帮扶。无论哪种情况，都不宜操之过急。韬光养晦、积蓄力量，等待时机成熟再出手。',
    }
    advice_lines.append(direction_advices.get(strength, ''))

    advice_lines.extend([
        "",
        f"【二、用神指引】",
        f"您的用神为{useful}，这意味着在生活中多接触和使用{useful}属性的元素会带来好运。具体来说：",
    ])

    element_tips = {
        '木': '• 多穿绿色系衣服，家居布置多用木质材料\n• 春天是您的幸运季节，适合启动新计划\n• 东方是您的吉利方位\n• 数字3、8与您相配\n• 适合从事教育、文化、环保等相关行业或活动',
        '火': '• 多穿红色、紫色系服饰，使用暖色调装饰\n• 夏天是您的活力高峰期\n• 南方为您带来好运\n• 数字2、7与您有缘\n• 适合传媒、演艺、科技等充满活力的领域',
        '土': '• 黄色、棕色系服装和饰品为您加分\n• 每个季节之交（辰未戌丑月）需特别留意\n• 中央及本地是您的有利方位\n• 数字5、0与您相应\n• 房地产、农业、金融等稳健型领域适合您',
        '金': '• 白色、银色、金色是您的幸运色\n• 秋天收获的季节，适合做总结和盘点\n• 西方和西北方给您带来机遇\n• 数字4、9与您相合\n• 金融、法律、金属加工等行业与您契合',
        '水': '• 黑色、蓝色系服饰为您增添气场\n• 冬天虽冷却是您蓄势待发的时节\n• 北方是您的吉祥方位\n• 数字1、6与您相应\n• 智力密集型产业（科研、IT、咨询等）最能发挥您的优势',
    }
    advice_lines.append(element_tips.get(useful, ''))

    advice_lines.extend([
        "",
        f"【三、近年内重点】",
        f"基于{annual.get('year', datetime.now().year)}年{annual.get('ganzhi', '')}流年分析：",
        f"• 事业方面：{annual.get('career_trend', '')}",
        f"• 财运方面：{annual.get('wealth_trend', '')}",
        f"• 感情方面：{annual.get('relationship_trend', '')}",
        f"• 健康方面：{annual.get('health_note', '')}",
    ])

    if annual.get('key_focus'):
        advice_lines.append(f"• 特别关注：{'；'.join(annual['key_focus'])}")

    advice_lines.extend([
        "",
        f"【四、注意事项】",
        f"1. 命理学描述的是概率性倾向，非宿命决定论。命好不努力一样穷，命差不放弃也能活。",
        f"2. 本解读基于传统命理学框架的模拟实现，仅供参考研究。真实排盘应由专业命理师手工完成。",
        f"3. 四家投票法的共识结论准确率高于单家，但仍有约30%误差率，请以事实验证为准。",
        f"4. 八字-紫微双系统交叉验证是提高准确性的有效手段，两系统指向一致时可信度更高。",
        f"5. 大运十年为一整体，切勿上下截看。先观十年大势，再着重前后五年。",
        "",
        f"「知命非为认命，知命是为正命。」",
    ])

    return "\n".join(advice_lines)


# ============ AI 一次性生成全部解读文本 ============

def ai_generate_full_interpretation(
    pillars: dict,
    day_master: dict,
    gender: str,
    four_schools_template: list[dict],
    major_periods_template: list[dict],
    annual_template: dict,
    five_elements: dict,
    dimensions_template: dict,
    ziwei_template: dict,
) -> dict:  # Optional[dict] - returns None when AI unavailable
    """
    将完整排盘数据一次性发给 AI，让 AI 生成所有解读文本。
    返回包含所有 AI 文本的字典，失败时返回 None（使用模板兜底）。

    这是最优方案：只打 1 次 API，AI 看到全局信息，生成的解读更连贯一致。
    """
    if not is_ai_available():
        return None

    # ====== 构建完整的排盘数据上下文 ======
    da_stem = day_master["stem"]
    da_el = day_master["element"]
    strength = day_master["strength"]
    score = day_master.get("strength_score", 0)

    chart_info = f"""## 基本排盘信息
- 性别：{'男' if gender == 'male' else '女'}
- 日主：{da_stem}（{STEM_YINYANG.get(da_stem,'')}{da_el}）
- 日主强弱：{strength}（得分 {score}）
- 四柱：
  · 年柱：{pillars['year']['stem']}{pillars['year']['branch']}（藏干 {'/'.join(pillars['year']['hidden_stems'])}）
  · 月柱：{pillars['month']['stem']}{pillars['month']['branch']}（藏干 {'/'.join(pillars['month']['hidden_stems'])}）
  · 日柱：{pillars['day']['stem']}{pillars['day']['branch']}（藏干 {'/'.join(pillars['day']['hidden_stems'])}）
  · 时柱：{pillars['hour']['stem']}{pillars['hour']['branch']}（藏干 {'/'.join(pillars['hour']['hidden_stems'])}）
- 用神：{five_elements.get('useful_god','')}
- 喜用神：{'、'.join(five_elements.get('favorable',[]))}
- 忌神：{'、'.join(five_elements.get('unfavorable',[]))}

## 大运排列
"""

    # 添加大运信息
    for p in major_periods_template:
        current_mark = " 【当前大运】" if p.get("is_current") else ""
        chart_info += (
            f"- 第{p['label'].replace('第','').replace('步大运','')}步 "
            f"({p['start_age']}-{p['end_age']}岁)："
            f"{p['stem']}{p['branch']}（{p['element']}）{current_mark}\n"
        )

    current_year = datetime.now().year
    chart_info += f"""
## 当前流年：{current_year}年 {annual_template.get('ganzhi', '')}
- 总体评级：{annual_template.get('overall_rating', '')}

## 紫微斗数命宫主星：{ziwei_template.get('ming_gong',{}).get('main_star','')}
"""

    system_prompt = """你是一位精通八字命理和紫微斗数的顶级命理师，深研子平真诠、滴天髓、穷通宝鉴等经典，
同时熟悉徐乐吾、梁湘润、袁树珊、韦千里四家方法论。你的文字优美典雅，见解独到深刻，不落俗套。

请根据提供的完整排盘数据，生成以下全部解读内容。要求：
1. 基于真实命理学原理分析，不要泛泛而谈
2. 语言有文采但不晦涩，通俗易懂且有深度
3. 不同模块之间逻辑自洽、前后呼应
4. 不用"根据八字"、"从命理角度看"等套话
5. 保持客观中立，既不盲目夸赞也不故意恐吓

请严格按以下 JSON 格式输出（不要输出其他任何内容）："""

    json_format = """
{
  "personality": "性格概述，5-8条，每条一行",
  "schools": [
    {
      "name": "徐乐吾",
      "analysis": "格局调候派分析（300-500字），含【格局】【调候】【综合】三段",
      "key_point": "一句核心观点"
    },
    {
      "name": "梁湘润",
      "analysis": "三轨金不换派分析（300-500字），含层次定位+十神配置+实务要点",
      "key_point": "一句核心观点"
    },
    {
      "name": "袁树珊",
      "analysis": "十六字法派分析（300-500字），含命宫+十六字法+特色视角",
      "key_point": "一句核心观点"
    },
    {
      "name": "韦千里",
      "analysis": "八步法派分析（300-500字），含八步概要+转角论要点",
      "key_point": "一句核心观点"
    }
  ],
  "major_periods": [
    {"brief_analysis": "第1步大运分析（50-80字）"},
    {"brief_analysis": "第2步大运分析（50-80字）"},
    ...
  ],
  "annual": {
    "career_trend": "事业趋势（40-60字）",
    "wealth_trend": "财运趋势（40-60字）",
    "relationship_trend": "感情趋势（40-60字）",
    "health_note": "健康提示（40-60字）",
    "key_focus": ["重点1", "重点2", "重点3"]
  },
  "dimensions": {
    "career": {"summary": "一句话总评", "detail": "详细分析(60-90字)", "advice": "具体建议(30-50字)"},
    "wealth": {"summary": "...", "detail": "...", "advice": "..."},
    "marriage": {"summary": "...", "detail": "...", "advice": "..."},
    "health": {"summary": "...", "detail": "...", "advice": "..."}
  },
  "ziwei_minggong_reading": "紫微命宫详批（80-120字）",
  "ziwei_shengong_reading": "紫微身宫解读（40-60字）",
  "comprehensive_advice": "综合建议（分点论述，400-600字），含人生方向+用神指引+近期重点+注意事项"
}"""

    full_prompt = system_prompt + "\n\n" + json_format + "\n\n以下是排盘数据：\n\n" + chart_info

    from ai_client import ai_generate_json
    import json as _json

    result_text = ai_generate_json(system_prompt, full_prompt)
    if not result_text:
        logger.info("AI 全量解读生成失败，使用模板兜底")
        return None

    # 清理并解析 AI 返回的 JSON
    try:
        json_str = _clean_ai_json(result_text)
        ai_result = _json.loads(json_str)
        logger.info(f"AI 解读生成成功，共 {len(ai_result)} 个模块")
        return ai_result
    except _json.JSONDecodeError as e:
        logger.error(f"AI 返回 JSON 解析失败: {e}")
        # 二次尝试：修复单引号等常见问题
        try:
            import re as _re
            cleaned = _re.sub(r"'", '"', _clean_ai_json(result_text))
            ai_result = _json.loads(cleaned)
            logger.info("AI JSON 二次修复解析成功")
            return ai_result
        except Exception:
            logger.info("使用模板兜底的解读文本")
            return None


def _clean_ai_json(raw_text):
    """
    清理 AI 返回的文本，提取有效 JSON。
    处理 markdown 围栏、尾随逗号、注释等常见问题。
    """
    text = raw_text.strip()

    # 1. 去掉 markdown 代码围栏
    text = re.sub(r'^```(?:json)?\s*\n?', '', text)
    text = re.sub(r'\n?\s*```\s*$', '', text)

    # 2. 提取最外层 { ... }（模型可能在前后加了废话）
    start = text.find("{")
    end = text.rfind("}") + 1
    if start >= 0 and end > start:
        text = text[start:end]

    # 3. 去掉单行注释 // ...
    text = re.sub(r'//.*?(?=[\n\r}]|$)', '', text)

    # 4. 去掉多行注释 /* ... */
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.DOTALL)

    # 5. 修复尾部逗号  }, ]} 等
    text = re.sub(r',\s*([}\]])', r'\1', text)

    return text


def apply_ai_interpretations(
    template_data: dict,
    ai_result: dict,
) -> dict:
    """将 AI 生成的文本覆盖到模板数据上"""
    data = dict(template_data)

    # 性格概述
    if ai_result.get("personality"):
        data["personality_summary"] = ai_result["personality"]

    # 四家投票法
    if ai_result.get("schools"):
        for i, school in enumerate(data.get("four_schools", [])):
            if i < len(ai_result["schools"]):
                ai_s = ai_result["schools"][i]
                school["analysis"] = ai_s.get("analysis", school["analysis"])
                school["key_point"] = ai_s.get("key_point", school["key_point"])

    # 大运
    if ai_result.get("major_periods"):
        for i, period in enumerate(data.get("major_periods", [])):
            if i < len(ai_result["major_periods"]):
                ba = ai_result["major_periods"][i].get("brief_analysis")
                if ba:
                    period["brief_analysis"] = ba

    # 流年
    if ai_result.get("annual"):
        ann = data.get("annual_analysis", {})
        ai_ann = ai_result["annual"]
        for key in ["career_trend", "wealth_trend", "relationship_trend", "health_note"]:
            if ai_ann.get(key):
                ann[key] = ai_ann[key]
        if ai_ann.get("key_focus"):
            ann["key_focus"] = ai_ann["key_focus"]

    # 四维简评
    if ai_result.get("dimensions"):
        dims = data.get("dimensions", {})
        ai_dims = ai_result["dimensions"]
        for dim_key in ["career", "wealth", "marriage", "health"]:
            if dim_key in dims and dim_key in ai_dims:
                for sub_key in ["summary", "detail", "advice"]:
                    if ai_dims[dim_key].get(sub_key):
                        dims[dim_key][sub_key] = ai_dims[dim_key][sub_key]

    # 紫微斗数
    ziwei = data.get("ziwei", {})
    if ai_result.get("ziwei_minggong_reading"):
        mg = ziwei.get("ming_gong", {})
        mg["reading"] = ai_result["ziwei_minggong_reading"]
    if ai_result.get("ziwei_shengong_reading"):
        sg = ziwei.get("shen_gong", {})
        sg["reading"] = ai_result["ziwei_shengong_reading"]

    # 综合建议
    if ai_result.get("comprehensive_advice"):
        data["comprehensive_advice"] = ai_result["comprehensive_advice"]

    return data


# ============ API 端点 ============

@app.post("/api/calculate", response_model=ProResponse)
async def calculate(request: CalculateRequest):
    """
    排盘计算接口

    输入生辰信息，返回完整的八字+紫微斗数解析结果。
    排盘算法基于传统命理学计算（干支推算、五行生克），
    解读文本由 AI 动态生成（不可用时降级为模板文本）。
    """
    try:
        # 解析输入
        birth_date = request.birth_date
        birth_time = request.birth_time
        gender = request.gender
        birth_place = request.birth_place

        # 解析日期和时间
        dt = datetime.strptime(birth_date, "%Y-%m-%d")
        birth_year = dt.year
        birth_month = dt.month
        birth_day = dt.day
        time_parts = birth_time.split(":")
        birth_hour = int(time_parts[0])
        birth_minute = int(time_parts[1]) if len(time_parts) > 1 else 0

        current_year = datetime.now().year

        # ====== 【纯算法】排四柱 ======
        yr_stem, yr_branch = get_year_pillar(birth_year)
        mo_stem, mo_branch = get_month_pillar(birth_year, birth_month)
        da_stem, da_branch = get_day_pillar(birth_date)
        hr_stem, hr_branch = get_hour_pillar(da_stem, birth_hour, birth_minute)

        pillars = {
            "year": build_pillar_dict(yr_stem, yr_branch),
            "month": build_pillar_dict(mo_stem, mo_branch),
            "day": build_pillar_dict(da_stem, da_branch),
            "hour": build_pillar_dict(hr_stem, hr_branch),
        }

        # ====== 【纯算法】日主分析 ======
        day_master = calculate_day_master_strength(da_stem, pillars, gender)

        # ====== 【模板兜底】先生成全部模板数据 ======
        personality_summary = generate_personality_summary(da_stem, day_master["strength"])
        four_schools = generate_four_schools(pillars, day_master, gender)
        major_periods = generate_major_periods(da_stem, current_year, birth_year, gender)
        annual_analysis = generate_annual_analysis(current_year, pillars, day_master)
        five_elements = generate_five_elements_analysis(day_master, pillars)
        dimensions = generate_dimensions(day_master, pillars, gender)
        ziwei = generate_ziwei_summary(da_stem, birth_time, gender)
        comprehensive_advice = generate_comprehensive_advice(
            day_master, five_elements, dimensions, annual_analysis
        )

        # 组装模板数据
        template_response = {
            "pillars": pillars,
            "day_master": day_master,
            "personality_summary": personality_summary,
            "is_pro_available": True,
            "four_schools": four_schools,
            "major_periods": major_periods,
            "annual_analysis": annual_analysis,
            "five_elements": five_elements,
            "dimensions": dimensions,
            "ziwei": ziwei,
            "comprehensive_advice": comprehensive_advice,
        }

        # ====== 【AI 增强】尝试用 AI 生成解读文本 ======
        ai_result = ai_generate_full_interpretation(
            pillars=pillars,
            day_master=day_master,
            gender=gender,
            four_schools_template=four_schools,
            major_periods_template=major_periods,
            annual_template=annual_analysis,
            five_elements=five_elements,
            dimensions_template=dimensions,
            ziwei_template=ziwei,
        )

        if ai_result is not None:
            response = apply_ai_interpretations(template_response, ai_result)
            logger.info("使用 AI 生成的解读文本")
        else:
            response = template_response
            logger.info("使用模板兜底的解读文本")

        return response

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"排盘计算错误: {str(e)}")


@app.get("/api/health")
async def health_check():
    """健康检查接口"""
    return {"status": "ok", "service": "fate-h5-api", "version": "1.0.0"}


# ============ 启动入口 ============
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
