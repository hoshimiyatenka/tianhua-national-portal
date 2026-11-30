export type ColorFamily = {
  id: string;
  name: string;
};

export type TraditionalColor = {
  id: string;
  name: string;
  pinyin: string;
  hex: string;
  family: string;
};

export type ColorRegistry = {
  schemaVersion: number;
  title: string;
  updatedAt: string;
  source?: {
    name: string;
    url: string;
    note: string;
  };
  families: ColorFamily[];
  colors: TraditionalColor[];
};

declare global {
  interface Window {
    PORTAL_COLORS_DATA?: ColorRegistry;
  }
}
