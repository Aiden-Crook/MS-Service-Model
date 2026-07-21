type Luminosity = 'random' | 'bright' | 'light' | 'dark';

interface RandomColorOptions {
  luminosity?: Luminosity;
  hue?: string | number;
  alpha?: number;
}

const HUE_RANGES: Record<string, [number, number]> = {
  red: [0, 15],
  orange: [15, 45],
  yellow: [45, 66],
  green: [66, 150],
  blue: [150, 240],
  purple: [240, 280],
  pink: [280, 330],
  monochrome: [0, 360],
};

const LUMINOSITY_RANGES: Record<string, [number, number]> = {
  bright: [55, 70],
  light: [75, 90],
  dark: [20, 40],
  random: [0, 100],
};

function getRandomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getHueRange(hue?: string | number): [number, number] {
  if (typeof hue === 'number') {
    return [hue, hue];
  }

  if (typeof hue === 'string' && hue in HUE_RANGES) {
    return HUE_RANGES[hue as keyof typeof HUE_RANGES];
  }

  return HUE_RANGES.monochrome;
}

function getLuminosityRange(luminosity?: Luminosity): [number, number] {
  if (luminosity && luminosity in LUMINOSITY_RANGES) {
    return LUMINOSITY_RANGES[luminosity];
  }
  return LUMINOSITY_RANGES.random;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100;
  l /= 100;

  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));

  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => {
    const hex = n.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function randomColor(options?: RandomColorOptions): string {
  const { luminosity = 'random', hue, alpha } = options || {};

  const hueRange = getHueRange(hue);
  const hueValue = getRandomInt(hueRange[0], hueRange[1]);

  const luminosityRange = getLuminosityRange(luminosity);
  const saturation = getRandomInt(40, 80);
  const lightness = getRandomInt(luminosityRange[0], luminosityRange[1]);

  const [r, g, b] = hslToRgb(hueValue, saturation, lightness);
  let color = rgbToHex(r, g, b);

  if (alpha !== undefined) {
    const alphaHex = Math.round(alpha * 255).toString(16).padStart(2, '0');
    color += alphaHex;
  }

  return color;
}
