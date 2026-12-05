export function rupeesToPaise(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole = "0", frac = ""] = trimmed.split(".");
  const paise = (frac + "00").slice(0, 2);
  return (BigInt(whole) * 100n + BigInt(paise)).toString();
}

export function paiseToRupees(paise: string | number | bigint): string {
  const n = BigInt(paise);
  const sign = n < 0n ? "-" : "";
  const abs = n < 0n ? -n : n;
  return `${sign}${abs / 100n}.${(abs % 100n).toString().padStart(2, "0")}`;
}
