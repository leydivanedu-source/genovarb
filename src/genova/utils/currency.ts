/**
 * GENOVA — Utilitários monetários em centavos inteiros (Fase 2B — Bloco A)
 *
 * Regra aprovada: todos os valores monetários internos da camada econômica
 * são representados em centavos inteiros (1 § = 100 centavos) para eliminar
 * erros de ponto flutuante (ex.: §0,50 = 50 centavos).
 */

export type MoneyCents = number;

export const CENTS_PER_UNIT = 100;
export const INITIAL_PLAYER_CASH_CENTS: MoneyCents = 50000; // §500,00 iniciais por jogador
export const MAIN_CIRCUIT_LENGTH = 40;
export const DELIVERY_FEE_PER_TILE_CENTS: MoneyCents = 50; // §0,50 por casa avançada
export const MAX_DIVIDEND_RATE_PERCENT = 30;
export const MAX_PRODUCT_PRICE_MULTIPLIER = 2;
export const BANK_BUYBACK_RETAINED_PERCENT = 80; // Deságio fixo de 20%
export const DEFAULT_MEDICAL_DEBT_DEDUCTION_PERCENT = 50; // 50% de amortização automática

/**
 * Valida estritamente que um valor monetário é um inteiro seguro em centavos.
 */
export function assertIntegerCents(value: number, label: string = 'valor monetário'): MoneyCents {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isSafeInteger(value)) {
    throw new Error(`[GENOVA Economy] ${label} deve ser um inteiro seguro em centavos (recebido: ${String(value)}).`);
  }
  return value;
}

/**
 * Valida que um valor monetário é um inteiro seguro não negativo em centavos.
 */
export function assertNonNegativeCents(value: number, label: string = 'valor monetário'): MoneyCents {
  assertIntegerCents(value, label);
  if (value < 0) {
    throw new Error(`[GENOVA Economy] ${label} não pode ser negativo (recebido: ${value}).`);
  }
  return value;
}

/**
 * Converte unidades inteiras de § (ex.: 150 -> 15000) para centavos inteiros.
 */
export function unitsToCents(units: number): MoneyCents {
  if (typeof units !== 'number' || !Number.isFinite(units)) {
    throw new Error(`[GENOVA Economy] Valor em § inválido para conversão em centavos: ${String(units)}`);
  }
  const cents = Math.round(units * CENTS_PER_UNIT);
  if (Math.abs(units * CENTS_PER_UNIT - cents) > 1e-6) {
    throw new Error(`[GENOVA Economy] Valor em § possui fração menor que 1 centavo: ${units}`);
  }
  const normalized = cents === 0 ? 0 : cents;
  return assertIntegerCents(normalized, 'unitsToCents');
}

/**
 * Calcula percentual inteiro arredondado para baixo em centavos sem erro binário de float.
 */
export function percentageFloorCents(amountCents: MoneyCents, percent: number): MoneyCents {
  assertNonNegativeCents(amountCents, 'base percentual');
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new Error(`[GENOVA Economy] Percentual deve ser inteiro entre 0 e 100 (recebido: ${String(percent)}).`);
  }
  return Math.floor((amountCents * percent) / 100);
}

/**
 * Formata um valor em centavos inteiros no padrão GENOVA em pt-BR (ex.: 1950 -> "§19,50").
 */
export function formatCurrencyCents(cents: MoneyCents): string {
  assertIntegerCents(cents, 'formatCurrencyCents');
  const isNegative = cents < 0;
  const absCents = Math.abs(cents);
  const whole = Math.floor(absCents / CENTS_PER_UNIT);
  const remainder = absCents % CENTS_PER_UNIT;
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const centsFormatted = remainder.toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}§${wholeFormatted},${centsFormatted}`;
}
