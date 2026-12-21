import {localText,type SiteConfig} from '@/lib/site';
import {groupSpecifications} from '@/lib/model-specification-groups';
type Model=SiteConfig['models'][number];
export function cropRate(model:Model,row:string){
  const value=model.specifications.slice(0,3).find(spec=>spec.id===row)?.value.en;
  return Number(value?.match(/^(\d+(?:[.,]\d+)?)\s+t\/h\b/)?.[1].replace(',','.'));
}
export function CapacityBar({models,model,row}:{models:Model[];model:Model;row:string}) {
  // Only compare the three crop rows, never numbers embedded in dimensions or ranges.
  if(!model.specifications.slice(0,3).some(spec=>spec.id===row))return null;
  const rates=models.map(m=>cropRate(m,row));
  const max=Math.max(...rates);
  if(!Number.isFinite(max)||max<=0)return null;
  return <span className="capacity-bar" data-leading={rates[models.indexOf(model)]===max && rates.some(rate=>rate<max)} aria-hidden="true"><span style={{width:`${100*rates[models.indexOf(model)]/max}%`}}/></span>;
}
export function specificationsDiffer(models:Model[],id:string,en:boolean){
 return new Set(models.map(model=>localText(model.specifications.find(row=>row.id===id)?.value??{uk:'—',en:'—'},en).trim().replace(/\s+/g,' '))).size>1;
}
export function ModelPairComparison({models,rows,en,onCalculate}:{models:Model[];rows:Model['specifications'];en:boolean;onCalculate:(id:string)=>void}){
 const groups=groupSpecifications(rows);
 return <div className="model-pair-comparison" data-count={models.length}>
 <select className="pair-jump" aria-label={en?'Jump to section':'Перейти до розділу'} defaultValue="" onChange={event=>{
   const menu=event.currentTarget;
   const target=menu.value==='calculate'
     ? menu.parentElement?.querySelector<HTMLButtonElement>('.pair-actions button')
     : menu.parentElement?.querySelectorAll<HTMLElement>('section > h3')[menu.selectedIndex-1];
   menu.selectedIndex=0;
   target?.focus({preventScroll:true});
   target?.scrollIntoView({block:'start',behavior:'instant'});
 }}>
   <option value="" disabled>{en?'Jump to section':'Перейти до розділу'}</option>
   {groups.map(group=><option key={group.id} value={group.id}>{en?group.en:group.uk}</option>)}
   <option value="calculate">{en?'Calculate for a model':'Розрахувати для моделі'}</option>
 </select>
 <div className="pair-model-names">{models.map(model=><strong key={model.id}>{model.name}</strong>)}</div>
 {groups.map(group=><section key={group.id}><h3 tabIndex={-1}>{en?group.en:group.uk}</h3>{group.rows.map(spec=><article className="pair-spec" data-different={specificationsDiffer(models,spec.id,en)} data-pair-spec={spec.id} key={spec.id}><h4>{localText(spec.label,en)}</h4><dl>{models.map(model=><div key={model.id}><dt>{model.name}</dt><dd>{localText(model.specifications.find(row=>row.id===spec.id)?.value??{uk:'—',en:'—'},en)}<CapacityBar models={models} model={model} row={spec.id}/></dd></div>)}</dl></article>)}</section>)}
 <div className="pair-actions">{models.map(model=><button type="button" className="button" key={model.id} onClick={()=>onCalculate(model.id)}>{en?'Calculate':'Розрахувати'} {model.name}</button>)}</div></div>;
}
