/** Format seasons without rounding a positive payback to zero. */
export function formatPayback(value, en=false) {
  if(value == null || !Number.isFinite(value))return '—';
  const format=new Intl.NumberFormat(en?'en-GB':'uk-UA',{maximumFractionDigits:2});
  return value>0 && value<0.01 ? `< ${format.format(0.01)}` : format.format(value);
}
