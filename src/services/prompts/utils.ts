// Prompt工具函数
import i18n from '../../i18n'

/**
 * 支持的输出语言类型定义
 */
export type SupportedLanguage =
  | 'en'
  | 'zh'
  | 'zh-TW'
  | 'ja'
  | 'fr'
  | 'de'
  | 'es'
  | 'ru'
  | 'ko'

/**
 * 输出语言设置（auto 表示跟随当前界面语言）
 */
export type OutputLanguageSetting = 'auto' | SupportedLanguage

const SUPPORTED_LANGUAGES: ReadonlySet<SupportedLanguage> = new Set([
  'en',
  'zh',
  'zh-TW',
  'ja',
  'fr',
  'de',
  'es',
  'ru',
  'ko',
])

/**
 * 将界面语言代码归一化为 SupportedLanguage
 */
export const normalizeLanguage = (lang?: string): SupportedLanguage => {
  if (!lang) return 'en'
  const lower = lang.toLowerCase()
  if (
    lower === 'zh-tw' ||
    lower === 'zh-hk' ||
    lower === 'zh-mo' ||
    lower.startsWith('zh-hant')
  ) {
    return 'zh-TW'
  }
  if (lower.startsWith('zh')) {
    return 'zh'
  }
  const shortLang = lower.split('-')[0] as SupportedLanguage
  return SUPPORTED_LANGUAGES.has(shortLang) ? shortLang : 'en'
}

/**
 * 解析最终输出语言（当设置为 auto 时跟随当前界面语言）
 */
export const resolveOutputLanguage = (
  language: OutputLanguageSetting = 'en',
  interfaceLanguage?: string
): SupportedLanguage => {
  if (language === 'auto') {
    return normalizeLanguage(interfaceLanguage ?? i18n.language)
  }
  return language
}

/**
 * 获取语言指令
 * @param language 输出语言
 * @param interfaceLanguage 可选的界面语言覆盖值（用于 auto 模式）
 * @returns 对应语言的指令文本
 */
export const getLanguageInstruction = (
  language: OutputLanguageSetting = 'en',
  interfaceLanguage?: string
): string => {
  const languageNames: Record<SupportedLanguage, string> = {
    zh: 'Simplified Chinese (简体中文)',
    'zh-TW': 'Traditional Chinese (繁體中文)',
    en: 'English',
    ja: 'Japanese',
    fr: 'French',
    de: 'German',
    es: 'Spanish',
    ru: 'Russian',
    ko: 'Korean',
  }

  const resolved = resolveOutputLanguage(language, interfaceLanguage)
  const targetName = languageNames[resolved] || languageNames.en

  return `[Important Language Requirement]
You must reply and generate all content strictly in [${targetName}].
Please strictly adhere to the following rules:
1. All summary text, section/paragraph titles, mindmap node topics (Topic), connection labels (Label), relationship analyses, character relationships, etc., must be outputted entirely in [${targetName}].
2. Even if the original book/chapter content is in another language, you must translate it and summarize/generate content in [${targetName}].
3. Translate any hardcoded structural terms in the prompt into the corresponding [${targetName}] (e.g., translate structural node names like "金句" or "核心" to the corresponding target language terms; do not keep any Chinese structural terms in the output).`
}
