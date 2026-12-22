'use client';
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- The horizontally scrollable comparison region supports keyboard scrolling. */
import { useEffect, useMemo, useRef, useState } from 'react';
import {advanceEstimate} from './estimate-keyboard';
import {Bookmark} from 'lucide-react';
import {groupSpecifications} from '@/lib/model-specification-groups';
import {ModelPrint} from './model-print';
import { ModelSpecifications } from './model-specifications';
import {RegimeNote} from './regime-note';
import {dryerFit} from './dryer-fit';
import {CapacityBar, ModelPairComparison, specificationsDiffer} from './model-pair-comparison';
import { ModelPhoto } from './model-photo';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { site, asset, localText, readPreference, writePreference } from '@/lib/site';

export function readFavourites():string[]{
    try {
      const ids:unknown=JSON.parse(readPreference('arqon-favourites')??'[]');
      if(Array.isArray(ids))return site.models.filter(m=>ids.includes(m.id)).map(m=>m.id);
    }catch{/* Ignore malformed local data. */}
    return [];
}

const crops=site.models[0].specifications.slice(0,3);
export function ModelExplorer({en,savedIds,setSavedIds,onCalculate,open: controlledOpen,onOpenChange,initialModelId,onResume}: {savedIds:string[];setSavedIds:(ids:string[])=>void;onResume?:()=>void;en:boolean;onCalculate:(id:string)=>void;open?:boolean;onOpenChange?: (open:boolean)=>void;initialModelId?:string|null}) {
  const scrollBody=useRef<HTMLDivElement|null>(null);
  const scrollPosition=useRef(0);
  const rememberPosition=()=>{if(scrollBody.current)scrollPosition.current=scrollBody.current.scrollTop;};
  const restorePosition=()=>{requestAnimationFrame(()=>{if(scrollBody.current)scrollBody.current.scrollTop=scrollPosition.current;});};
  const switchedModel=useRef<string|null>(null);
  // The gallery mounts on first open. Restore before the first interactive frame.

  const [sessionOnly,setSessionOnly]=useState(false);
  function toggleSaved(id:string){
    const next=savedIds.includes(id)?savedIds.filter(key=>key!==id):[...savedIds,id];
    updateSaved(next);
  }
  const [confirmClear,setConfirmClear]=useState(false);
  function updateSaved(next:string[]){
    setConfirmClear(false);
    setSavedIds(next);
    const value=JSON.stringify(next);
    writePreference('arqon-favourites',value);
    setSessionOnly(readPreference('arqon-favourites')!==value);
  }
  const [compareIds,setCompareIds]=useState<string[]>(()=>{
    try{
      const saved:unknown=JSON.parse(readPreference('arqon-model-comparison')??'[]');
      if(Array.isArray(saved))return [...new Set(saved.filter((id):id is string=>typeof id==='string'&&site.models.some(model=>model.id===id)))].slice(0,3);
    }catch{/* Ignore invalid saved selections. */}
    return [];
  });
  useEffect(()=>{writePreference('arqon-model-comparison',JSON.stringify(compareIds));},[compareIds]);
  const jumpToModel=(id:string)=>{
    const card=document.getElementById('gallery-'+id);
    card?.scrollIntoView({block:'start',behavior:'instant'});
    card?.querySelector<HTMLElement>('h3')?.focus({preventScroll:true});
    rememberPosition();
  };
  const [comparisonOpen,setComparisonOpen]=useState(false);
  const compared=site.models.filter(m=>compareIds.includes(m.id));
  const [harvest,setHarvest]=useState('');
  const [hours,setHours]=useState('');
  const [cropRow,setCropRow]=useState(crops[0].id);
  const {crop,tonnes,budget,dried,invalid,estimates,fits,recommended}=useMemo(()=>{
    const crop=crops.find(spec=>spec.id===cropRow)??crops[0];
    return {crop,...dryerFit(crop,harvest,hours)};
  },[cropRow,harvest,hours]);
  const [detailId,setDetailId]=useState<string|null>(null);
  const [localOpen,setLocalOpen]=useState(false);
  const open=controlledOpen ?? localOpen;
  const setOpen=(value:boolean)=>{if(!value){rememberPosition();setConfirmClear(false);}setLocalOpen(value);onOpenChange?.(value);};
  const t=(uk:string,english:string)=>en?english:uk;
  return <>
    <Dialog open={open} onOpenChange={value=>{if(!value&&onResume){rememberPosition();onResume();}else setOpen(value);}}>
      <DialogContent id="model-gallery" initialFocus={()=>{
        // Set the initial position before interaction, never after the opening animation.
        const body=scrollBody.current;
        if(!body)return true;
        const card=initialModelId?document.getElementById('gallery-'+initialModelId):null;
        if(!card){body.scrollTop=scrollPosition.current;return true;}
        card.scrollIntoView({block:'start',behavior:'instant'});
        rememberPosition();
        return card.querySelector<HTMLElement>('h3')??true;
      }} data-covered={detailId!==null} className="arqon-dialog gallery-dialog" showCloseButton={false}>
      <div className="model-dialog-header"><DialogClose className="modal-close" aria-label={t('Закрити галерею','Close gallery')}>×</DialogClose>
      <DialogTitle>{t('Моделі SAHARA','SAHARA models')}</DialogTitle>
      <DialogDescription className={onResume&&initialModelId?undefined:"sr-only"}>{onResume&&initialModelId?t('У розрахунку вибрано ','Current selection: ')+site.models.find(m=>m.id===initialModelId)?.name:t('Оберіть модель, перегляньте доступні характеристики та відкрийте розрахунок.','Choose a model, review available specifications, and open the calculator.')}</DialogDescription>{onResume&&<button type="button" className="text-link gallery-resume" onClick={()=>{rememberPosition();onResume();}}>{t("Повернутися до розрахунку","Return to calculation")}</button>}
      </div><div className="model-dialog-scroll" ref={scrollBody} onClickCapture={rememberPosition}>
      {savedIds.length>0&&<div className="saved-models">
        <strong>{t('Обране','Favourites')}</strong>
        {savedIds.map(id=><button type="button" key={id} onClick={()=>jumpToModel(id)}>{site.models.find(m=>m.id===id)?.name}</button>)}
        {savedIds.length>1&&(confirmClear?<><button type="button" onClick={()=>updateSaved([])}>{t('Очистити все','Clear all')}</button><button type="button" onClick={()=>setConfirmClear(false)}>{t('Скасувати','Cancel')}</button></>:<button type="button" onClick={()=>setConfirmClear(true)}>{t('Очистити обране','Clear favourites')}</button>)}
      </div>}
      {sessionOnly&&<output>{t('Браузер не зберіг зміни в обраному. Вони діють до оновлення сторінки.','Your browser could not save favourites. Changes will last until you reload.')}</output>}

      <details className="capacity-picker">
        <summary>{t('Підібрати модель за культурою та обсягом','Find a model by crop and volume')}</summary>
        <fieldset aria-label={t('Культура для огляду','Crop to preview')}>
          {crops.map(spec=><button type="button" key={spec.id} aria-pressed={spec.id===cropRow}
            onClick={()=>setCropRow(spec.id)}>{localText(spec.label,en).split(':')[0]}</button>)}
        </fieldset>
        <span className="capacity-basis">{t('т/год — вихід сухого зерна за годину для обраної культури.','t/h is the dried grain output per hour for the selected crop.')}</span>
        <div className="harvest-guide">
          <label>{t('Зерно до сушіння, т','Incoming grain, t')}<input inputMode="decimal" autoComplete="off" enterKeyHint="next" onKeyDown={advanceEstimate} value={harvest} aria-invalid={!!harvest&&!tonnes} onChange={e=>setHarvest(e.target.value)}/></label>
          <label>{t('Доступні години (необов’язково)','Available hours (optional)')}<input aria-describedby="harvest-hours-help" inputMode="decimal" autoComplete="off" enterKeyHint="done" onKeyDown={advanceEstimate} value={hours} aria-invalid={!!hours&&!budget} onChange={e=>setHours(e.target.value)}/></label>
        </div>
        <span id="harvest-hours-help">{t('Для підбору моделі вкажіть загальний час роботи. Наприклад, 10 днів по 12 годин — це 120 годин.','Enter the time available for a recommendation. For example, 10 days at 12 hours a day gives you 120 hours.')}</span>
        <p aria-live="polite">{localText(crop.label,en)}. {invalid?t('Введіть додатне число до 9 цифр перед комою.','Enter a positive number with up to 9 digits before the decimal point.'):dried>0?t('Орієнтовний час без простоїв за умовами цієї таблиці.','Estimated running time without downtime under the conditions shown.'):t('Введіть обсяг, щоб побачити час сушіння.','Enter a volume to see drying time.')}  {t('Оберіть модель, щоб перейти до її картки.','Choose a model to jump to its card.')}</p>
        <RegimeNote en={en} index={crops.indexOf(crop)}/>
        {dried>0&&!invalid&&<output className="harvest-overview">
          <span>{t('Після сушіння','After drying')} ≈ {dried<0.05?t('< 0,1','< 0.1'):dried.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:1})} {t('т','t')}</span>
          {budget>0&&<strong>{fits.length
            ? t('Найменша модель, що встигає','Smallest model within the time limit')+' · '+fits[0].model.name
            : t('Жодна модель не вкладається у вказаний час.','No model fits the available time.')}</strong>}
        </output>}
        {recommended&&<button className="recommended-jump" type="button" onClick={()=>jumpToModel(recommended.model.id)}>
          {t('Перейти до моделі','View model')} {recommended.model.name} <span aria-hidden="true">↓</span>
        </button>}
        <div className="capacity-shortcuts">
          {estimates.map(({model:m,duration})=>{
            const rate=m.specifications.find(spec=>spec.id===crop.id);
            const delta=duration!==null&&recommended?.duration!=null?duration-recommended.duration:null;
            const hoursApart=delta===null?'':Math.abs(delta)<0.05?t('< 0,1','< 0.1'):Math.abs(delta).toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:1});


            return <button data-best-fit={m.id===fits[0]?.model.id} type="button" key={m.id} onClick={()=>jumpToModel(m.id)}>
              <strong>{m.name}</strong>
              {rate?localText(rate.value,en):'—'}
              <CapacityBar models={site.models} model={m} row={crop.id}/>
              {duration!==null&&<span className="harvest-time">
                ≈ {duration<0.05?t('< 0,1','< 0.1'):duration.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:1})} {t('год','h')}
                {budget>0&&<strong data-fit={duration<=budget}>{duration<=budget?t('✓ Встигає','✓ Within time'):t('Понад ліміт','Over time')}</strong>}
                {delta!==null&&<span className="harvest-delta">{m.id===recommended.model.id
                  ? t('Рекомендовано','Recommended')
                  : delta===0?t('Такий самий час, як у ','Same time as ')+recommended.model.name
                  : hoursApart+t(' год ',' h ')+(delta<0?t('швидше за ','faster than '):t('довше за ','slower than '))+recommended.model.name}</span>}
              </span>}
            </button>;
          })}
        </div>
      </details>
      <details className="calculator-help model-choice-help"><summary>{t('Чим відрізняються моделі?','How do the models differ?')}</summary><p>{t('Більше тонн за годину означає, що сушарка швидше впорається з вашим урожаєм. Порівнюйте одну культуру за однакової вологості й температури. Витрати й окупність перевірте в калькуляторі.','More tonnes per hour means less time to dry your harvest. Compare the same crop at the same moisture levels and temperature. Use the calculator to check costs and payback.')}</p></details>
      <p className="gallery-conditions" aria-live="polite">{localText(crop.label,en)}</p>
      <p className="gallery-series-note">{t('Фото спільне для всієї серії. Порівнюйте вихід сухого зерна за годину.','All models share one photo. Compare the tonnes of dry grain produced per hour.')}</p>
      <div className="gallery-grid">
        {site.models.map(m=><article id={"gallery-"+m.id} className="gallery-card" data-selected={compareIds.includes(m.id)} key={m.id} data-current={onResume&&m.id===initialModelId?true:undefined}>
          <ModelPhoto name={m.name} src={m.image} en={en} onReturn={restorePosition} />
          <div className="gallery-card-copy"><h3 tabIndex={-1}>{m.name}</h3>
            <button type="button" className="save-model" aria-label={t('Обране','Favourite')+' '+m.name} aria-pressed={savedIds.includes(m.id)} onClick={()=>toggleSaved(m.id)}>
              <Bookmark size={17} aria-hidden="true" fill={savedIds.includes(m.id)?'currentColor':'none'}/>
              {savedIds.includes(m.id)?t('В обраному','Saved'):t('В обране','Save')}
            </button>
          <label className="model-card-compare"><input type="checkbox" aria-label={t("До порівняння ","Compare ")+m.name} checked={compareIds.includes(m.id)} disabled={compareIds.length===3&&!compareIds.includes(m.id)} onChange={event=>setCompareIds(ids=>event.target.checked?[...ids,m.id]:ids.filter(id=>id!==m.id))}/>{t("До порівняння","Compare")}</label><dl className="gallery-capacity">{m.specifications.filter(spec=>spec.id===crop.id).map(spec=>{const label=localText(spec.label,en), display=localText(spec.value,en), split=label.indexOf(':'), match=display.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);return <div key={spec.id}><dt>{split<0?label:<><span className="spec-crop">{label.slice(0,split)}</span>{label!==localText(crop.label,en)&&<span className="spec-conditions">{label.slice(split+1).trim()}</span>}</>}</dt><dd>{match?<><span className="spec-amount">{match[1]}</span> <span className="spec-unit">{match[2]}</span></>:display}</dd></div>;})}</dl><div className="model-card-actions">

            <button type="button" className="button button-secondary model-specifications-button" aria-haspopup="dialog" aria-expanded={detailId===m.id} onClick={event=>{event.currentTarget.focus();switchedModel.current=null;setDetailId(m.id);}}>{t("Відкрити характеристики","Open specifications")}</button><button type="button" className="button" onClick={()=>{setOpen(false);onCalculate(m.id);}}>{t('Розрахувати','Calculate')} {m.name}</button></div></div>
        </article>)}
      </div>
      </div><div className="gallery-comparison-bar" data-empty={compareIds.length===0}><div><strong>{t('Обрані моделі','Selected models')} ({compareIds.length}/3)</strong><div className="comparison-chips">{compared.length?compared.map(m=><span className="comparison-chip" key={m.id}><button type="button" aria-label={t("Перейти до ","Go to ")+m.name} onClick={()=>jumpToModel(m.id)}>{m.name}</button><button type="button" aria-label={t('Прибрати ','Remove ')+m.name} onClick={()=>setCompareIds(ids=>ids.filter(id=>id!==m.id))}>×</button></span>):<span>{t('Позначте 2–3 моделі для порівняння','Select 2–3 models to compare')}</span>}</div><output className="model-selection-hint">{compareIds.length===1?t("Оберіть ще одну модель","Select one more model"):compareIds.length===3?t("Максимум 3 моделі. Зніміть вибір, щоб обрати іншу.","Maximum 3 models. Deselect one to choose another."):compareIds.length===2?t("Можна порівняти або додати третю","Compare now or add a third model"):null}</output></div><button type="button" className="button" disabled={compareIds.length<2} onClick={()=>{rememberPosition();setComparisonOpen(true);}}>{t('Порівняти характеристики','Compare specifications')}</button></div><SpecificationDialog en={en} compared={compared} comparisonOpen={comparisonOpen} setComparisonOpen={setComparisonOpen} restorePosition={restorePosition} onCalculate={id=>{setOpen(false);onCalculate(id);}}/>
    <ModelDetails en={en} onReturn={()=>{
      const switched=switchedModel.current;
      switchedModel.current=null;
      if(switched&&scrollBody.current)jumpToModel(switched);
      else restorePosition();
    }} onSwitch={id=>{switchedModel.current=id;setDetailId(id);}} id={detailId} onClose={()=>setDetailId(null)} onCalculate={id=>{setDetailId(null);setOpen(false);onCalculate(id);}}/></DialogContent></Dialog></>;
}
export function ModelDetails({en,id,onClose,onCalculate,onReturn,onSwitch}:{onSwitch:(id:string)=>void;en:boolean;id:string|null;onClose:()=>void;onCalculate:(id:string)=>void;onReturn?:()=>void}) {
  useEffect(()=>{
    if(!id||!site.models.some(model=>model.id===id))return;
    writePreference('arqon-last-model',id);
    window.dispatchEvent(new CustomEvent('arqon-model-viewed',{detail:id}));
  },[id]);
  const [sharedLink,setSharedLink]=useState<{id:string;url:string;copied:boolean}|null>(null);
  async function shareModel() {
    if(!id)return;
    const url=new URL(location.pathname,location.origin);url.searchParams.set('model',id);url.hash='products';
    let copied=false;try{await navigator.clipboard.writeText(url.href);copied=true;}catch{/* Keep a selectable link when clipboard access is unavailable. */}
    setSharedLink({id,url:url.href,copied});
  }
  const m=site.models.find(m=>m.id===id);
  const t=(uk:string,english:string)=>en?english:uk;
  return <Dialog open={!!m} onOpenChangeComplete={value=>{if(!value)onReturn?.();}} onOpenChange={v=>{if(!v)onClose();}}><DialogContent className="arqon-dialog model-drawer" showCloseButton={false}>
    <div className="model-dialog-header"><DialogClose className="modal-close" aria-label={t('Закрити подробиці','Close details')}>×</DialogClose>
    {onReturn&&<DialogClose className="dialog-back">← {t('До моделей','Back to models')}</DialogClose>}<DialogTitle>{m?.name}</DialogTitle><DialogDescription className={m&&localText(m.description,en)?undefined:"sr-only"}>{m ? localText(m.description,en)||t('Модель лінійки зерносушарок ARQON.','A model in the ARQON grain dryer range.') : ''}</DialogDescription>
    </div><div className="model-dialog-scroll">{m && <><ModelPhoto name={m.name} src={m.image} en={en} returnTo="specifications" />
    <div className="model-share"><ModelPrint model={m} en={en}/><button type="button" className="text-link" onClick={()=>{void shareModel();}}>{t('Скопіювати посилання на модель','Copy model link')}</button>{sharedLink?.id===id&&<label className="field"><output>{sharedLink.copied?t('Посилання скопійовано','Link copied'):t('Скопіюйте посилання','Copy this link')}</output><input readOnly aria-label={t('Посилання на модель','Model link')} value={sharedLink.url} onFocus={e=>e.currentTarget.select()}/></label>}</div><ModelSpecifications specifications={m.specifications} en={en}/>
    {localText(m.equipment,en)&&<p>{localText(m.equipment,en)}</p>}
    <details className="calculator-help model-preparation"><summary>{t('Що підготувати для підбору сушарки?','What should I prepare for dryer selection?')}</summary><ul><li>{t('Культура й маса зерна до сушіння, у тоннах.','Crop and weight in tonnes before drying.')}</li><li>{t('Скільки днів і годин на добу можна сушити зерно.','Days available and working hours per day.')}</li><li>{t('Вид палива, його ціна й тариф на електроенергію.','Fuel type, fuel price and electricity rate.')}</li><li>{t('Тариф елеватора для порівняння витрат і ціна сушарки для оцінки окупності.','Elevator rate to compare costs and dryer price to estimate payback.')}</li></ul><p>{t('Модель уже вибрано. Якщо цін поки немає, залиште ці поля порожніми.','This model is already selected. Leave unknown prices blank.')}</p></details>
    {m.datasheet && <a className="button button-secondary" href={asset(m.datasheet)} target="_blank" rel="noreferrer">{t('Технічний PDF','Technical PDF')}</a>}
    </>}
  </div>{m&&<div className="model-detail-actions">
    <select className="detail-model-switch" value={m.id} aria-label={t('Змінити модель','Switch model')} onChange={event=>{
      setSharedLink(null);
      onSwitch(event.target.value);
    }}>{site.models.map(model=><option key={model.id} value={model.id}>{model.name}</option>)}</select><button className="button" onClick={()=>{onClose();onCalculate(m.id);}}>{t('Розрахувати для','Calculate for')} {m.name}</button></div>}</DialogContent></Dialog>;
}

