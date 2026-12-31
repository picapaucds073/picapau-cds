export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const now = () => new Date().toISOString();

export function text(value, { max = 500, required = false, field = 'campo', min = 0 } = {}) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (required && !clean) throw new HttpError(400, `Informe ${field}.`);
  if (clean.length > max) throw new HttpError(400, `${field} deve ter no máximo ${max} caracteres.`);
  if (clean.length < min) throw new HttpError(400, `${field} deve ter no mínimo ${min} caracteres.`);
  return clean;
}

export function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function money(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function monthKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(email || '').trim());
}

export function assertMonth(value) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value || '')) throw new HttpError(400, 'Mês de referência deve estar no formato AAAA-MM.');
  return value;
}
