/**
 * Sahneler 390 x 460 birimlik bir kâğıt tiyatro. Her katman ayrı bir SVG parçası,
 * kenarlardan 60 birim taşar ki kamera kayınca boşluk görünmesin.
 */
export const STAGE_W = 390;
export const STAGE_H = 460;
export const BLEED = 60;

export type Motion = {
  /** bob: suda salınım, sway: nokta etrafında sallanma, drift: yavaş gidip gelme,
   *  pulse: nefes alma, blink: yanıp sönme, spin: dönme */
  k: 'bob' | 'sway' | 'drift' | 'pulse' | 'blink' | 'spin';
  /** Dönme ya da büyüme merkezi */
  o?: [number, number];
  /** Genlik: birim ya da derece */
  a?: number;
  /** Bir turun süresi, saniye */
  t?: number;
};

export type Layer = {
  /** Derinlik: 0 uzak, 1 yakın */
  d: number;
  m?: Motion;
  s: string;
};

export type Fx = 'snow' | 'stars' | 'rain' | 'dust' | 'sparks' | 'birds' | 'smoke';

export type Scene = { layers: Layer[]; fx?: Fx; fxColor?: string };

export const L = (d: number, s: string, m?: Motion): Layer => ({ d, s, m });

export const grad = (id: string, a: string, b: string, horizontal = false) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;

export const sky = (id: string, a: string, b: string) =>
  `${grad(id, a, b)}<rect x="-60" y="-60" width="510" height="580" fill="url(#${id})"/>`;

export const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${r ? ` rx="${r}"` : ''}/>`;

export const circ = (x: number, y: number, r: number, fill: string, extra = '') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;

export const path = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;

export const line = (d: string, stroke: string, w: number, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

type PersonOptions = {
  coat: string;
  skin?: string;
  hair?: string;
  legs?: string;
  hat?: string;
  /** Kol: ellerin gittiği nokta, kişinin kendi ölçeğinde */
  arm?: [number, number];
  dress?: boolean;
  bun?: boolean;
  beard?: string;
};

/** Yüzsüz, kâğıttan kesilmiş gibi bir insan. (x, y) ayakların ortası, s = 1 iken boyu 150. */
export function person(x: number, y: number, s: number, p: PersonOptions) {
  const skin = p.skin ?? '#E3A982';
  const hair = p.hair ?? '#3A2418';
  const legs = p.legs ?? '#22242C';
  const body = p.dress
    ? `<path d="M-17-106Q0-116 17-106L21-62 34 0H-34L-21-62Z" fill="${p.coat}"/><path d="M4-111Q12-110 17-106L21-62 34 0H8Z" fill="#000" opacity=".14"/>`
    : `<path d="M-15-60H-1V0H-17ZM1-60H15L17 0H1Z" fill="${legs}"/><path d="M-20-100Q0-116 20-100L23-50Q0-44-23-50Z" fill="${p.coat}"/><path d="M4-108Q14-107 20-100L23-50Q14-47 6-47Z" fill="#000" opacity=".14"/>`;
  const arm = p.arm
    ? `<path d="M10-94L${p.arm[0]} ${p.arm[1]}" stroke="${p.coat}" stroke-width="11" stroke-linecap="round" fill="none"/><circle cx="${p.arm[0]}" cy="${p.arm[1]}" r="6.5" fill="${skin}"/>`
    : '';
  const hat = p.hat
    ? `<path d="M-23-136Q0-144 23-136L22-131Q0-138-22-131Z" fill="${p.hat}"/><path d="M-14-138Q-13-155 0-155T14-138Q0-143-14-138Z" fill="${p.hat}"/>`
    : '';
  return (
    `<g transform="translate(${x} ${y}) scale(${s})">${body}` +
    `<path d="M-5-112H5V-102Q0-98-5-102Z" fill="${skin}"/><circle cx="0" cy="-125" r="15" fill="${skin}"/>` +
    `<path d="M-16-124Q-17-142 0-142T16-124Q9-134-2-133T-16-124Z" fill="${hair}"/>` +
    (p.bun ? `<circle cx="-14" cy="-133" r="8" fill="${hair}"/>` : '') +
    (p.beard ? `<path d="M-14-121Q-13-104 0-101T14-121Q0-112-14-121Z" fill="${p.beard}"/>` : '') +
    `${hat}${arm}</g>`
  );
}

/** Uzaktaki kalabalık için omuz ve baş silueti. */
export const bust = (x: number, y: number, s: number, coat: string, head: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 40Q-30 6 0 4T30 40Z" fill="${coat}"/><circle cy="-10" r="16" fill="${head}"/></g>`;
