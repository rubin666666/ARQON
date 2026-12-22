import type {KeyboardEvent} from 'react';

export function advanceEstimate(event:KeyboardEvent<HTMLInputElement>){
  if(event.key!=='Enter'||event.nativeEvent.isComposing)return;
  event.preventDefault();
  const field=event.currentTarget;
  if(field.getAttribute('aria-invalid')==='true')return;
  const fields=Array.from(field.closest('.finder-fields, .harvest-guide')?.querySelectorAll<HTMLInputElement>('input:enabled:not([readonly])')??[]);
  const next=fields[fields.indexOf(field)+1];
  if(next)next.focus();
  else field.blur();
}
