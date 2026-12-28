import type { Lang } from './types';
export const LANGS: { code: Lang; label: string; speaker: string }[] = [
  { code: 'hi-IN', label: 'हिन्दी', speaker: 'simran_hi_news' },
  { code: 'en-IN', label: 'English', speaker: 'simran_en_customer' },
  { code: 'bn-IN', label: 'বাংলা', speaker: 'arnab_bn_conversation' },
  { code: 'gu-IN', label: 'ગુજરાતી', speaker: 'pooja_gu_customer' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ', speaker: 'chaitra_kn_narration' },
  { code: 'ml-IN', label: 'മലയാളം', speaker: 'anagha_ml_companion' },
  { code: 'mr-IN', label: 'मराठी', speaker: 'neha_mr_narration' },
  { code: 'od-IN', label: 'ଓଡ଼ିଆ', speaker: 'ashis_or_customer' },
  { code: 'pa-IN', label: 'ਪੰਜਾਬੀ', speaker: 'harpreet_pa_narration' },
  { code: 'ta-IN', label: 'தமிழ்', speaker: 'nila_ta_customer' },
  { code: 'te-IN', label: 'తెలుగు', speaker: 'kavitha_te_conversation' },
];
export const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.code === v);
