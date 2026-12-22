import {RegimeNote} from './regime-note';
import {advanceEstimate} from './estimate-keyboard';
import {useRef,useState} from 'react';
import {Droplets,Wind,Warehouse,ArrowRight,Check} from 'lucide-react';
import {localText,site,readPreference,writePreference} from '@/lib/site';
import engineering from '@/config/engineering.json';
import {dryerFit,type DryerChoice} from './dryer-fit';

export function WhyDry({en}:{en:boolean}){
  const t=(ua:string,eng:string)=>en?eng:ua;
  return <div className="why-dry" id="why-dry">
    <details className="home-extra drying-options">
      <summary>{t('Своя сушарка чи елеватор?','Your own dryer or a grain elevator?')}</summary>
    <ol className="grain-path">
      {([
        [Droplets,t('Завантаження','Loading'),t('Вологе зерно потрапляє в бункер.','Wet grain enters the hopper.')],
        [Wind,t('Сушіння й охолодження','Drying and cooling'),t('Тепле повітря забирає вологу, холодне охолоджує зерно.','Warm air removes moisture, then cool air lowers the grain temperature.')],
        [Warehouse,t('Зберігання','Storage'),t('Охолоджене зерно надходить на склад.','Cooled grain goes into storage.')]
      ] as const).map(([Icon,label,description],i)=>
        <li key={i}><Icon aria-hidden="true" size={28}/><span>{label}<small>{description}</small></span>{i<2&&<ArrowRight aria-hidden="true" size={20}/>}</li>)}
    </ol>
    <div className="dry-options">
      <div>
        <h3>{t('На елеваторі','At a grain elevator')}</h3>
        <dl>
          <dt>{t('Покупка','Purchase')}</dt><dd>{t('Купувати сушарку не потрібно.','No dryer purchase needed.')}</dd>
          <dt>{t('Графік','Schedule')}</dt><dd>{t('Узгоджуєте час приймання зерна з елеватором.','Arrange delivery with the elevator.')}</dd>
          <dt>{t('Витрати','Costs')}</dt><dd>{t('Тариф за сушіння й доставка зерна.','Drying fees and grain transport.')}</dd>
        </dl>
      </div>
      <div>
        <h3>{t('У своєму господарстві','On your farm')}</h3>
        <dl>
          <dt>{t('Покупка','Purchase')}</dt><dd>{t('Купуєте власну сушарку.','Buy your own dryer.')}</dd>
          <dt>{t('Графік','Schedule')}</dt><dd>{t('Самі вирішуєте, коли сушити зерно.','Decide when to dry your grain.')}</dd>
          <dt>{t('Витрати','Costs')}</dt><dd>{t('Паливо, електрика й обслуговування.','Fuel, electricity and maintenance.')}</dd>
        </dl>
      </div>
    </div>
    <a className="finder-shortcut" href="#products">{t('Підібрати сушарку','Find a dryer')} <ArrowRight size={16} aria-hidden="true"/></a>
    </details>
  </div>;
}

