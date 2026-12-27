import en from './health-locales/en';
import es from './health-locales/es';
import fr from './health-locales/fr';
import ptBR from './health-locales/ptBR';
import de from './health-locales/de';
import hi from './health-locales/hi';
import te from './health-locales/te';
import ja from './health-locales/ja';
import ar from './health-locales/ar';

export const languages = [
  ['en','English'], ['es','Español'], ['fr','Français'], ['pt-BR','Português'], ['de','Deutsch'],
  ['hi','हिन्दी'], ['te','తెలుగు'], ['ja','日本語'], ['ar','العربية'],
] as const;

const packs: (typeof en)[] = [en, es, fr, ptBR, de, hi, te, ja, ar];
export type Translate = (key: keyof typeof en) => string;
export const translator = (index: number): Translate => key => packs[index][key] || en[key];
