import {useRef,useState,useSyncExternalStore} from 'react';
import {Droplets,Wind,Warehouse,ArrowRight,Check} from 'lucide-react';
import {localText,site,readPreference,writePreference} from '@/lib/site';
import engineering from '@/config/engineering.json';
import {dryerFit,type DryerChoice} from './dryer-fit';

export function WhyDry({en}:{en:boolean}){
  const t=(ua:string,eng:string)=>en?eng:ua;
  return <section className="section why-dry" id="why-dry">
    <div className="section-heading">
      <p className="eyebrow">{t('Від поля до складу','From field to storage')}</p>
      <h2>{t('Навіщо вам зерносушарка?','Why do you need a grain dryer?')}</h2>
      <p>{t('Після збору зерно може бути надто вологим для зберігання. Сушарка видаляє зайву вологу, щоб зменшити ризик псування врожаю.','Freshly harvested grain can be too wet to store. A dryer removes excess moisture to reduce the risk of spoilage.')}</p>
    </div>
    <ol className="grain-path">
      {([[Droplets,t('Вологе зерно','Wet grain')],[Wind,t('Сушіння й охолодження','Drying and cooling')],[Warehouse,t('Зерно для зберігання','Grain ready for storage')]] as const).map(([Icon,label],i)=>
        <li key={i}><Icon aria-hidden="true" size={28}/>{label}{i<2&&<ArrowRight aria-hidden="true" size={20}/>}</li>)}
    </ol>
    <div className="dry-options">
      <div><h3>{t('На елеваторі','At a grain elevator')}</h3><p>{t('Ви відвозите зерно й оплачуєте сушіння за тарифом елеватора. Купувати обладнання не потрібно.','You deliver the grain and pay the elevator’s drying rate. You do not need to buy equipment.')}</p></div>
      <div><h3>{t('У своєму господарстві','On your farm')}</h3><p>{t('Ви купуєте сушарку, самі плануєте роботу й оплачуєте паливо, електрику та обслуговування. Вигода залежить від обсягу зерна та ваших витрат.','You buy the dryer, set your own schedule and pay for fuel, electricity and maintenance. Savings depend on your harvest and costs.')}</p></div>
    </div>
  </section>;
}

const savedKey='arqon-dryer-shortlist';
const readSaved=()=>readPreference(savedKey)??'';
function subscribeSaved(refresh:()=>void){
  window.addEventListener('storage',refresh);
  return ()=>window.removeEventListener('storage',refresh);
}

