'use client';
import {Copy,Check} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {localText,localeUrl,type Localized} from '@/lib/site';

const shortcuts = {
 'faq-which-crops-are-listed-in-the-specifications': ['calc-crop','Обрати культуру','Select a crop'],
 'faq-how-do-sahara-models-differ': ['calc-model','Обрати модель','Select a model'],
 'faq-what-is-heat-recovery': ['calc-method','Як враховано рекуперацію','See heat recovery in the calculation'],
 'faq-what-does-the-tariff-per-t-mean': ['eng-elevatorTariff','Ввести тариф елеватора','Enter elevator tariff'],
 'faq-how-do-i-save-my-scenario': ['calc-share','Перейти до поширення сценарію','Go to scenario sharing'],
} as const;
export type CalculatorTarget = (typeof shortcuts)[keyof typeof shortcuts][0];

export function FaqItem({question,answer,en,onCalculate}:{onCalculate:(target:CalculatorTarget)=>void;question:Localized;answer:Localized;en:boolean}){
 const id='faq-'+question.en.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
 const action=shortcuts[id as keyof typeof shortcuts];
 const details=useRef<HTMLDetailsElement>(null);
 const [shared,setShared]=useState<{url:string;copied:boolean}|null>(null);
 useEffect(()=>{
  let frame=0;
  const reveal=()=>{if(location.hash!=='#'+id)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(details.current){const topic=details.current.closest<HTMLDetailsElement>('.faq-topic');
    if(topic)topic.open=true;
    details.current.open=true;details.current.scrollIntoView({block:'start',behavior:'instant'});details.current.querySelector('summary')?.focus({preventScroll:true});}});};
  reveal();window.addEventListener('hashchange',reveal);
  return ()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',reveal);};
 },[id]);
 async function share(){
  const url=new URL(localeUrl(en),location.origin);url.hash=id;
  let copied=false;try{await navigator.clipboard.writeText(url.href);copied=true;}catch{/* Keep the URL available for manual copying. */}
  setShared({url:url.href,copied});
 }
 return <details id={id} ref={details}><summary>{localText(question,en)}</summary><p>{localText(answer,en)}</p><div className="faq-share">{action&&<button type="button" className="button button-secondary" aria-haspopup="dialog" onClick={()=>onCalculate(action[0])}>{action[en?2:1]} <span aria-hidden="true">↗</span></button>}<button type="button" className="text-link" onClick={()=>{void share();}}>{shared?.copied?<Check aria-hidden="true" size={16}/>:<Copy aria-hidden="true" size={16}/>}{en?'Copy link to question':'Скопіювати посилання на запитання'}</button>{shared&&<><output>{shared.copied?(en?'Link copied':'Посилання скопійовано'):(en?'Copy this link':'Скопіюйте посилання')}</output>{!shared.copied&&<input readOnly aria-label={en?'Question link':'Посилання на запитання'} value={shared.url} onFocus={event=>event.currentTarget.select()}/>}</>}</div></details>;
}
