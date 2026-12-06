'use strict';

/**
 * Geometry for every block type plus the palette definitions.
 * All shape paths are built in the block's local coordinate space (0..w, 0..h).
 * `ink` is the rectangle where label text is allowed to live.
 */
const SHAPES = {
  process: {
    label: 'Блок',
    hint: 'действие или операция',
    path: (w, h) => rectPath(w, h),
    ink: (w, h) => ({ x: 9, y: 6, w: w - 18, h: h - 12 })
  },
  decision: {
    label: 'Условие',
    hint: 'ветвление да / нет',
    path: (w, h) =>
      `M ${w / 2} 1.5 L ${w - 1.5} ${h / 2} L ${w / 2} ${h - 1.5} L 1.5 ${h / 2} Z`,
    ink: (w, h) => ({ x: w * 0.17, y: h * 0.2, w: w * 0.66, h: h * 0.6 })
  },
  terminator: {
    label: 'Начало / конец',
    hint: 'старт или завершение',
    path: (w, h) => roundedRectPath(w, h, Math.min(h / 2, w / 2) - 1),
    ink: (w, h) => {
      const r = Math.min(h / 2, w / 2);
      return { x: r * 0.7, y: 6, w: w - r * 1.4, h: h - 12 };
    }
  },
  subroutine: {
    label: 'Подпрограмма',
    hint: 'вызов подпрограммы',
    path: (w, h) =>
      rectPath(w, h) + ` M ${Math.min(12, w * 0.12)} 1.5 V ${h - 1.5} M ${w - Math.min(12, w * 0.12)} 1.5 V ${h - 1.5}`,
    ink: (w, h) => {
      const inset = Math.min(12, w * 0.12) + 4;
      return { x: inset, y: 6, w: w - inset * 2, h: h - 12 };
    }
  },
  data: {
    label: 'Ввод / вывод',
    hint: 'входные и выходные данные',
    path: (w, h) => {
      const s = Math.min(16, w * 0.16);
      return `M ${s} 1.5 H ${w - 1.5} L ${w - s} ${h - 1.5} H 1.5 Z`;
    },
    ink: (w, h) => {
      const s = Math.min(16, w * 0.16) + 2;
      return { x: s, y: 6, w: w - s * 2, h: h - 12 };
    }
  },
  display: {
    label: 'Дисплей',
    hint: 'вывод на экран',
    path: (w, h) => {
      const s = Math.min(14, w * 0.16);
      const r = Math.min(12, h * 0.24);
      return `M ${s} 1.5 H ${w - 1.5} V ${h - 1.5} H ${s} `
        + `C ${s - r} ${h - 1.5} ${s - r} ${h * 0.62} ${s * 0.35} ${h * 0.55} `
        + `C ${s - r} ${h * 0.44} ${s - r} 1.5 ${s} 1.5 Z`;
    },
    ink: (w, h) => {
      const s = Math.min(14, w * 0.16) + 4;
      return { x: s, y: 6, w: w - s - 8, h: h - 12 };
    }
  },
  loop: {
    label: 'Цикл for',
    hint: 'повтор шагов в цикле',
    path: (w, h) => {
      const s = Math.min(16, w * 0.16);
      return `M ${s} 1.5 H ${w - s} L ${w - 1.5} ${h / 2} L ${w - s} ${h - 1.5} H ${s} L 1.5 ${h / 2} Z`;
    },
    ink: (w, h) => {
      const s = Math.min(16, w * 0.16) + 2;
      return { x: s, y: 6, w: w - s * 2, h: h - 12 };
    }
  },
  connector: {
    label: 'Ссылка',
    hint: 'переход к другой части схемы',
    path: (w, h) => {
      const r = Math.min(w, h) / 2 - 1.5;
      return `M ${w / 2 - r} ${h / 2} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
    },
    ink: (w, h) => ({ x: 7, y: 7, w: w - 14, h: h - 14 })
  },
  comment: {
    label: 'Текст / комментарий',
    hint: 'пояснение без рамки',
    path: () => '',
    ink: (w, h) => ({ x: 4, y: 4, w: w - 8, h: h - 8 })
  }
};

const PALETTE_GROUPS = [
  {
    title: 'Фигуры блок-схемы',
    items: [
      { type: 'process', hotkey: '1', default: { w: 168, h: 72 } },
      { type: 'decision', hotkey: '2', default: { w: 160, h: 96 } },
      { type: 'terminator', hotkey: '3', default: { w: 156, h: 60 } },
      { type: 'subroutine', hotkey: '4', default: { w: 176, h: 76 } },
      { type: 'data', hotkey: '5', default: { w: 172, h: 72 } },
      { type: 'display', hotkey: '6', default: { w: 172, h: 76 } },
      { type: 'loop', hotkey: '7', default: { w: 176, h: 80 } },
      { type: 'connector', hotkey: '8', default: { w: 64, h: 64 } },
      { type: 'comment', hotkey: '9', default: { w: 200, h: 60 } }
    ]
  }
];

function rectPath(w, h) {
  return `M 1.5 1.5 H ${w - 1.5} V ${h - 1.5} H 1.5 Z`;
}

function roundedRectPath(w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2 - 1));
  return `M ${rr + 1.5} 1.5 H ${w - rr - 1.5} `
    + `A ${rr} ${rr} 0 0 1 ${w - 1.5} ${rr + 1.5} `
    + `V ${h - rr - 1.5} A ${rr} ${rr} 0 0 1 ${w - rr - 1.5} ${h - 1.5} `
    + `H ${rr + 1.5} A ${rr} ${rr} 0 0 1 1.5 ${h - rr - 1.5} `
    + `V ${rr + 1.5} A ${rr} ${rr} 0 0 1 ${rr + 1.5} 1.5 Z`;
}

/** Small preview icon markup for the palette, drawn in a 34x24 box. */
function paletteIcon(type) {
  const def = SHAPES[type];
  const w = 32, h = 22;
  if (type === 'comment') {
    return `<svg viewBox="0 0 34 24" aria-hidden="true">
      <text x="6" y="19" font-size="20" font-family="Georgia, serif" fill="#3c4a58">T</text>
    </svg>`;
  }
  return `<svg viewBox="0 0 34 24" aria-hidden="true">
    <g transform="translate(1 1)">
      <path d="${def.path(w, h)}" fill="#fff" stroke="#3c4a58" stroke-width="1.4" />
    </g>
  </svg>`;
}

/** Unit normal for a block side, before rotation. */
function sideNormal(side) {
  if (side === 'n') return { x: 0, y: -1 };
  if (side === 'e') return { x: 1, y: 0 };
  if (side === 's') return { x: 0, y: 1 };
  return { x: -1, y: 0 };
}

/** Anchor point on a block side in world coordinates, honouring rotation. */
function anchorOf(block, side) {
  const n = sideNormal(side);
  const lx = n.x * block.w / 2;
  const ly = n.y * block.h / 2;
  const a = (block.angle || 0) * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  return {
    x: block.x + block.w / 2 + lx * cos - ly * sin,
    y: block.y + block.h / 2 + lx * sin + ly * cos,
    nx: n.x * cos - n.y * sin,
    ny: n.x * sin + n.y * cos
  };
}

/** Outward normal of a side after rotation. */
function rotatedNormal(block, side) {
  const n = sideNormal(side);
  const a = (block.angle || 0) * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  return { x: n.x * cos - n.y * sin, y: n.x * sin + n.y * cos };
}

/** Picks the side of a block that faces a world point. */
function nearestSide(block, px, py) {
  const a = (block.angle || 0) * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const dx = px - (block.x + block.w / 2);
  const dy = py - (block.y + block.h / 2);
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  if (Math.abs(lx) / (block.w / 2) > Math.abs(ly) / (block.h / 2)) {
    return lx > 0 ? 'e' : 'w';
  }
  return ly > 0 ? 's' : 'n';
}
