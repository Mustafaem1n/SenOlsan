import { circ, L, line, path, person, rect, sky, type Scene } from './kit';
import { set1 } from './set1';
import { set2 } from './set2';
import { set3 } from './set3';

export * from './kit';

/** Karşılama ekranındaki ısınma sahnesi: 1928, Londra, küflü kap. */
const warmup: Scene = {
  fx: 'dust', fxColor: '#FFF6DC',
  layers: [
    L(0, sky('wu', '#CFE3D8', '#8FB8A8')),
    L(0.15, rect(96, 40, 198, 186, '#BFE0EC') + path('M96 226V176L130 150 160 176V140H200V190L236 160 294 196V226Z', '#8AA9B5') + line('M96 40H294V226H96ZM195 40V226M96 132H294', '#F6F1E4', 9)),
    L(0.45, rect(-60, 346, 510, 180, '#7A4B32') + rect(-60, 338, 510, 14, '#A06A49')),
    L(0.55, [40, 62, 84].map((x, i) => rect(x, 262, 14, 76, '#F4FAF8', 7).replace('/>', ' opacity=".7"/>') + rect(x, 300, 14, 38, ['#D1495B', '#EDAE49', '#30638E'][i], 7)).join('') + rect(32, 286, 74, 8, '#4A2E1C')),
    L(0.7, `<ellipse cx="206" cy="322" rx="96" ry="30" fill="#5E9482"/><ellipse cx="206" cy="314" rx="96" ry="30" fill="#F3F0DC"/><ellipse cx="206" cy="314" rx="84" ry="24" fill="#E7D9A2"/>` + [[150, 306], [166, 320], [182, 304], [150, 322], [176, 330]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.4" fill="#C79A3A"/>`).join('')),
    L(0.72, `<ellipse cx="250" cy="312" rx="26" ry="11" fill="#F6F3E4"/><ellipse cx="250" cy="312" rx="18" ry="7.5" fill="#6FA287"/><ellipse cx="250" cy="312" rx="8" ry="3.4" fill="#3F7A63"/>`, { k: 'pulse', o: [250, 312], a: 0.08, t: 2.4 }),
    L(1, person(352, 490, 1.4, { coat: '#FBF8F0', hair: '#C9C2B4', arm: [-46, -98] }) + circ(288, 353, 17, 'none', 'stroke="#C9A227" stroke-width="5"') + line('M300 365L316 380', '#4A2E1C', 7)),
  ],
};

export const SCENES: Record<string, Scene> = { ...set1, ...set2, ...set3, warmup };
