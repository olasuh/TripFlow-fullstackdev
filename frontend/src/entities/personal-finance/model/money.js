const MAX_BIGINT = 9223372036854775807n;
const rupiahFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** All values remain decimal strings/BigInt; never convert stored Rupiah to Number. */
export function formatIdr(value) {
  const amount = BigInt(value ?? '0');
  return `${amount < 0n ? '-' : ''}Rp${rupiahFormatter.format(amount < 0n ? -amount : amount)}`;
}

export function validMoneyInput(value, { allowZero = true } = {}) {
  if (!/^(0|[1-9][0-9]*)$/.test(String(value))) return false;
  const amount = BigInt(value);
  return amount <= MAX_BIGINT && (allowZero || amount > 0n);
}

export function usagePercent(spent, budget) {
  const amount = BigInt(spent ?? '0');
  const limit = BigInt(budget ?? '0');
  if (limit === 0n) return amount === 0n ? '0' : '100';
  return String((amount * 100n) / limit);
}

export function barPercent(part, total) {
  const value = BigInt(part ?? '0');
  const denominator = BigInt(total ?? '0');
  return denominator === 0n ? 0 : Number((value * 100n) / denominator);
}
