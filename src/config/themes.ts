export interface ThemeDefinition {
  id: string;
  name: string;
  label: string;
  description: string;
  /** Preview swatch colors for light and dark modes: [background, primary, accent] */
  swatches: {
    light: [string, string, string];
    dark: [string, string, string];
  };
  /** Optional tweakcn registry source for reference */
  sourceUrl?: string;
}

export const DEFAULT_COLOR_THEME = 'vercel';
export const DEFAULT_COLOR_MODE = 'system';

/**
 * Extensible theme registry.
 * To add a new tweakcn / shadcn theme later:
 * 1. Create `src/styles/themes/<id>.css` scoping `:root[data-color-theme="<id>"]` and `.dark`
 * 2. Import it in `src/styles/global.css`
 * 3. Add an entry here.
 */
export const THEMES: ThemeDefinition[] = [
  {
    id: 'vercel',
    name: 'Vercel',
    label: '极简黑白',
    description: '高对比度的纯粹黑白几何质感',
    swatches: {
      light: ['#fcfcfc', '#000000', '#f0f0f0'],
      dark: ['#000000', '#ffffff', '#3d3d3d'],
    },
    sourceUrl: 'https://tweakcn.com/r/themes/vercel.json',
  },
  {
    id: 'sunset-horizon',
    name: 'Sunset Horizon',
    label: '落日地平线',
    description: '暖杏日落与温润陶土色调',
    swatches: {
      light: ['#fcf8f4', '#e06c48', '#e5b878'],
      dark: ['#2a1f24', '#e06c48', '#e5b878'],
    },
    sourceUrl: 'https://tweakcn.com/r/themes/sunset-horizon.json',
  },
  {
    id: 'supabase',
    name: 'Supabase',
    label: '翠微极客',
    description: '通透中性灰底配以生机翠绿',
    swatches: {
      light: ['#fcfcfc', '#3ecf8e', '#efefef'],
      dark: ['#171717', '#2b7a58', '#333333'],
    },
    sourceUrl: 'https://tweakcn.com/r/themes/supabase.json',
  },
  {
    id: 'zen',
    name: 'Zen Inspired',
    label: '禅意素笺',
    description: '温和纸感米灰与沉静墨色',
    swatches: {
      light: ['#ece6d8', '#333333', '#ebe7d9'],
      dark: ['#191919', '#d6d4c7', '#383838'],
    },
    sourceUrl: 'https://tweakcn.com/r/themes/cmlm03etv000204lh15608kec',
  },
];
