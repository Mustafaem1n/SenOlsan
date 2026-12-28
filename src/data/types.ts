/** Kamera: sahnede bakılan nokta (0-390, 0-460) ve yakınlaştırma. */
export type Camera = [x: number, y: number, zoom: number];

export type Beat = { h: string; t: string; c: Camera };

export type Option = {
  /** Kısa karar */
  t: string;
  /** Kararın gerekçesi */
  w: string;
  /** Perde açılınca bu karara verilen karşılık */
  e: string;
};

export type Story = {
  id: string;
  year: number;
  place: string;
  /** Yol haritasında ve kapakta görünen, ismi ele vermeyen başlık */
  title: string;
  hook: string;
  bg: string;
  ink: string;
  accent: string;
  /** Sahneye girmeden önce okunan rol kartı */
  role: string;
  goal: string;
  know: string;
  beats: [Beat, Beat, Beat];
  q: string;
  options: [Option, Option, Option];
  /** Gerçekte seçilen seçenek */
  real: 0 | 1 | 2;
  you: string;
  person: string;
  happened: string;
  after: [when: string, what: string][];
  lesson: string;
  lessonText: string;
  ask: string;
  sure: string;
  sources: [name: string, url: string][];
};

export type Chapter = {
  id: string;
  name: string;
  line: string;
  color: string;
  stories: Story[];
};
