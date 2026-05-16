"""
腾讯云 TokenHub AI 客户端
兼容 OpenAI 协议，用于动态生成命理解读文本
"""

import os
import logging
from typing import Optional
from openai import OpenAI

logger = logging.getLogger(__name__)

# ============ 配置 ============
TOKENHUB_API_KEY = os.getenv("TOKENHUB_API_KEY", "")
TOKENHUB_BASE_URL = os.getenv(
    "TOKENHUB_BASE_URL",
    "https://tokenhub.tencentmaas.com/v1"
)
AI_MODEL = os.getenv("AI_MODEL", "deepseek-v4-flash")

# 全局客户端（延迟初始化）
_client = None  # type: Optional[OpenAI]


def get_client():  # -> Optional[OpenAI]
    """获取 OpenAI 客户端，未配置 API Key 时返回 None"""
    global _client
    if not TOKENHUB_API_KEY:
        return None
    if _client is None:
        _client = OpenAI(
            api_key=TOKENHUB_API_KEY,
            base_url=TOKENHUB_BASE_URL,
            timeout=30.0,
            max_retries=2,
        )
    return _client


def is_ai_available() -> bool:
    """检查 AI 服务是否可用"""
    return bool(TOKENHUB_API_KEY)


def ai_generate(
    system_prompt,
    user_prompt,
    max_tokens=2000,
    temperature=0.8,
):  # -> Optional[str]
    """
    调用 AI 生成文本

    Args:
        system_prompt: 系统提示词（角色设定）
        user_prompt: 用户提示词（具体任务）
        max_tokens: 最大生成 token 数
        temperature: 温度参数

    Returns:
        生成的文本，失败时返回 None（调用方应使用模板兜底）
    """
    client = get_client()
    if client is None:
        logger.warning("TokenHub API Key 未配置，跳过 AI 调用")
        return None

    try:
        response = client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )
        text = response.choices[0].message.content or ""
        # 记录 token 用量
        usage = response.usage
        if usage:
            logger.info(
                f"AI 生成完成: model={AI_MODEL}, "
                f"prompt_tokens={usage.prompt_tokens}, "
                f"completion_tokens={usage.completion_tokens}"
            )
        return text.strip()
    except Exception as e:
        logger.error(f"AI 调用失败: {e}")
        return None


def ai_generate_json(
    system_prompt: str,
    user_prompt: str,
    max_tokens=4000,
) -> Optional[str]:
    """
    调用 AI 生成 JSON 格式文本（使用 JSON Mode 强制输出合法 JSON）

    通过 response_format={"type": "json_object"} 让模型只返回有效 JSON，
    大幅降低解析失败率。

    Args:
        system_prompt: 系统提示词
        user_prompt: 用户提示词
        max_tokens: 最大生成 token 数

    Returns:
        AI 生成的 JSON 字符串，失败时返回 None
    """
    client = get_client()
    if client is None:
        logger.warning("TokenHub API Key 未配置，跳过 AI 调用")
        return None

    try:
        response = client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.7,  # JSON 输出温度稍低，提高稳定性
            max_tokens=max_tokens,
            response_format={"type": "json_object"},
            timeout=60.0,  # 复杂 JSON 生成需要更长时间
        )
        text = response.choices[0].message.content or ""
        usage = response.usage
        if usage:
            logger.info(
                f"AI JSON 生成完成: model={AI_MODEL}, "
                f"prompt_tokens={usage.prompt_tokens}, "
                f"completion_tokens={usage.completion_tokens}"
            )
        return text.strip()
    except Exception as e:
        logger.error(f"AI JSON 调用失败: {e}")
        return None


def ai_generate_structured(
    system_prompt: str,
    user_prompt: str,
    fallback: str
) -> str:
    """
    带兜底的 AI 文本生成

    Args:
        system_prompt: 系统提示词
        user_prompt: 用户提示词
        fallback: AI 失败时的兜底文本

    Returns:
        AI 生成的文本或兜底文本
    """
    result = ai_generate(system_prompt, user_prompt)
    if result and len(result) > 20:
        return result
    logger.info("使用模板兜底")
    return fallback