export function DryerFinder({en,details,calculate,ids,setIds}:{ids:string[];setIds:(ids:string[])=>void;en:boolean;details:(id:string)=>void;calculate:(id:string,choice:DryerChoice)=>void}){
  const t=(ua:string,eng:string)=>en?eng:ua;
  const [index,select]=useState(0);
  const [volume,setVolume]=useState('');
  const [hoursText,setHours]=useState('');
  const [byDays,setByDays]=useState(false);
  const [days,setDays]=useState('');
  const [daily,setDaily]=useState('12');
  const validDays=/^[1-9]\d{0,2}$/.test(days);
  const validDaily=/^\d{1,2}$/.test(daily)&&Number(daily)>=1&&Number(daily)<=24;
  const hours=byDays?(validDays&&validDaily?String(Number(days)*Number(daily)):''):hoursText;
  const crop=site.models[0].specifications[index];
  const regime=engineering.crops.find(c=>c.id===['corn','sunflower','rapeseed'][index])!;
  const [temporary,setTemporary]=useState(false);

  const {recommended,invalid,tonnes,budget,estimates,fits}=dryerFit(crop,volume,hours);
  const amount=(n:number)=>n.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2});
  const saved=estimates.filter(x=>ids.includes(x.model.id));
  const slower=recommended&&estimates.filter(x=>x.duration!=null&&x.capacity<recommended.capacity)
    .sort((a,b)=>b.capacity-a.capacity)[0];
  const next=fits.find(x=>x.capacity>recommended.capacity);
  const toggle=(id:string)=>{
    const list=ids.includes(id)?ids.filter(key=>key!==id):[...ids,id];
    const value=JSON.stringify(list);
    setIds(list);
    writePreference('arqon-favourites',value);
    setTemporary(readPreference('arqon-favourites')!==value);
  };
  const preset={...(byDays?{dailyHours:daily}:{}),cropId:regime.id,volume:volume.trim().replace(',','.'),availableHours:hours.trim().replace(',','.')};
  const hints=[
    t('Вкажіть вагу зерна й час у годинах або днях.','Enter your grain weight and time in hours or days.'),
    t('Залишилося вказати, скільки тонн зерна потрібно висушити.','Enter the weight of your grain in tonnes to see a recommendation.'),
    t('Вкажіть, скільки годин маєте на сушіння, або виберіть «Робочі дні».','Enter the hours available for drying or choose “Working days”.'),
  ];
  const hint=invalid?0:budget>0&&!tonnes?1:tonnes>0&&!budget&&!byDays?2:0;
  const modelCard=(item:typeof estimates[number])=><article key={item.model.id}>
    <strong>{item.model.name} · {amount(item.capacity)} {t('т/год','t/h')}</strong>
    <span>{t('За ваш час можна висушити до','Wet grain limit for your schedule')} <b>{amount(Math.floor(item.maxWet*100)/100)} {t('т','t')}</b> {t('вологого зерна','')}</span>
    {item!==recommended&&<span>{t('Час на ваш урожай','Time for your harvest')} · <b>{amount(Math.ceil(item.duration!*100)/100)} {t('год','h')}</b></span>}
    <div className="finder-actions">
      <button type="button" className={item===recommended?'button':'button button-secondary'} onClick={()=>calculate(item.model.id,preset)}>{t('Розрахувати витрати','Calculate costs')} · {item.model.name}</button>
      <div className="model-links">
        <button type="button" className="text-link" onClick={()=>details(item.model.id)}>{t('Характеристики','Specifications')} {item.model.name} ↗</button>
        <button type="button" className="text-link" aria-pressed={ids.includes(item.model.id)} onClick={()=>toggle(item.model.id)}>{ids.includes(item.model.id)?t('Прибрати зі збережених','Unsave'):t('Зберегти модель','Save model')} {item.model.name}</button>
      </div>
    </div>
  </article>;
  return <div className="dryer-finder">
    <div className="section-heading">
      <h2 tabIndex={-1}>{t('Яка сушарка вам підійде?','Which dryer fits your farm?')}</h2>
      <p className="finder-hint" aria-live="polite">
        {hints.map((message,i)=><span key={i} aria-hidden={i!==hint}>{i===0&&tonnes>0&&budget>0&&!invalid?localText(crop.label,en):message}</span>)}
      </p>
    </div>
    <fieldset className="schedule-switch" aria-label={t('Доступний час','Available time')}>
      <button type="button" aria-pressed={!byDays} onClick={()=>setByDays(false)}>{t('Усього годин','Total hours')}</button>
      <button type="button" aria-pressed={byDays} onClick={()=>setByDays(true)}>{t('Робочі дні','Working days')}</button>
    </fieldset>
    <div className="finder-fields" data-days={byDays}>
      <label>{t('Що сушимо?','Which crop?')}<select value={index} onChange={e=>select(Number(e.target.value))}>{site.models[0].specifications.slice(0,3).map((c,i)=><option key={c.id} value={i}>{localText(c.label,en).split(':')[0]}</option>)}</select></label>
      <label>{t('Скільки тонн до сушіння?','How many wet tonnes?')}<input onKeyDown={advanceEstimate} inputMode="decimal" enterKeyHint="next" maxLength={16} placeholder={t("Напр. 1000","e.g. 1000")} value={volume} aria-invalid={!!volume&&!tonnes} aria-describedby={volume&&!tonnes?"finder-error":undefined} onChange={e=>setVolume(e.target.value)}/></label>
      {byDays?<><label>{t('Скільки днів?','How many days?')}<input onKeyDown={advanceEstimate} inputMode="numeric" enterKeyHint="next" maxLength={3} placeholder={t("Напр. 10","e.g. 10")} value={days} onChange={e=>setDays(e.target.value)} aria-invalid={!!days&&!validDays}/></label>
      <label>{t('Скільки годин на добу?','How many hours a day?')}<input onKeyDown={advanceEstimate} inputMode="numeric" enterKeyHint="done" maxLength={2} value={daily} onChange={e=>setDaily(e.target.value)} aria-invalid={!validDaily}/></label></>:<label>{t('Скільки годин маєте?','How many hours do you have?')}<input onKeyDown={advanceEstimate} inputMode="decimal" enterKeyHint="done" maxLength={16} placeholder={t("Напр. 120","e.g. 120")} value={hours} aria-invalid={!!hours&&!budget} aria-describedby={hours&&!budget?"finder-error":undefined} onChange={e=>setHours(e.target.value)}/></label>}
    </div>
    {byDays&&<p aria-live="polite" className="finder-mode">{hours?days+' × '+daily+' = '+hours+t(' год',' h'):t('Вкажіть від 1 до 999 цілих днів і від 1 до 24 годин на добу.','Enter 1–999 whole days and 1–24 hours per day.')}</p>}
    <RegimeNote en={en} index={index}/>
    <div aria-live="polite">
      {invalid?<p className="estimate-error" id="finder-error">{t('Вкажіть додатні числа, до 9 цифр перед комою.','Enter positive numbers with up to 9 digits before the decimal point.')}</p>:tonnes>0&&budget>0&&(
        recommended?<div className="finder-result">
          <h3><Check size={22} aria-hidden="true"/>SAHARA {recommended.model.name} {t('вкладається у ваш графік','fits your schedule')}</h3>
          <p className="fit-reason">
            {t('На ваш урожай потрібно','Your harvest takes')} <b>{amount(Math.ceil(recommended.duration!*100)/100)} {t('год','h')}</b> {t('із доступних','out of')} {amount(budget)} {t('год','available hours')}.{' '}
            {slower?t('Менш продуктивній моделі','The next smaller model')+' '+slower.model.name+' '+t('забракне','would need')+' '+amount(Math.ceil((slower.duration!-budget)*100)/100)+' '+t('год.','h more.'):
              t('Для цього обсягу вистачить найменшої моделі.','The smallest model can handle this amount.')}
            {byDays&&<> {t('За вашим графіком сушіння завершиться на','On your schedule, drying finishes on day')} {Math.ceil(recommended.duration!/Number(daily))}{t('-й день.','.')}</>}
          </p>

          <div className="fit-grid">
            {modelCard(recommended)}
            {next&&<details className="faster-option" key={next.model.id}>
              <summary className="time-saving">{t('З моделлю','With')} <b>{next.model.name}</b> {t('ви заощадите приблизно','you save about')} <b>{recommended.duration!-next.duration!<0.01?' < 0.01':amount(recommended.duration!-next.duration!)} {t('год','h')}</b>.</summary>
              {modelCard(next)}
            </details>}
          </div>
          <QuoteDraft key={[en,index,tonnes,budget].join('-')} en={en} model={recommended.model.name}
            regime={localText(crop.label,en)} tonnes={amount(tonnes)} hours={amount(budget)}/>
        </div>:<p>{t('За таких умов жодна з шести моделей не встигає. Збільште час сушіння або зменште обсяг партії.','None of the six models fits this time limit. Allow more hours or reduce the batch size.')}</p>
      )}
    </div>
    {budget>0&&<details className="finder-help capacity-guide"><summary>{t('Для якого обсягу підійде кожна модель?','How much can each model dry?')}</summary>
      <p>{t('Скільки тонн вологого зерна кожна модель встигне висушити за ваш графік.','How many tonnes of wet grain each model can dry in the time you have.')}</p>
      <ul>{estimates.map(({model,maxWet})=><li key={model.id}><b>{model.name}</b> {maxWet>0?amount(Math.floor(maxWet*100)/100)+t(' т',' t'):'—'}</li>)}</ul>
    </details>}
    <details className="finder-help"><summary>{t('Як читати показники','How to read the figures')}</summary>{!(tonnes>0&&budget>0&&!invalid)&&<p className="finder-mode">{localText(crop.label,en)}</p>}<p>{t('Відсотки показують вологість до й після сушіння. Продуктивність у т/год — скільки тонн сухого зерна виходить за годину.','Percentages show moisture before and after drying. Output in t/h means tonnes of dried grain per hour.')}</p></details>
    {saved.length>0&&<div className="saved-dryers">
      <strong>{t('Збережені моделі','Saved models')}</strong>
      {saved.map(({model})=><div key={model.id}>
        <button type="button" className="text-link" onClick={()=>details(model.id)}>SAHARA {model.name} ↗</button>
        <button type="button" className="text-link" aria-label={t('Прибрати ','Remove ')+model.name} onClick={()=>toggle(model.id)}>{t('Прибрати','Remove')}</button>
      </div>)}
      {saved.length>1&&<details className="saved-compare">
        <summary>{t('Порівняти за вибраною культурою','Compare for selected crop')}</summary>
        <p>{localText(crop.label,en)}</p>
        <table><thead><tr><th>{t('Модель','Model')}</th><th>{t('Вихід, т/год','Output, t/h')}</th><th>{t('Час, год','Time, h')}</th></tr></thead>
          <tbody>{saved.map(item=><tr key={item.model.id}><th scope="row">{item.model.name}</th><td>{amount(item.capacity)}</td><td>{item.duration==null?'—':amount(Math.ceil(item.duration*100)/100)}</td></tr>)}</tbody>
        </table>
        {(!tonnes||invalid)&&<p>{t('Для оцінки часу вкажіть обсяг зерна й перевірте введені значення.','Enter a grain volume and check your inputs to see drying times.')}</p>}
      </details>}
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