export function DryerFinder({en,details,calculate}:{en:boolean;details:(id:string)=>void;calculate:(id:string,choice:DryerChoice)=>void}){
  const t=(ua:string,eng:string)=>en?eng:ua;
  const [index,select]=useState(0);
  const [volume,setVolume]=useState('');
  const [hours,setHours]=useState('');
  const crop=site.models[0].specifications[index];
  const regime=engineering.crops.find(c=>c.id===['corn','sunflower','rapeseed'][index])!;
  const persisted=useSyncExternalStore(subscribeSaved,readSaved,()=>'');
  const [local,setLocal]=useState<string|null>(null);
  const [temporary,setTemporary]=useState(false);
  const ids=(local??persisted).split(',');
  const {recommended,invalid,tonnes,budget,estimates,fits}=dryerFit(crop,volume,hours);
  const amount=(n:number)=>n.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2});
  const saved=estimates.filter(x=>ids.includes(x.model.id));
  const next=fits.find(x=>x.capacity>recommended.capacity);
  const toggle=(id:string)=>{
    const value=estimates.filter(x=>ids.includes(x.model.id)!==(id===x.model.id)).map(x=>x.model.id).join(',');
    writePreference(savedKey,value);
    setLocal(value);
    setTemporary(readSaved()!==value);
  };
  const preset={cropId:regime.id,volume:volume.trim().replace(',','.'),availableHours:hours.trim().replace(',','.')};
  return <div className="dryer-finder">
    <div className="section-heading">
      <p className="eyebrow">{t('Підбір моделі','Model finder')}</p>
      <h2>{t('Яка сушарка підійде вашому господарству?','Which dryer fits your farm?')}</h2>
      <p>{t('Вкажіть, скільки зерна треба висушити й скільки часу ви маєте. Наприклад, 10 днів по 12 годин — це 120 годин.','Enter your harvest and the drying time available. For example, 10 days at 12 hours a day gives 120 hours.')}</p>
    </div>
    <div className="finder-fields">
      <label>{t('Культура','Crop')}<select value={index} onChange={e=>select(Number(e.target.value))}>{site.models[0].specifications.slice(0,3).map((c,i)=><option key={c.id} value={i}>{localText(c.label,en).split(':')[0]}</option>)}</select></label>
      <label>{t('Вологе зерно, т','Wet grain, t')}<input inputMode="decimal" maxLength={16} placeholder="1000" value={volume} aria-invalid={!!volume&&!tonnes} onChange={e=>setVolume(e.target.value)}/></label>
      <label>{t('Доступний час, год','Available time, h')}<input inputMode="decimal" maxLength={16} placeholder="120" value={hours} aria-invalid={!!hours&&!budget} onChange={e=>setHours(e.target.value)}/></label>
    </div>
    <p className="finder-mode">{localText(crop.label,en)}. {t('Відсотки показують вологість до й після сушіння. Продуктивність у т/год — скільки тонн сухого зерна виходить за годину.','Percentages show moisture before and after drying. Output in t/h means tonnes of dried grain per hour.')}</p>
    <div aria-live="polite">
      {invalid?<p>{t('Вкажіть додатні числа, до 9 цифр перед комою.','Enter positive numbers with up to 9 digits before the decimal point.')}</p>:tonnes>0&&budget>0&&(
        recommended?<div className="finder-result">
          <h3><Check size={22} aria-hidden="true"/>SAHARA {recommended.model.name} · {amount(recommended.capacity)} {t('т/год','t/h')}</h3>
          <p>{t('Найменша за продуктивністю модель, яка встигає за цей час. Орієнтовно потрібно','The lowest-output model that fits your schedule. Estimated drying time is')} {amount(Math.ceil(recommended.duration!*100)/100)} {t('год із','h out of')} {amount(budget)} {t('год.','h.')}</p>
          {regime.maxIncomingMoisture!==Number(crop.label.en.match(/(\d+)%/)?.[1])&&<p>{t('У калькуляторі початкова вологість інша','The calculator uses a different incoming moisture')} — {regime.maxIncomingMoisture}%. {t('Час може відрізнятися або бути недоступним.','Time may differ or be unavailable.')}</p>}
          <div className="fit-grid">
            {[recommended,...(next?[next]:[])].map(item=><article key={item.model.id}>
              <span>{item===recommended?t('Рекомендована','Recommended'):t('Наступна за продуктивністю','Next higher output')}</span>
              <strong>{item.model.name} · {amount(item.capacity)} {t('т/год','t/h')}</strong>
              <span>{t('За ваш час можна висушити до','Wet grain limit for your schedule')} <b>{amount(Math.floor(item.maxWet*100)/100)} {t('т','t')}</b> {t('вологого зерна','')}</span>
              <span>{t('Час на ваш урожай','Time for your harvest')} · <b>{amount(Math.ceil(item.duration!*100)/100)} {t('год','h')}</b></span>
              <button type="button" className="button button-secondary" aria-pressed={ids.includes(item.model.id)} onClick={()=>toggle(item.model.id)}>{ids.includes(item.model.id)?t('Прибрати зі збережених','Unsave'):t('Зберегти модель','Save model')} {item.model.name}</button>
              <div className="finder-actions">
                <button type="button" className={item===recommended?'button':'button button-secondary'} onClick={()=>calculate(item.model.id,preset)}>{t('Розрахувати витрати','Calculate costs')} · {item.model.name}</button>
                <button type="button" className="text-link" onClick={()=>details(item.model.id)}>{t('Характеристики','Specifications')} {item.model.name} ↗</button>
              </div>
            </article>)}
          </div>
          <QuoteDraft key={[en,index,tonnes,budget].join('-')} en={en} model={recommended.model.name}
            regime={localText(crop.label,en)} tonnes={amount(tonnes)} hours={amount(budget)}/>
        </div>:<p>{t('За таких умов жодна з шести моделей не встигає. Збільште час сушіння або зменште обсяг партії.','None of the six models fits this time limit. Allow more hours or reduce the batch size.')}</p>
      )}
    </div>
    {saved.length>0&&<div className="saved-dryers">
      <strong>{t('Збережені моделі','Saved models')}</strong>
      {saved.map(({model})=><div key={model.id}>
        <button type="button" className="text-link" onClick={()=>details(model.id)}>SAHARA {model.name} ↗</button>
        <button type="button" className="text-link" aria-label={t('Прибрати ','Remove ')+model.name} onClick={()=>toggle(model.id)}>{t('Прибрати','Remove')}</button>
      </div>)}
      {temporary&&<p>{t('Список доступний лише до оновлення сторінки.','List available until page reload only.')}</p>}
    </div>}
  </div>;
}

function QuoteDraft({en,model,regime,tonnes,hours}:{en:boolean;model:string;regime:string;tonnes:string;hours:string}){
  const [status,setStatus]=useState<'idle'|'copied'|'manual'>('idle');
  const field=useRef<HTMLTextAreaElement>(null);
  const t=(uk:string,english:string)=>en?english:uk;
  const text=[
    t('Добрий день! Прошу підготувати пропозицію на зерносушарку SAHARA ','Hello, please send me a quote for the SAHARA ')+model+'.',
    regime+'.',
    t('Обсяг вологого зерна — ','Wet grain volume — ')+tonnes+t(' т. На сушіння маю ',' t. Available drying time — ')+hours+t(' год.',' h.'),
    t('Чи підходить ця модель для моїх умов? Зазначте, будь ласка, ціну, комплектацію, строки постачання, вартість доставки та монтажу.','Is this model suitable for my conditions? Please include the price, equipment supplied, lead time, delivery and installation costs.')
  ].join('\n');
  return <details className="quote-draft">
    <summary>{t('Підготувати запит ціни на SAHARA ','Prepare a quote request for SAHARA ')}{model}</summary>
    <p>{t('Уточніть умови й скопіюйте текст для продавця. Сайт не надсилає запит. Зміна даних підбору створить нову чернетку.','Review the details and copy the text for the seller. Nothing is sent. Changing the selection creates a new draft.')}</p>
    <textarea ref={field} rows={6} aria-label={t('Текст запиту','Quote request')} defaultValue={text} onChange={()=>setStatus('idle')}/>
    <button type="button" className="button button-secondary" onClick={async()=>{
      const input=field.current;
      if(!input)return;
      try{await navigator.clipboard.writeText(input.value);setStatus('copied');}
      catch{input.focus();input.select();setStatus('manual');}
    }}>{t('Скопіювати запит','Copy request')}</button>
    <output>{status==='copied'?t('Текст скопійовано','Text copied'):status==='manual'?t('Текст виділено. Скопіюйте його вручну.','Text selected. Copy it manually.'):''}</output>
  </details>;
}
