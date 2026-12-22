import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {localText, type SiteConfig} from '@/lib/site';

import {groupSpecifications} from '@/lib/model-specification-groups';

export function ModelSpecifications({specifications,en}:{specifications:SiteConfig['models'][number]['specifications'];en:boolean}) {
  const headingPrefix=useId();
  const navigation=useRef<HTMLElement>(null);
  const sections = useMemo(()=>groupSpecifications(specifications),[specifications]);
  const [active,setActive]=useState('');
  useEffect(()=>{
    const nav=navigation.current;
    const body=nav?.closest('.model-dialog-scroll');
    if(!nav||!body)return;
    const headings=Array.from(nav.querySelectorAll('button'),button=>document.getElementById(button.getAttribute('aria-controls')!));
    function update(){
      if(!nav||!body)return;
      const threshold=nav.getBoundingClientRect().bottom+parseFloat(getComputedStyle(body).paddingTop)+14;
      const atEnd=body.scrollHeight>body.clientHeight && body.scrollTop+body.clientHeight>=body.scrollHeight-1;
      let current=headings[0];
      for(const h of headings)if(h&&(atEnd||h.getBoundingClientRect().top<=threshold))current=h;
      setActive(current?.id??'');
    }
    let frame=0;
    function scheduleUpdate(){
      if(frame)return;
      frame=requestAnimationFrame(()=>{frame=0;update();});
    }
    const observer=new ResizeObserver(scheduleUpdate);
    observer.observe(nav);
    observer.observe(body);
    body.addEventListener('scroll',scheduleUpdate,{passive:true});
    return ()=>{observer.disconnect();body.removeEventListener('scroll',scheduleUpdate);cancelAnimationFrame(frame);};
  },[specifications,en]);
  function jump(id:string){
    const heading=document.getElementById(`${headingPrefix}-${id}`);
    const body=heading?.closest('.model-dialog-scroll');
    if(!heading||!body)return;
    heading.focus({preventScroll:true});
    const inset=parseFloat(getComputedStyle(body).paddingTop)+12;
    body.scrollTo({top:body.scrollTop+heading.getBoundingClientRect().top-body.getBoundingClientRect().top-(navigation.current?.offsetHeight??0)-inset,behavior:'instant'});
  }
  const labels:Record<string,string>={performance:en?'Capacity':'Продуктивність',construction:en?'Construction':'Конструкція',power:en?'Power':'Потужність'};
  return <><nav className="model-spec-nav" ref={navigation} aria-label={en?'Specification groups':'Групи характеристик'}>{sections.map(group=><button type="button" key={group.id} aria-controls={headingPrefix+"-"+group.id} aria-current={active===headingPrefix+"-"+group.id?"location":undefined} onClick={()=>jump(group.id)}>{labels[group.id]??(en?group.en:group.uk)}</button>)}</nav><div className="model-specification-groups">{sections.map(group=><section className="model-specification-group" key={group.id} aria-labelledby={`${headingPrefix}-${group.id}`}>
    <h3 tabIndex={-1} id={`${headingPrefix}-${group.id}`}>{en?group.en:group.uk}</h3>
    {group.id==='performance'&&<p className="spec-reading-tip">{en?'Percentages show moisture before and after drying. The hourly rate is the weight of dry grain.':'Відсотки показують вологість до й після сушіння. Тонни за годину — вага вже висушеного зерна.'}</p>}
    <dl className="model-specs" data-group={group.id}>{group.rows.map(spec=><div key={spec.id} data-spec-id={spec.id}><dt>{localText(spec.label,en)}</dt><dd>{localText(spec.value,en)}</dd></div>)}</dl>
  </section>)}</div></>;
}
