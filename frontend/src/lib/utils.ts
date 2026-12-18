import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const numberFormat = new Intl.NumberFormat('pt-PT');
export function formatNumber(value: number) {
  return numberFormat.format(value);
}

export function normalize(value: string) {
  return value
    .toLocaleLowerCase('pt')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function downloadText(filename: string, content: string, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** A file name that every system accepts: reserved and control characters become «-», trailing dots and spaces go. */
export function safeFileName(name: string) {
  // eslint-disable-next-line no-control-regex -- control characters are exactly what a file name must not contain
  return name.toLocaleLowerCase('pt-PT').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/g, '');
}

export function csvField(value: string | number) {
  return '"' + String(value).replace(/"/g, '""') + '"';
}