function SpecificationDialog({en,compared,comparisonOpen,setComparisonOpen,restorePosition,onCalculate}: {
  en:boolean; compared:typeof site.models; comparisonOpen:boolean; setComparisonOpen:(value:boolean)=>void;
  restorePosition?:()=>void; onCalculate:(id:string)=>void;
}){
  const t=(uk:string,english:string)=>en?english:uk;
  const [comparisonScrolled,setComparisonScrolled]=useState(false);
  const [differencesOnly,setDifferencesOnly]=useState(false);
  const comparisonRows=Array.from(new Map(compared.flatMap(m=>m.specifications.map(spec=>[spec.id,spec] as const))).values());
  const differentRows=comparisonRows.filter(spec=>specificationsDiffer(compared,spec.id,en));
  const visibleRows=differencesOnly?differentRows:comparisonRows;

  return <Dialog open={comparisonOpen} onOpenChange={setComparisonOpen} onOpenChangeComplete={value=>{if(!value){setComparisonScrolled(false);restorePosition?.();}}}><DialogContent className="arqon-dialog model-comparison-dialog" data-compact-comparison="true" showCloseButton={false}><div className="model-dialog-header"><DialogClose className="modal-close" aria-label={t('Закрити порівняння','Close comparison')}>×</DialogClose><DialogTitle>{t('Порівняння моделей','Model comparison')}</DialogTitle><DialogDescription>{t('Характеристики виробника для зазначених режимів сушіння. Виділено рядки з відмінностями.','Manufacturer specifications for the stated drying regimes. Rows with differences are highlighted.')}</DialogDescription></div><div className="model-dialog-scroll"><div className="comparison-filter"><button type="button" className="text-link comparison-change-models" onClick={()=>setComparisonOpen(false)}>← {restorePosition?t("Змінити моделі","Change models"):t("До обраного","Back to favourites")}</button><label><input type="checkbox" checked={differencesOnly} onChange={event=>setDifferencesOnly(event.target.checked)}/>{t('Тільки відмінності','Only differences')}</label><output aria-live="polite">{t('Характеристик показано','Specifications shown')}: {visibleRows.length} / {comparisonRows.length}{!differencesOnly&&<span className="difference-count">{t('Відмінностей','Differences')} · {differentRows.length}</span>}</output></div>{differencesOnly&&visibleRows.length===0&&<p className="comparison-empty">{t('У наведених характеристиках обраних моделей відмінностей немає. Вимкніть «Тільки відмінності», щоб переглянути всі значення.','The listed specifications of the selected models have no differences. Turn off “Only differences” to view all values.')}</p>}<p className="comparison-swipe-hint" aria-hidden={comparisonScrolled} style={{visibility:comparisonScrolled?'hidden':undefined}}>{t("Гортайте таблицю вправо, щоб побачити інші моделі →","Scroll the table right to see more models →")}</p><section tabIndex={0} onScroll={event=>{if(event.currentTarget.scrollLeft>12)setComparisonScrolled(true);}} className="spec-comparison-scroll" aria-label={t('Таблиця характеристик','Specifications table')}>{<ModelPairComparison models={compared} rows={visibleRows} en={en} onCalculate={id=>{setComparisonOpen(false);onCalculate(id);}}/>}<table><thead><tr><th>{t('Характеристика','Specification')}</th>{compared.map(m=><th key={m.id}>{m.name}</th>)}</tr></thead>{groupSpecifications(visibleRows).map(group=><tbody key={group.id} data-spec-group={group.id}><tr className="comparison-group-heading"><th scope="rowgroup" colSpan={compared.length+1}><span>{en?group.en:group.uk}</span></th></tr>{group.rows.map(spec=><tr key={spec.id} data-spec-id={spec.id} data-different={specificationsDiffer(compared,spec.id,en)}><th scope="row">{localText(spec.label,en)}</th>{compared.map(m=><td key={m.id}>{localText(m.specifications.find(s=>s.id===spec.id)?.value??{uk:'—',en:'—'},en)}<CapacityBar models={compared} model={m} row={spec.id}/></td>)}</tr>)}</tbody>)}<tbody><tr><th>{t('Розрахунок сезону','Season calculation')}</th>{compared.map(m=><td key={m.id}><button className="button" type="button" onClick={()=>{setComparisonOpen(false);onCalculate(m.id);}}>{t('Розрахувати','Calculate')} {m.name}</button></td>)}</tr></tbody></table><details className="calculator-help"><summary>{t('Як читати продуктивність?','How to read capacity?')}</summary><p>{t('т/год сухого зерна — маса зерна після сушіння за одну годину. Порівнюйте моделі для однакової культури, початкової та кінцевої вологості й температури повітря, зазначених у рядку.','t/h dried grain is the mass after drying per hour. Compare models at the same crop, incoming and final moisture, and air temperature stated in the row.')}</p></details></section></div></DialogContent></Dialog>;
}

