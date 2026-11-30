import type { TraditionalColor } from './types';

export function rgbOf(hex: string) {
  const value = hex.replace('#', '');
  return [0, 2, 4].map(offset => parseInt(value.slice(offset, offset + 2), 16));
}

export function cmykOf(rgb: number[]) {
  const values = rgb.map(value => value / 255);
  const black = 1 - Math.max(...values);
  if (black >= 1) return [0, 0, 0, 100];
  return values
    .map(value => Math.round(((1 - value - black) / (1 - black)) * 100))
    .concat(Math.round(black * 100));
}

export function inkOf(hex: string) {
  const values = rgbOf(hex).map(value => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
  const whiteContrast = 1.05 / (luminance + 0.05);
  const darkContrast = (luminance + 0.05) / 0.05;
  return whiteContrast >= darkContrast ? '#FFFFFF' : '#151515';
}

export function softInkOf(hex: string) {
  return inkOf(hex) === '#FFFFFF' ? 'rgba(255,255,255,.68)' : 'rgba(21,21,21,.64)';
}

export function lineInkOf(hex: string) {
  return inkOf(hex) === '#FFFFFF' ? 'rgba(255,255,255,.24)' : 'rgba(21,21,21,.20)';
}

export function colorValues(color: TraditionalColor) {
  const rgb = rgbOf(color.hex);
  const cmyk = cmykOf(rgb);
  return [
    { label: 'HEX', value: color.hex.toUpperCase(), kind: 'HEX' },
    { label: 'RGB', value: rgb.join(', '), kind: 'RGB' },
    { label: 'CMYK', value: `${cmyk.join(', ')}%`, kind: 'CMYK' },
  ];
}

export async function copyText(value: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the local file:// compatible path.
  }
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  return copied;
}
