/**
 * Formats integer paise as Indian Rupees without decimal places for whole-rupee summary cards,
 * or with 2 decimals when fractional paise exist. Never uses floats for arithmetic.
 */
export function formatInrFromPaise(paise: number): string {
  const safePaise = Math.trunc(paise);
  const sign = safePaise < 0 ? "-" : "";
  const absPaise = Math.abs(safePaise);
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedRupees = new Intl.NumberFormat("en-IN").format(rupees);
  if (remPaise === 0) {
    return `${sign}₹${formattedRupees}`;
  }
  const paddedPaise = String(remPaise).padStart(2, "0");
  return `${sign}₹${formattedRupees}.${paddedPaise}`;
}