export function FavouriteComparison({en,ids,onCalculate}:{en:boolean;ids:string[];onCalculate:(id:string)=>void}){
  const [open,setOpen]=useState(false);
  const [chosen,setChosen]=useState<string[]>([]);
  const compared=site.models.filter(m=>(ids.length>3?chosen:ids).includes(m.id));
  const trigger=<button type="button" className="favourite-compare" aria-haspopup="dialog" disabled={compared.length<2} onClick={()=>setOpen(true)}>
    {en?'Compare favourites':'Порівняти обране'}
  </button>;
  return <>
    {ids.length<=3?trigger:<details className="favourite-picker">
      <summary>{en?'Compare 2–3 favourites':'Порівняти 2–3 обрані моделі'}</summary>
      <div>{site.models.filter(m=>ids.includes(m.id)).map(m=>
        <label key={m.id}><input type="checkbox" checked={chosen.includes(m.id)}
          disabled={chosen.length===3&&!chosen.includes(m.id)}
          onChange={e=>setChosen(e.target.checked?[...chosen,m.id]:chosen.filter(id=>id!==m.id))}/>{m.name}</label>)}
        {trigger}
      </div>
    </details>}
    <SpecificationDialog en={en} compared={compared} comparisonOpen={open} setComparisonOpen={setOpen} onCalculate={onCalculate}/>
  </>;
}
