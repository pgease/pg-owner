/** NPCI UPI intent. Payee name should be the PG the tenant is paying. */
export function upiPayUri(upiId: string, payeeName: string): string {
  const pa = upiId.trim();
  const pn = payeeName.trim() || "PG Ease";
  return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&cu=INR`;
}
