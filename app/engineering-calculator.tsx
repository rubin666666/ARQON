'use client';
import {advanceEstimate} from './estimate-keyboard';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {createPortal} from 'react-dom';
import {formatPayback} from '@/lib/payback-format.mjs';
import { CompactDisclosure } from './compact-disclosure';
import { CircleAlert, Check, Wheat, Fuel, Calculator as CalculatorIcon, ArrowUpRight, Download, RotateCcw } from 'lucide-react';
import { parseNumericText, normalizeNumericText, formatNumericText, commitNumericText } from '@/lib/calculator-number.mjs';
import rawData from '@/config/engineering.json';
import { parseScenario } from '@/lib/scenario';
import { resolveScenarioSource } from '@/lib/scenario-source.mjs';
import { calculateEngineering } from '@/lib/engineering.mjs';
import type { EngineeringData, EngineeringInput, EngineeringResult } from '@/lib/engineering-types';
import type {CalculatorTarget} from './faq-item';
import type {DryerChoice} from './dryer-fit';
import {SeasonInsights} from './season-insights';
import { ScenarioComparison } from './scenario-comparison';
import { EngineeringLead } from './engineering-lead';
import { CalculationBrief } from './calculation-brief';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import { site, localText, asset, track, readPreference, writePreference, removePreference } from '@/lib/site';

const data = rawData as EngineeringData;
const initial = { cropId:'corn', volume:'1000', initialMoisture:'25', finalMoisture:'15', fuelId:'diesel', fuelPrice:'', electricityPrice:'',
  serviceEnabled:false, serviceVolume:'', serviceTariff:'', elevatorTariff:'', elevatorBasis:'tonne-point' as 'tonne' | 'tonne-point',
  elevatorOtherPerTonne:'0', ownOtherPerTonne:'0', delayedSale:false, currentGrainPrice:'', futureGrainPrice:'',
  elevatorDistanceKm:'0',truckPayloadTonnes:'',truckLitresPer100Km:'',transportDieselPrice:'',driverPerTrip:'',storageCostPerTonne:'',priceModelId:'',dryerPrice:'', installation:'', additionalInvestment:'0', availableHours:'', dailyHours:'20', ambientTemperature:'20', operatorPerHour:'', maintenancePerSeason:'' };
type Draft = typeof initial;
type NumericKey = { [K in keyof Draft]: Draft[K] extends string ? K : never }[keyof Draft];
const numericKeys = ['dailyHours','elevatorDistanceKm','truckPayloadTonnes','truckLitresPer100Km','transportDieselPrice','driverPerTrip','storageCostPerTonne','ambientTemperature','operatorPerHour','maintenancePerSeason','volume','initialMoisture','finalMoisture','fuelPrice','electricityPrice','serviceVolume','serviceTariff','elevatorTariff','elevatorOtherPerTonne','ownOtherPerTonne','currentGrainPrice','futureGrainPrice','dryerPrice','installation','additionalInvestment','availableHours'];
function restore(raw: string | null): {draft: Draft; modelId: string; modelPrices: Record<string,string>} | null {
  if (!raw || raw.length > 6000) return null;
  try {
    const value = JSON.parse(raw), d = {...initial,...value.draft};
    if (value.version !== 2 || !d || !data.models.some(m => m.id === value.modelId) || !data.crops.some(c => c.id === d.cropId) || !data.fuels.some(f => f.id === d.fuelId)) return null;
    if (!['tonne','tonne-point'].includes(d.elevatorBasis) || typeof d.serviceEnabled !== 'boolean' || typeof d.delayedSale !== 'boolean') return null;
    if (numericKeys.some(k => typeof d[k] !== 'string' || d[k].length > 18 || (d[k] !== '' && !/^-?\d+(?:[.,]\d+)?$/.test(d[k])))) return null;
    const modelPrices:Record<string,string> = {};
    if (value.modelPrices !== undefined) {
      if (!value.modelPrices || typeof value.modelPrices !== 'object' || Array.isArray(value.modelPrices)) return null;
      for (const [id,price] of Object.entries(value.modelPrices)) {
        if (!data.models.some(m=>m.id===id) || typeof price!=='string' || price.length>18 || (price!=='' && !/^\d+(?:[.,]\d+)?$/.test(price))) return null;
        modelPrices[id]=price;
      }
    } else if (!d.priceModelId || d.priceModelId===value.modelId) modelPrices[value.modelId]=d.dryerPrice;
    return {modelId:value.modelId,modelPrices,draft:{...Object.fromEntries(Object.keys(initial).map(k => [k,d[k]])),priceModelId:value.modelId} as Draft};
  } catch { return null; }
}
const number = parseNumericText;
function buildInput(draft:Draft,model:string):EngineeringInput {
  return {
    elevatorDistanceKm:number(draft.elevatorDistanceKm) ?? NaN,truckPayloadTonnes:number(draft.truckPayloadTonnes),truckLitresPer100Km:number(draft.truckLitresPer100Km),transportDieselPrice:number(draft.transportDieselPrice),driverPerTrip:number(draft.driverPerTrip),storageCostPerTonne:number(draft.storageCostPerTonne),
    modelId:model,cropId:draft.cropId,volume:number(draft.volume) ?? NaN,initialMoisture:number(draft.initialMoisture) ?? NaN,finalMoisture:number(draft.finalMoisture) ?? NaN,
    fuelId:draft.fuelId,fuelPrice:number(draft.fuelPrice),electricityPrice:number(draft.electricityPrice),serviceEnabled:draft.serviceEnabled,
    serviceVolume:number(draft.serviceVolume) ?? 0,serviceTariff:number(draft.serviceTariff),elevatorTariff:number(draft.elevatorTariff),elevatorBasis:draft.elevatorBasis,
    elevatorOtherPerTonne:number(draft.elevatorOtherPerTonne) ?? NaN,ownOtherPerTonne:number(draft.ownOtherPerTonne) ?? NaN,delayedSale:draft.delayedSale,
    currentGrainPrice:number(draft.currentGrainPrice),futureGrainPrice:number(draft.futureGrainPrice),dryerPrice:number(draft.dryerPrice),installation:0,
    ambientTemperature:number(draft.ambientTemperature) ?? NaN,operatorPerHour:number(draft.operatorPerHour),maintenancePerSeason:null,
    additionalInvestment:0,availableHours:number(draft.availableHours),dailyHours:number(draft.dailyHours) ?? NaN,
  };
}

function SeasonExample({en}:{en:boolean}){
  const [volume,setVolume]=useState(1000);
  const [model,setModel]=useState(data.models[0].id);
  const example=calculateEngineering(buildInput({...initial,volume:String(volume)},model),data);
  const t=(uk:string,english:string)=>en?english:uk;
  const fmt=(v:number)=>v.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2});
  return <div className="season-example">
    <strong>{t('Демонстрація на умовних даних','Demo with sample inputs')}</strong>
    <p>{t('Кукурудза з 25% до 15% вологості, 20 годин роботи на добу. Змінюйте обсяг і модель. Ваш розрахунок залишиться без змін.','Corn from 25% to 15% moisture, running 20 hours a day. Change the volume and model here without affecting your calculation.')}</p>
    <div className="example-controls">
      <label>{t('Модель','Model')}<select value={model} onChange={e=>setModel(e.target.value)}>{data.models.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>{t('До сушіння','Incoming grain')} · {fmt(volume)} {t('т','t')}
        <input type="range" min={100} max={5000} step={100} value={volume} onChange={e=>setVolume(e.target.valueAsNumber)}/>
      </label>
      <output>{t('Тривалість сушіння','Drying time')}<strong>{example.own?.hours!=null&&example.own.days!=null?fmt(example.own.hours)+t(' год · ',' h · ')+fmt(example.own.days)+t(' діб',' days'):'—'}</strong></output>
    </div>
  </div>;
}
type RecentSeason={snapshot:string;name:string;date:number};
const recentKey='arqon-recent-seasons-v1';
function createSeason(snapshot:string,name:string):RecentSeason{return {name,date:Date.now(),snapshot};}
function readSeasons():RecentSeason[]{
  try{
    const rows=JSON.parse(readPreference(recentKey)??'[]');
    return Array.isArray(rows)?rows.filter(row=>row&&typeof row.name==='string'&&row.name.length<=50&&
      Number.isFinite(row.date)&&typeof row.snapshot==='string'&&restore(row.snapshot)).slice(0,8):[];
  }catch{return [];}
}
export function Calculator({ choice,clearChoice,en, model, onModelChange, open, onOpenChange, onBrowseModels,faqTarget,clearTarget }: {choice:DryerChoice|null;clearChoice:()=>void;faqTarget:CalculatorTarget|null;clearTarget:()=>void;onBrowseModels:()=>void;en: boolean; model: string; onModelChange: (model: string) => void; open:boolean; onOpenChange:(open:boolean)=>void}) {
  const [leadInput,setLeadInput]=useState<EngineeringInput|null>(null);
  const t = (uk: string, english: string) => en ? english : uk;
  const [recent,setRecent]=useState<RecentSeason[]>(readSeasons);
  const [removed,setRemoved]=useState<{row:RecentSeason;index:number}|null>(null);
  const [pair,setPair]=useState<string[]>([]);
  const [temporary,setTemporary]=useState(false);

  function saveRecent(rows:RecentSeason[]){
    setRecent(rows);
    setPair(ids=>ids.filter(id=>rows.some(r=>r.snapshot===id)));

    const value=JSON.stringify(rows);
    if(rows.length)writePreference(recentKey,value);
    else removePreference(recentKey);
    setTemporary(readPreference(recentKey)!==(rows.length?value:null));
  }
  const [storedDraft, setDraft] = useState<Draft>(initial);
  const [modelPrices,setModelPrices] = useState<Record<string,string>>({});
  const [previousEdit,setPreviousEdit]=useState<{draft:Draft;prices:Record<string,string>;model:string}|null>(null);
  const [editKey,setEditKey]=useState<string|null>(null);
  const [baseline,setBaseline]=useState<EngineeringInput|null>(null);
  function rememberEdit(key:string,force=false) {
    if(force||editKey!==key) setPreviousEdit({draft:{...storedDraft},prices:{...modelPrices},model});
    setEditKey(key);
  }
  function undoEdit() {
    if(!previousEdit)return;
    setDraft(previousEdit.draft);setModelPrices(previousEdit.prices);onModelChange(previousEdit.model);
    setPreviousEdit(null);setEditKey(null);setEditing(null);setNotice('');setLink('');
  }
  const selected = data.models.find(m => m.id === model);
  const reference = selected?.reference.find(p => p.cropId === storedDraft.cropId);
  // The client requests a fixed maximum incoming moisture for each crop.
  const draft: Draft = {...storedDraft,priceModelId:model,dryerPrice:modelPrices[model]??'', ...(reference ? {initialMoisture:String(data.crops.find(c=>c.id===storedDraft.cropId)?.maxIncomingMoisture ?? reference.input),finalMoisture:String(reference.output)} : {})};
  const [hasSavedScenario,setHasSavedScenario]=useState(false);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState('');
  const [link, setLink] = useState('');
  const [shareBusy,setShareBusy]=useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const pdfInFlight = useRef<AbortController|null>(null);
  useEffect(()=>()=>pdfInFlight.current?.abort(),[]);
  const [pdfFile,setPdfFile]=useState<{url:string;filename:string;scenario:string;en:boolean}|null>(null);
  useEffect(()=>()=>{if(pdfFile)URL.revokeObjectURL(pdfFile.url);},[pdfFile]);
  const [pdfOpen,setPdfOpen]=useState(false);
  const [clientName,setClientName]=useState('');
  const [clientContact,setClientContact]=useState('');
  const [attempted,setAttempted]=useState(false);
  const [editing,setEditing]=useState<NumericKey|null>(null);
  const [touched,setTouched]=useState<Partial<Record<NumericKey,boolean>>>({});
  const [otherModel,setOtherModel]=useState('');
  const [showComparison, setShowComparison] = useState(false);
  const [resetOpen,setResetOpen]=useState(false);
  const savedScroll=useRef(0);
  const [panel,setPanel]=useState<'quick'|'example'|null>(null);
  const returnToFinder=useRef(false);
  const [mobileStep, setMobileStep] = useState(0);
  const [focusTarget,setFocusTarget]=useState<{id:string;center:boolean}|null>(null);
  useLayoutEffect(()=>{
    if(!open||!focusTarget)return;
    const field=document.getElementById(focusTarget.id);
    field?.focus({preventScroll:true});
    if(focusTarget.center)field?.scrollIntoView({block:'center'});
    else document.querySelector('.calculator-window-body')?.scrollTo({top:0});
  },[focusTarget,open]);
  useEffect(()=>{
    if(!open || !window.visualViewport)return;
    const viewport=window.visualViewport;
    let frame=0;
    const update=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const dialog=document.querySelector<HTMLElement>('.calculator-wizard');
        if(!dialog)return;
        dialog.style.setProperty('--calc-viewport-height',`${viewport.height}px`);
        dialog.style.setProperty('--calc-viewport-top',`${viewport.offsetTop}px`);
        // Soft keyboards can shrink the visual viewport without affecting media queries.
        const short=viewport.height<=520 && viewport.scale===1;
        dialog.toggleAttribute('data-short-viewport',short);
        dialog.toggleAttribute('data-input-viewport',short && viewport.height<=410 && window.innerHeight-viewport.height>80);
        const field=document.activeElement;
        const body=dialog.querySelector<HTMLElement>('.calculator-window-body');
        if(!(field instanceof HTMLInputElement)||!dialog.contains(field)||!body)return;
        const rect=field.getBoundingClientRect(),area=body.getBoundingClientRect();
        const label=field.labels?.[0];
        const fieldHeight=label?rect.bottom-label.getBoundingClientRect().top:rect.height;
        const inset=Math.max(0,Math.min(12,Math.floor((area.height-fieldHeight)/2)));
        const top=Math.max(area.top,viewport.offsetTop)+inset;
        const bottom=Math.min(area.bottom,viewport.offsetTop+viewport.height)-inset;
        // Move only the obscured field, without recentering visible inputs.
        if(rect.bottom>bottom)body.scrollTop+=rect.bottom-bottom;
        else if(rect.top<top)body.scrollTop-=top-rect.top;
        if(short){
          const labelTop=field.labels?.[0]?.getBoundingClientRect().top;
          if(labelTop!=null && labelTop<top && field.getBoundingClientRect().bottom-labelTop<=bottom-top)
            body.scrollTop-=top-labelTop;
        }
      });
    };
    // Mobile browsers may pan the focused input after the first viewport event.
    let settle=0;
    const resize=()=>{
      update();
      window.clearTimeout(settle);
      if(viewport.height<=520)settle=window.setTimeout(update,200);
    };
    viewport.addEventListener('resize',resize);
    viewport.addEventListener('scroll',update);
    document.addEventListener('focusin',update);
    update();
    return ()=>{
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      viewport.removeEventListener('resize',resize);
      viewport.removeEventListener('scroll',update);
      document.removeEventListener('focusin',update);
    };
  },[open]);
  /* oxlint-disable react/react-compiler */
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const source = resolveScenarioSource({shared:params.get('engineering'),legacy:params.get('scenario'),saved:readPreference('arqon-engineering-v2'),savedLegacy:readPreference('arqon-scenario-v1')},restore,raw=>{
      const legacy=parseScenario(raw);
      return legacy&&data.crops.some(c=>c.id===legacy.crop)?legacy:null;
    });
    if(params.has('engineering') || params.has('scenario'))onOpenChange(true);
    if(source.current) {
      const saved=source.current;
      setHasSavedScenario(saved.modelId!==data.models[0].id || Object.values(saved.modelPrices).some(price=>price!=='') || Object.keys(initial).some(key=>key!=='priceModelId' && saved.draft[key as keyof Draft]!==initial[key as keyof Draft]));
      setDraft(saved.draft);setModelPrices(saved.modelPrices);onModelChange(saved.modelId);
    } else if(source.legacy) {
      const legacy=source.legacy;
      setDraft({...initial,cropId:legacy.crop,volume:String(legacy.volume),initialMoisture:String(legacy.initialMoisture),finalMoisture:String(legacy.finalMoisture),fuelPrice:legacy.diesel,electricityPrice:legacy.electricity,elevatorTariff:String(legacy.elevatorTariff),elevatorBasis:'tonne-point',delayedSale:legacy.delayedSale});
      onModelChange(legacy.model);setHasSavedScenario(true);setNotice('legacy');
    }
    // Once imported, the legacy URL must not override later edits on reload.
    if(source.invalidLink || params.has('scenario')) {
      const url=new URL(location.href);
      url.searchParams.delete('scenario');
      if(source.invalidLink)url.searchParams.delete('engineering');
      history.replaceState(null,'',url);
    }
    if(source.invalidLink)setNotice('invalid-link');
    setLoaded(true);
  }, [onModelChange,onOpenChange]);
  /* oxlint-enable react/react-compiler */
  const serialized = JSON.stringify({version:2,modelId:model,draft,modelPrices});
  const initialDraft:Draft={...initial,priceModelId:data.models[0].id,dryerPrice:''};
  const initialSerialized=JSON.stringify({version:2,modelId:data.models[0].id,draft:initialDraft,modelPrices:{}});
  useEffect(() => {
    if (!loaded) return;

    if (restore(serialized)) {
      if(serialized===initialSerialized) {
        removePreference('arqon-engineering-v2');
        removePreference('arqon-scenario-v1');
      }
      else writePreference('arqon-engineering-v2',serialized);
      const url = new URL(location.href);
      if (url.searchParams.has('engineering')) { url.searchParams.set('engineering',serialized); history.replaceState(null,'',url); }
    }
  },[serialized,initialSerialized,loaded]);
  function set<K extends keyof Draft>(key: K, value: Draft[K]) { if(draft[key]===value)return; if(editing!==key)setEditKey(null); rememberEdit(key,editing!==key); setHasSavedScenario(true); if(key==='dryerPrice')setModelPrices(prices=>({...prices,[model]:String(value)})); setDraft(d => ({...d,[key]:value,...(key==='dryerPrice'?{priceModelId:model}:{})})); setNotice(''); setLink(''); }
  const input=buildInput(draft,model);
  const result = calculateEngineering(input,data);
  const fuel = data.fuels.find(f => f.id === draft.fuelId)!;
  const fuelUnit = fuel.unit === 'L' ? t('л','L') : fuel.unit === 'kg' ? t('кг','kg') : t('м³','m³');
  const format = (value: number | null | undefined, digits=2) => value == null || !Number.isFinite(value) ? '—' : value.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:digits});
  const labels: Record<string,string> = {
    TRANSPORT_INPUTS:t('Параметри доставки на елеватор','Elevator transport inputs'),
    STORAGE_COSTS:t('Витрати зберігання та відкладеного продажу','Storage and delayed-sale costs'),
    CAPACITY_CURVE:t('Продуктивність для вибраної вологості','Capacity for the selected moisture'),
    ELECTRICAL_POWER:t('Сумарна робоча електрична потужність','Total operating electrical power'),
    FUEL_COMPATIBILITY:t('Сумісність моделі з паливом','Model / fuel compatibility'),
    FUEL_HEATING_VALUE:t('Теплотворність палива','Fuel heating value'),
    THERMAL_PARAMETERS:t('Погоджені теплові параметри та ККД','Approved thermal parameters and efficiency'),
    OPERATING_RATES:t('Ціна сушарки для обчислення сезонних витрат 1%','Dryer price for the 1% seasonal allowance'),
    ENERGY_PRICES:t('Ціни палива та електроенергії','Fuel and electricity prices'),
    BURNER_POWER:t('Сумарна теплова потужність','Total thermal power'),
    ELEVATOR_TARIFF:t('Тариф елеватора','Elevator tariff'),
    GRAIN_PRICES:t('Ціни зерна до й після зберігання','Grain prices before and after storage'),
    SERVICE_TARIFF:t('Тариф послуги сушіння','Drying service tariff'),
    INVESTMENT:t('Вартість сушарки','Dryer price'),
  };
  const priceKeys=['fuelPrice','electricityPrice','elevatorTariff','dryerPrice'] as const;
  const priceCount=priceKeys.filter(key=>input[key]!=null && !fieldError(key)).length;
  const missingCodes=result.missing.filter(code=>code!=='OPERATING_RATES'||!result.missing.includes('INVESTMENT'));
  const missingGroups: Record<string, [keyof typeof input, string][]> = {
    ENERGY_PRICES: [
      ['fuelPrice', t('Ціна палива','Fuel price')],
      ['electricityPrice', t('Ціна електроенергії','Electricity price')],
    ],
    GRAIN_PRICES: [
      ['currentGrainPrice', t('Ціна зерна зараз','Current grain price')],
      ['futureGrainPrice', t('Ціна зерна після зберігання','Grain price after storage')],
    ],
    TRANSPORT_INPUTS: [
      ['truckPayloadTonnes', t('Маса зерна за рейс','Grain per trip')],
      ['truckLitresPer100Km', t('Витрата палива на 100 км','Fuel consumption per 100 km')],
      ['transportDieselPrice', t('Ціна дизеля для перевезення','Transport diesel price')],
      ['driverPerTrip', t('Оплата водія за рейс','Driver pay per trip')],
    ],
  };
  const singleFields: Record<string,string> = {
    INVESTMENT:'eng-dryerPrice', OPERATING_RATES:'eng-dryerPrice',
    ELEVATOR_TARIFF:'eng-elevatorTariff', SERVICE_TARIFF:'eng-serviceTariff', STORAGE_COSTS:'eng-storageCostPerTonne',
  };
  const missingItems = missingCodes.flatMap(code => {
    const group = missingGroups[code];
    if (group) return group.filter(([key]) => input[key] === null).map(([key,label]) => ({id:'eng-'+key,label}));
    const label = code==='INVESTMENT' ? t('Для собівартості й окупності введіть ціну сушарки.','Enter the dryer price for full cost and payback.') : labels[code];
    return [{id:singleFields[code],label}];
  });
  const warnings: Record<string,string> = {
    UNSUPPORTED_REGIME:t('Кінцева вологість має відповідати режиму виробника.','Final moisture must match the manufacturer regime.'),
    INVALID_INPUT:t('Перевірте введені значення: обсяг має бути більшим за нуль, ціни й витрати — невід’ємними. Для ввімкненої послуги потрібен додатний обсяг.','Check your inputs: volume must be greater than zero; prices and costs cannot be negative. An enabled service requires a positive volume.'),
    SEASON_TOO_SHORT:t('Потрібний час перевищує доступні години сезону.','Required operating time exceeds available seasonal hours.'),
    THERMAL_POWER_INSUFFICIENT:t('Розрахункова теплова потреба перевищує потужність моделі.','Required thermal power exceeds model capacity.'),
    NO_PAYBACK:t('За цих умов економія на власному зерні не додатна — окупність не досягається.','Own grain savings are not positive under these conditions; payback is not reached.'),
  };
  const hints: Partial<Record<NumericKey,string>> = {
    operatorPerHour:t('Витрата господарства, не частина ціни сушарки. Якщо поле порожнє, зарплата не враховується.','A farm operating expense, separate from the dryer price. Leave blank to exclude wages.'),
    volume:t('Маса власного зерна до сушіння за весь сезон.','Your incoming grain mass for the whole season.'),
    initialMoisture:t('Вологість зерна перед сушінням.','Grain moisture before drying.'),
    finalMoisture:t('Бажана вологість після сушіння; має бути нижчою за початкову.','Target moisture after drying; must be below initial moisture.'),
    dailyHours:t('Скільки годин на добу працюватиме сушарка без урахування простоїв.','Hours the dryer will run each day, excluding downtime.'),
    fuelPrice:t(`Ціна за 1 ${fuelUnit}. Якщо зміните паливо, введіть ціну заново.`,`Price per 1 ${fuelUnit}. Enter a new price if you switch fuels.`),
    elevatorTariff:draft.elevatorBasis==='tonne-point'
      ? t(`Ціна за тонну за 1 відсотковий пункт. Для вашого зерна ${format(input.initialMoisture)}% → ${format(input.finalMoisture)}%, множник ${format(input.initialMoisture-input.finalMoisture)}.`,
          `Price per tonne per percentage point. For your grain, ${format(input.initialMoisture)}% → ${format(input.finalMoisture)}% gives a multiplier of ${format(input.initialMoisture-input.finalMoisture)}.`)
      : t('Повна ціна сушіння однієї тонни вхідного зерна. Різниця вологості вже врахована в тарифі.','Full price for drying one tonne of incoming grain, including the entire moisture reduction.'),
    serviceTariff:t('Виручка за тонну стороннього зерна. Чистий прибуток визначається після віднімання витрат на сушіння.','Revenue per tonne of service grain. Net profit subtracts drying costs.'),
    dryerPrice:t('Ціна обраної сушарки для розрахунку окупності.','Selected dryer price for the payback calculation.'),
    ambientTemperature:t('Температура повітря на вулиці під час сушіння. Не вводьте температуру нагріву сушарки.','Outdoor air temperature during drying. Use the ambient reading, not the dryer setting.'),
    electricityPrice:t('Скільки ви сплачуєте за 1 кВт·год за рахунком постачальника.','The amount you pay for one kWh on your electricity bill.'),
    serviceVolume:t('Вкажіть лише зерно інших господарств, яке сушитимете за оплату.','Include only grain you will dry for other farms for a fee.'),
    elevatorDistanceKm:t('Введіть відстань до елеватора. Зворотний шлях враховується автоматично. За 0 км витрати на рейси не додаються.','Enter the distance to the elevator. The return trip is included automatically. At 0 km, no transport costs are added.'),
    truckLitresPer100Km:t('Середня витрата вантажівки на 100 км з урахуванням зворотного шляху.','Average litres per 100 km across the outbound and return journeys.'),
    transportDieselPrice:t('Ціна літра дизеля для вантажівки. Паливо сушарки враховується окремо.','Price per litre for the truck. Dryer fuel is counted separately.'),
    driverPerTrip:t('Вкажіть загальну оплату за один рейс в обидва боки.','Enter the total pay for one round trip.'),
    elevatorOtherPerTonne:t('Додаткові витрати на тонну вхідного зерна понад тариф і доставку.','Extra costs per incoming tonne, excluding the elevator tariff and delivery.'),
    ownOtherPerTonne:t('Додайте лише витрати на тонну вхідного зерна, яких ще немає в розрахунку.','Include only costs per incoming tonne that you have not already entered.'),
    currentGrainPrice:t('Скільки ви отримаєте за тонну сухого зерна, якщо продасте його одразу.','What you would receive per tonne of dry grain if you sold it now.'),
    futureGrainPrice:t('Очікувана ціна тонни сухого зерна до віднімання витрат на зберігання.','Expected price per tonne of dry grain before deducting storage costs.'),
    storageCostPerTonne:t('Витрати на одну тонну сухого зерна за весь період зберігання.','Cost per tonne of dry grain for the whole storage period.'),
    truckPayloadTonnes:t('Маса зерна за один рейс без ваги автомобіля.','Grain carried per trip, excluding the vehicle weight.'),
    availableHours:t('Фактичні робочі години за сезон, за вирахуванням простоїв.','Available operating hours for the season, excluding downtime.'),
  };
  function fieldError(key:NumericKey,required=false) {
    const value=number(draft[key]);
    if(value===null && ['fuelPrice','electricityPrice','elevatorTariff','dryerPrice'].includes(key))return '';
    if(value===null)return required || ['elevatorOtherPerTonne','ownOtherPerTonne','additionalInvestment'].includes(key)?t('Вкажіть значення.','Enter a value.'):'';
    if(!Number.isFinite(value))return t('Введіть коректне число.','Enter a valid number.');
    if(key==='dailyHours')return value<1 || value>24 ? t('Від 1 до 24 годин на добу.','From 1 to 24 hours per day.') : '';
    if(key==='ambientTemperature')return value < 0 || value > 25 ? t('Від 0 до 25 °C.','From 0 to 25 °C.') : '';
    if(key==='elevatorDistanceKm' && value % 5 !== 0)return t('Оберіть відстань із кроком 5 км.','Use a distance in 5 km increments.');
    if(value<0)return t('Значення не може бути від’ємним.','Value cannot be negative.');
    if(['truckPayloadTonnes','volume','serviceVolume','availableHours','serviceTariff'].includes(key)&&value===0)return t('Значення має бути більшим за нуль.','Value must be greater than zero.');
    if(['volume','serviceVolume'].includes(key)&&value>1e9)return t('Максимум — 1 000 000 000 т.','Maximum: 1,000,000,000 t.');
    if(['initialMoisture','finalMoisture'].includes(key)&&(value<=0||value>=100))return t('Вологість має бути більшою за 0% і меншою за 100%.','Moisture must be greater than 0% and below 100%.');
    if(key==='initialMoisture'&&value<=(number(draft.finalMoisture)??0))return t('Початкова вологість має бути вищою за кінцеву.','Initial moisture must exceed final moisture.');
    if(key==='finalMoisture'&&number(draft.initialMoisture)!==null&&value>=(number(draft.initialMoisture)??0))return t('Кінцева вологість має бути нижчою за початкову.','Final moisture must be below initial moisture.');
    return '';
  }
  function numeric(key: NumericKey, label: string, required=false) {
    const units:Partial<Record<NumericKey,string>>={volume:t('т','t'),dailyHours:t('год','h'),fuelPrice:t('грн','UAH')+'/'+fuelUnit,electricityPrice:t('грн/кВт·год','UAH/kWh'),ambientTemperature:'°C',dryerPrice:t('грн','UAH'),elevatorTariff:draft.elevatorBasis==='tonne-point'?t('грн/т-%','UAH/t-%'):t('грн/т','UAH/t'),serviceVolume:t('т','t'),currentGrainPrice:t('грн/т','UAH/t'),futureGrainPrice:t('грн/т','UAH/t')};
    const unit=units[key],displayLabel=unit?label.replace(', '+unit,''):label;
    const error=fieldError(key,required),visibleError=(attempted||touched[key])?error:"",hint=hints[key],id=`eng-${key}`;
    return <div className="field"><label htmlFor={id}>{displayLabel}{required && " *"}</label><div className="calculator-input-wrap"><input aria-label={label+(required?" *":"")} id={id} type="text" inputMode="decimal" autoComplete="off" required={required} value={editing===key?draft[key]:formatNumericText(draft[key],en)} aria-invalid={Boolean(visibleError)} data-field-error={error||undefined} aria-describedby={[visibleError?id+'-error':'',hint?id+'-hint':''].filter(Boolean).join(' ')||undefined} placeholder={required ? undefined : t('Не задано','Not provided')} enterKeyHint="next" onKeyDown={event=>{if(event.key!=='Enter'||event.nativeEvent.isComposing)return;event.preventDefault();setTouched(v=>({...v,[key]:true}));if(error){setFocusTarget({id,center:true});return;}const fields=Array.from(document.querySelectorAll<HTMLElement>('#calculator-inputs input:not([type="radio"]):not([type="checkbox"]), #calculator-inputs select')).filter(field=>field.getClientRects().length>0&&!field.matches(':disabled'));const next=fields[fields.indexOf(event.currentTarget)+1];if(next)next.focus();else if(mobileStep===0)nextStep();else viewResults();}} onFocus={()=>setEditKey(null)} onBlur={()=>{setEditing(null);setTouched(v=>({...v,[key]:true}));set(key,commitNumericText(draft[key]) as Draft[typeof key]);}} onChange={event=>{
      // Keep the formatted value stable while the browser establishes the selection.
      const field=event.currentTarget;
      const raw=field.value;
      const normalized=normalizeNumericText(raw);
      if(raw!==normalized){
        const caret=normalizeNumericText(raw.slice(0,field.selectionStart??raw.length)).length;
        field.value=normalized;
        field.setSelectionRange(caret,caret);
      }
      setEditing(key);
      set(key,normalized as Draft[typeof key]);
    }}/>{unit&&<span className="calculator-input-unit" aria-hidden="true">{unit}</span>}</div><div className="field-feedback" aria-live="polite">{visibleError&&<p id={id+'-error'} className="engineering-field-error"><CircleAlert size={18} aria-hidden="true" className="error-mark"/>{visibleError}</p>}</div>{hint&&(hint.length>140?<details className="calculator-help"><summary>{t('Пояснення до поля','Field guidance')}</summary><p className="engineering-caption" id={id+'-hint'}>{hint}</p></details>:<p className="engineering-caption" id={id+'-hint'}>{hint}</p>)}</div>;
  }
  function revealError(scope='#calculator-inputs') {
    const field=document.querySelector<HTMLInputElement>(`${scope} input[data-field-error]`);
    if(!field)return false;
    setAttempted(true);
    const step=field.closest<HTMLElement>('[data-step]')?.dataset.step;
    if(step!==undefined)setMobileStep(Number(step));
    let parent=field.parentElement;
    while(parent){if(parent instanceof HTMLDetailsElement)parent.open=true;parent=parent.parentElement;}
    setFocusTarget({id:field.id,center:true});
    return true;
  }
  function focusField(id:string) { const field=document.getElementById(id); if(!field)return; const step=field.closest<HTMLElement>('[data-step]')?.dataset.step; if(step!==undefined)setMobileStep(Number(step)); let parent=field.parentElement; while(parent){if(parent instanceof HTMLDetailsElement)parent.open=true;parent=parent.parentElement;} setFocusTarget({id,center:true}); }
  function goToStep(step:number) { setMobileStep(step); setFocusTarget({id:step===2?'calculator-result':'calculator-step-title',center:false}); }
  function nextStep() { if(!revealError(`#calculator-inputs [data-step="${mobileStep}"]`))goToStep(Math.min(2,mobileStep+1)); }
  function viewResults() {
    if(revealError())return;
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    if(result.status!=='invalid'&&restore(serialized)){
      setRemoved(null);
      const existing=recent.find(row=>row.snapshot===serialized);
      saveRecent([createSeason(serialized,existing?.name??''),
        ...recent.filter(row=>row.snapshot!==serialized)].slice(0,8));
    }
    goToStep(2);track('calculation_completed',{model,status:result.status});
  }
  function select(id: string, label: string, value: string, options: {value:string;label:string}[], change:(s:string)=>void) {
    return <label className="field" htmlFor={id}><span>{label}</span><select id={id} value={value} onChange={e=>change(e.target.value)}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
  }
  function checkbox(key: 'serviceEnabled' | 'delayedSale', label: string) {
    return <label className="engineering-toggle"><input type="checkbox" checked={draft[key]} onChange={e=>set(key,e.target.checked)}/><span>{label}</span></label>;
  }
  const metric = (label: string, value: number | null | undefined, unit: string, explanation?:string) => <div data-value-state={value == null ? "missing" : value < 0 ? "negative" : "available"}><dt>{label}</dt><dd>{value!=null ? <><span className={Math.abs(value)>=1e6?'metric-large':undefined}>{unit===t('сезонів','seasons')?formatPayback(value,en):format(value)}</span> <small>{unit}</small></> : <span className="metric-state">{t("Недостатньо даних","Insufficient data")}</span>}{explanation&&(value==null?<details className="missing-metric-help"><summary>{t("Пояснення","Explanation")}</summary><span className="metric-explanation">{explanation}</span></details>:<span className="metric-explanation">{explanation}</span>)}</dd></div>;
  const financialMetric=(label:string,value:number|null|undefined,unit:string)=>value==null?null:metric(label,value,unit);
  function chooseModel(id:string) { if(id===model)return; setEditKey(null);rememberEdit('model',true); setHasSavedScenario(true); setEditing(null); onModelChange(id); }
  function comparison(m:EngineeringData['models'][number]):EngineeringResult { return calculateEngineering({...input,modelId:m.id,dryerPrice:number(modelPrices[m.id]??''),installation:null},data); }
  const other=data.models.find(m=>m.id===otherModel&&m.id!==model);
  const comparisonModels=other&&selected?[selected,other]:data.models;
  const otherHours=showComparison&&other?comparison(other).totalHours:null;
  const hourGap=otherHours!=null&&result.totalHours!=null?result.totalHours-otherHours:null;
  const seasonFit=(r:EngineeringResult)=>input.availableHours===null?t('Вкажіть час сезону','Enter seasonal hours'):r.totalHours===null?t('Немає даних','No data'):r.totalHours<=input.availableHours?t('Встигає за сезон','Fits your season'):t('Не встигає за сезон','Exceeds your season');
  function compareCard(m:EngineeringData['models'][number]) {
    const r:EngineeringResult=comparison(m);
    return <article key={m.id} className="engineering-model-card" aria-label={m.name} data-selected={m.id===model}><div className="engineering-card-heading"><h4>{m.name}</h4>{m.id===model&&<span>{t('Обрана','Selected')}</span>}</div><dl className="engineering-metrics">{metric(t('Продуктивність','Capacity'),r.capacity,t('т/год','t/h'))}{metric(t('Час за сезон','Seasonal time'),r.totalHours,t('год','h'))}{financialMetric(t('Сушіння','Drying'),r.own?.perTonne,t('грн/т','UAH/t'))}{financialMetric(t('Окупність на власному зерні','Own grain payback'),r.paybackSeasons,t('сезонів','seasons'))}</dl><p className="engineering-caption">{seasonFit(r)}</p>{r.missing.includes('INVESTMENT')&&<p className="engineering-caption">{t('Для повної собівартості й окупності потрібна ціна цієї моделі. Оберіть її та введіть ціну.','Full cost and payback need this model’s price. Select it and enter a quote.')}</p>}{r.capacity===null&&<p className="engineering-caption">{t('Для цієї вологості немає підтвердженої продуктивності.','No confirmed capacity for this moisture.')}</p>}<button className="button button-secondary" type="button" onClick={()=>chooseModel(m.id)} aria-pressed={m.id===model}>{t('Обрати','Select')} {m.name}<ArrowUpRight size={16}/></button></article>;
  }
  function applyReference(cropId=draft.cropId) {
    if(cropId===draft.cropId)return;setEditKey(null);rememberEdit('crop',true);
    setHasSavedScenario(true);
    const p = selected?.reference.find(p=>p.cropId===cropId);
    setDraft(d=>({...d,cropId,...(p ? {initialMoisture:String(data.crops.find(c=>c.id===cropId)?.maxIncomingMoisture ?? p.input),finalMoisture:String(p.output)} : {})}));
  }
  async function share() {
    if (result.status==='invalid'||shareBusy) return;
    setShareBusy(true);setNotice('');setLink('');
    const url = new URL(location.href);url.searchParams.delete('scenario');url.searchParams.set('engineering',JSON.stringify({version:2,modelId:model,draft,modelPrices}));url.hash='calculator';
    try { await navigator.clipboard.writeText(url.href);setNotice('copied'); } catch {setLink(url.href);} finally {setShareBusy(false);}
  }
  function cancelPdf() {
    pdfInFlight.current?.abort();pdfInFlight.current=null;setPdfBusy(false);setNotice('');
  }
  async function download() {
    if (result.status==='invalid' || pdfInFlight.current) return;
    const controller=new AbortController();
    pdfInFlight.current=controller;setNotice('');
    setPdfBusy(true);
    try {
      const {downloadEngineeringReport} = await import('@/lib/engineering-report.mjs');
      controller.signal.throwIfAborted();
      const file=await downloadEngineeringReport({clientName:clientName.trim(),clientContact:clientContact.trim(),input,result,modelName:selected?.name || model,cropName:data.crops.find(c=>c.id===draft.cropId)![en?'en':'uk'],fuelName:fuel[en?'en':'uk'],fuelUnit,missing:result.missing.map(k=>labels[k]),warnings:result.warnings.map(k=>warnings[k])},en,asset('/fonts/NotoSans.ttf'),data,controller.signal);
      setNotice('');setPdfFile({...file,scenario:serialized,en});setPdfOpen(false);setClientName('');setClientContact('');
      track('technical_summary_download',{model});
    } catch {if(!controller.signal.aborted)setNotice('pdf-error');} finally {if(pdfInFlight.current===controller){pdfInFlight.current=null;setPdfBusy(false);}}
  }
  function compareRow(m: EngineeringData['models'][number]) {
    const r: EngineeringResult = comparison(m);
    return <tr key={m.id} aria-current={m.id===model ? 'true':undefined}><th scope="row">{m.name}{m.id===model && <small>{t('Обрана','Selected')}</small>}</th><td>{format(r.capacity)}</td><td>{format(r.totalHours)}</td><td>{format(r.own?.perTonne)}</td><td>{r.warnings.includes('NO_PAYBACK')?t('Не досягається','Not reached'):formatPayback(r.paybackSeasons,en)}</td><td>{seasonFit(r)}</td><td><button type="button" className="text-link" onClick={()=>chooseModel(m.id)}>{t('Обрати','Select')} {m.name}</button></td></tr>;
  }
  const scopeNote = t('Попередня сценарна оцінка, не комерційна пропозиція. Окупність враховує лише ціну сушарки; монтаж, підключення, додаткове обладнання й амортизація не включені. Сервісний резерв 1% ціни за сезон потребує підтвердження. Витрата палива є розрахунковою, не паспортною.','Preliminary scenario estimate, not a commercial offer. Payback uses the dryer price only; installation, connections, additional equipment, and depreciation are excluded. The 1% per-season service allowance needs confirmation. Fuel consumption is calculated, not a rated specification.');
  const currency=t('грн','UAH');
  const printValue=(value:number|null|undefined,unit:string)=>value==null?'—':format(value)+' '+unit;
  function transferEstimate(id:string,estimate:Draft) {
    if(hasSavedScenario&&restore(serialized)&&!recent.some(row=>row.snapshot===serialized)){
      if(recent.length>=8&&!window.confirm(t('В історії вже 8 записів. Зберегти поточний розрахунок замість найстарішого й перейти до швидкої оцінки?','History contains 8 entries. Save the current calculation in place of the oldest and open this estimate?')))return;
      saveRecent([createSeason(serialized,''),...recent].slice(0,8));
    }
    rememberEdit('quick',true);
    setDraft({...estimate,priceModelId:id});
    setModelPrices({...modelPrices,[id]:estimate.dryerPrice});
    onModelChange(id);
    setHasSavedScenario(true);
    setOtherModel('');setShowComparison(false);setBaseline(null);
    setEditing(null);setTouched({});setAttempted(false);setNotice('');setLink('');
    goToStep(0);onOpenChange(true);
  }
  const buyerSummary=[
    'SAHARA '+selected?.name+' · '+data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']+' · '+format(input.volume)+' '+t('т','t'),
    t('Продуктивність','Output')+' — '+printValue(result.capacity,t('т/год','t/h')),
    t('Власне сушіння','Own drying')+' — '+printValue(result.ownSystemCost,currency),
    t('Елеватор','Elevator')+' — '+printValue(result.elevatorCost,currency),
    result.savings==null?t('Для порівняння заповніть відсутні дані про витрати.','Complete the missing costs to compare options.'):
      result.savings===0?t('Витрати однакові.','Costs are equal.'):
      (result.savings>0?t('За сезон ви заощадите ','You save per season · '):t('За сезон ви витратите додатково ','Extra cost per season · '))+printValue(Math.abs(result.savings),currency),
    result.warnings.includes('NO_PAYBACK')?t('За цих умов інвестиція не окупається.','Your investment does not pay back under these conditions.'):
      result.paybackSeasons==null?t('Для оцінки окупності бракує даних.','More data is needed to estimate payback.'):
      t('Інвестиція повернеться за умови повторення такого сезону. Кількість сезонів — ','Estimated seasons to recover your investment if conditions repeat — ')+formatPayback(result.paybackSeasons,en),
    ...(result.warnings.includes('SEASON_TOO_SHORT')?[warnings.SEASON_TOO_SHORT]:[])
  ];
  const calculatorActions=<div className="calculator-actions-row">
    <div className="calculator-tools">{previousEdit&&<button type="button" className="text-link" onClick={undoEdit}><RotateCcw size={16}/>{t("Скасувати останню зміну","Undo last change")}</button>}{baseline&&<span className="engineering-caption">{t("Сценарій A зафіксовано. Змініть дані для сценарію B.","Scenario A pinned. Edit inputs for scenario B.")}</span>}</div>
    <DialogClose className="text-link finder-return" onClick={()=>{returnToFinder.current=true;}}>{t('← До підбору сушарки','← Back to dryer finder')}</DialogClose>
    <button type="button" className="text-link calculator-browse-models" onClick={()=>{setPreviousEdit(null);setEditKey(null);onBrowseModels();}}>{t("Переглянути моделі — дані збережено","Browse models — inputs saved")}</button>
  </div>;
  const pairRows=pair.flatMap(id=>{
    const saved=restore(id);
    const entry=recent.find(r=>r.snapshot===id);
    return entry&&saved?[{input:buildInput(saved.draft,saved.modelId),name:entry.name.trim()}]:[];
  });
  const historyPanel=open&&<>
    {removed&&!recent.some(r=>r.snapshot===removed.row.snapshot)&&<div className="restore-season">
      <span>{t('Розрахунок видалено','Calculation deleted')}</span>
      <button type="button" className="text-link" onClick={()=>{
        const rows=recent.slice();
        rows.splice(removed.index,0,removed.row);
        saveRecent(rows);setRemoved(null);
      }}>{t('Скасувати видалення','Undo deletion')}</button>
    </div>}
    {recent.length>0&&<details className="engineering-details recent-seasons">
    <summary>{t('Останні розрахунки','Recent calculations')} ({recent.length})</summary>
    <p>{temporary?t('Зміни доступні лише до оновлення сторінки.','Changes last only until reload.'):t('До 8 останніх розрахунків у цьому браузері. Скидання видаляє історію.','Up to 8 recent calculations in this browser. Reset clears history.')}</p>
    {recent.length>1&&<p>{t('Оберіть два розрахунки для порівняння.','Select two calculations to compare.')} {pair.length}/2</p>}
    {recent.map((row,index)=>{
      const saved=restore(row.snapshot);
      if(!saved)return null;
      const crop=data.crops.find(c=>c.id===saved.draft.cropId);
      const title=[data.models.find(m=>m.id===saved.modelId)?.name,crop?.[en?'en':'uk'],saved.draft.volume+' '+t('т','t')].join(' · ');
      return <div key={row.snapshot} className="recent-row">
        <span>{title} · {new Date(row.date).toLocaleString(en?'en-GB':'uk-UA',{dateStyle:'short',timeStyle:'short'})}</span>
        <input maxLength={50} aria-label={t('Назва розрахунку','Calculation name')+' '+(index+1)}
          placeholder={t('Назвати розрахунок','Name this calculation')} value={row.name}
          onChange={e=>saveRecent(recent.map(item=>item===row?{...row,name:e.target.value}:item))}/>
        <button type="button" className="text-link" onClick={()=>{
          rememberEdit('history',true);setEditing(null);setLink('');setNotice('');setTouched({});setAttempted(false);
          setDraft(saved.draft);setModelPrices(saved.modelPrices);onModelChange(saved.modelId);setOtherModel('');goToStep(2);
        }}>{t('Відкрити','Open')}</button>
        {recent.length>1&&<button type="button" className="choose-season" aria-pressed={pair.includes(row.snapshot)}
          disabled={pair.length===2&&!pair.includes(row.snapshot)}
          onClick={()=>setPair(pair.includes(row.snapshot)?pair.filter(id=>id!==row.snapshot):[...pair,row.snapshot])}>
          {pair.includes(row.snapshot)?(pair.indexOf(row.snapshot)===0?'A ✓':'B ✓'):t('Порівняти','Compare')}
        </button>}
        <button type="button" className="text-link" onClick={()=>{setRemoved({row,index});saveRecent(recent.filter(item=>item!==row));}}>{t('Видалити','Delete')}</button>
      </div>;
    })}
    {pairRows.length===2&&<div className="scenario-comparison saved-comparison">
      <ScenarioComparison en={en} a={pairRows[0].input} b={pairRows[1].input} data={data}
        names={pairRows.map(({name},i)=>(i?'B':'A')+(name?' · '+name:''))}/>
    </div>}
  </details>}</>;
  const printSummary = open && mobileStep===2 && result.status!=='invalid' && typeof document!=='undefined';
  return <section id="calculator" className="section calculator-launcher">
    <div className="calculator-launch-card"><div><p className="eyebrow">{t('Калькулятор ефективності','Efficiency calculator')}</p><h2>{t('Чи вигідно вам купувати власну зерносушарку?','Would buying a grain dryer pay off for your farm?')}</h2><p className="buyer-intro">{t('Порівняйте витрати на власну сушарку й послуги елеватора за сезон.','Compare the seasonal cost of your own dryer with grain elevator fees.')}</p><details className="calculator-entry-details"><summary>{t('Що потрібно для розрахунку','What you need to calculate')}</summary><p className="calculator-entry-guide">{t('Швидкий розрахунок покаже час сушіння й витрати. У детальному можна змінити графік, врахувати доставку й завантажити PDF.','Quick estimate shows drying time and costs. Detailed calculation lets you adjust working hours, include delivery and download a PDF.')}</p><p className="calculator-payback-note">{t('Час сушіння можна оцінити без цін. Для окупності вкажіть також ціну сушарки.','You can estimate time without prices. For payback, include the dryer purchase price too.')}</p><p className="calculator-entry-guide">{t('Виберіть модель і культуру. Вкажіть масу зерна до сушіння. Для порівняння потрібні ціни на паливо й електроенергію та тариф елеватора.','Choose a model and crop, then enter the weight before drying. To compare costs, add fuel and electricity prices and the elevator rate.')}</p></details></div><button type="button" id="calculator-launch" className="button" onClick={event=>{event.currentTarget.focus();onOpenChange(true);}} aria-haspopup="dialog"><CalculatorIcon size={20}/>{hasSavedScenario?t('Продовжити мій розрахунок','Continue my calculation'):t('Детальний розрахунок','Detailed calculation')}<ArrowUpRight size={18}/></button>
      {(['quick','example'] as const).map(id=><button key={id} type="button" className="button button-secondary estimate-toggle"
        id={'toggle-'+id} aria-expanded={panel===id} aria-controls={'panel-'+id} onClick={()=>setPanel(panel===id?null:id)}>
        {id==='quick'?t('Швидкий розрахунок','Quick estimate'):t('Спробувати на прикладі','Try an example')}
      </button>)}
      <section className="estimate-panel" id="panel-quick" aria-labelledby="toggle-quick" hidden={panel!=='quick'}><QuickSeason en={en} saved={hasSavedScenario} transfer={transferEstimate}/></section>
      <section className="estimate-panel" id="panel-example" aria-labelledby="toggle-example" hidden={panel!=='example'}><SeasonExample en={en}/></section>
    </div>
    {printSummary && createPortal(
      <article className="model-print-sheet calculator-print-sheet">
        <p>ARQON · SAHARA</p>
        <h1>{t('Ваш сезон','Your season')} · {selected?.name} · {data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']}</h1>
        <p>{result.status==='ready'?t('Попередня оцінка','Preliminary estimate'):t('Доступний частковий розрахунок','Partial calculation available')}</p>

        <h2>{t('Умови цього розрахунку','Conditions for this calculation')}</h2>
        <table><tbody>{[
          [t('Обсяг зерна','Grain volume'),printValue(input.volume,t('т','t'))],
          [t('Вологість до → після','Moisture before → after'),draft.initialMoisture+'% → '+draft.finalMoisture+'%'],
          [t('Робочий графік','Operating schedule'),draft.dailyHours+' '+t('год/добу','h/day')],
          [fuel[en?'en':'uk'],printValue(input.fuelPrice,currency+'/'+fuelUnit)],
          [t('Електроенергія','Electricity'),printValue(input.electricityPrice,currency+t('/кВт·год','/kWh'))],
          [labels.ELEVATOR_TARIFF,printValue(input.elevatorTariff,draft.elevatorBasis==='tonne-point'?t('грн/т-%','UAH/t-%'):t('грн/т','UAH/t'))],
          [labels.INVESTMENT,printValue(input.dryerPrice,currency)],
        ].map(([label,value])=><tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody></table>
        <h2>{t('Результати','Results')}</h2>
        <table><tbody>{[
          [t('Продуктивність за висушеним зерном','Dried grain capacity'),printValue(result.capacity,t('т/год','t/h'))],
          [t('Тривалість власного сушіння','Own drying duration'),printValue(result.own?.days,t('діб','days'))],
          [t('Собівартість сушіння','Drying cost'),printValue(result.own?.perTonne,t('грн/т','UAH/t'))],
          [t('Власна сушарка','Own dryer'),printValue(result.ownSystemCost,currency)],
          [t('Елеватор','Elevator'),printValue(result.elevatorCost,currency)],
          [t('Економія за сезон','Seasonal savings'),printValue(result.savings,currency)],
          [t('Окупність','Payback'),result.warnings.includes('NO_PAYBACK')?t('Не досягається','Not reached'):result.paybackSeasons==null?'—':formatPayback(result.paybackSeasons,en)+' '+t('сезонів','seasons')],
        ].map(([label,value])=><tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody></table>
        {missingItems.length>0&&<p>{t('Бракує даних','Missing information')} · {missingItems.map(item=>item.label).join(' · ')}</p>}
        {result.warnings.map(code=><p key={code}>{warnings[code]}</p>)}
        <p>{scopeNote}</p>
      </article>, document.body)}
    <Dialog open={open} onOpenChangeComplete={value=>{
      if(!value&&returnToFinder.current){
        returnToFinder.current=false;
        const finder=document.getElementById('products');
        finder?.scrollIntoView({block:'start',behavior:'instant'});
        finder?.querySelector<HTMLElement>('.dryer-finder h2')?.focus({preventScroll:true});
      }
      if(value&&choice){
        rememberEdit('finder',true);
        setDraft(d=>({...d,...choice}));setHasSavedScenario(true);setEditing(null);setTouched({});setAttempted(false);setNotice('');setLink('');
        clearChoice();goToStep(0);return;
      }
      if(value&&faqTarget){
        clearTarget();
        if(faqTarget==='calc-share')setMobileStep(2);
        focusField(faqTarget);
        return;
      }
      if(value){const body=document.querySelector('.calculator-window-body');if(body && !body.contains(document.activeElement))body.scrollTop=savedScroll.current;}}} onOpenChange={value=>{if(!value){clearChoice();clearTarget();cancelPdf();setFocusTarget(null);setLeadInput(null);setPdfOpen(false);setClientName('');setClientContact('');}onOpenChange(value);}}><DialogContent className="engineering-calculator calculator-window calculator-wizard" showCloseButton={false}>
      <div className="calculator-window-heading"><div><DialogTitle>{t('Калькулятор ефективності','Efficiency calculator')}</DialogTitle><DialogDescription>{t('Дізнайтеся час сушіння й порівняйте витрати з елеватором.','Estimate drying time and compare your costs with an elevator.')}</DialogDescription></div><DialogClose className="modal-close" aria-label={t('Закрити калькулятор','Close calculator')}/></div>
      <ol className="calculator-progress" aria-label={t('Кроки калькулятора','Calculator steps')}>{[t('Зерно та модель','Grain and model'),t('Ціни й витрати','Prices and costs'),t('Результат','Results')].map((label,index)=><li key={label} data-complete={index<mobileStep} aria-current={mobileStep===index?'step':undefined}><button type="button" aria-current={mobileStep===index?'step':undefined} onClick={()=>{if(index===mobileStep)return;if(index===2)viewResults();else if(index===0||!revealError('#calculator-inputs [data-step="0"]'))goToStep(index);}}><span>{index<mobileStep?<Check size={16} aria-label={t('Пройдено','Completed')}/>:index+1}</span>{label}</button></li>)}</ol>
      <div className="calculator-context" aria-label={t('Обрані умови','Selected conditions')}><strong>{selected?.name}</strong><span>{data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']}</span><span>{format(input.volume)} {t('т','t')}</span><span>{draft.initialMoisture}% → {draft.finalMoisture}%</span></div>
      <div className="calculator-window-body" onScroll={event=>{if(open)savedScroll.current=event.currentTarget.scrollTop;}}>
      {(mobileStep!==2||result.status==='invalid')&&calculatorActions}<h3 id="calculator-step-title" className="sr-only" tabIndex={-1}>{t(`Крок ${mobileStep+1} з 3`,`Step ${mobileStep+1} of 3`)}</h3>
    <div className="calculator" data-editing={mobileStep!==2}>
      <div className="calc-fields" id="calculator-inputs" hidden={mobileStep===2}>
        <CompactDisclosure maxWidth={1000} className="calculator-instructions" label={t('Як заповнити','How to fill in')}>
        <p className="engineering-caption">{t('Поля з * потрібні для повного розрахунку. Якщо ціни ще невідомі, залиште їх порожніми — покажемо доступний частковий результат.','Fields marked * are needed for a full calculation. Leave unknown prices blank to see the available partial results.')}</p>
        {mobileStep===0&&<p className="calculator-step-guide">{t('Оберіть модель і культуру. Вкажіть масу зерна до сушіння та кількість робочих годин на добу. Час побачите одразу.','Choose a model and crop. Enter the wet grain weight and working hours per day to see drying time immediately.')}</p>}
        {mobileStep===1&&<p className="engineering-caption">{t('Для оцінки часу ціни можна пропустити. Для порівняння витрат додайте свої тарифи.','Skip prices for a time estimate. Enter your rates to compare costs.')}</p>}
        </CompactDisclosure>
        {mobileStep===0&&historyPanel}
        <fieldset className="calc-group" data-step="0" hidden={mobileStep!==0}><legend><Wheat size={18}/>{t('01 — Зерно та модель','01 — Grain and model')}</legend><div className="fields">
          {select('calc-model',t('Модель сушарки','Dryer model'),model,data.models.map(m=>{
            const rate=open?(m.id===model?result.capacity:comparison(m).capacity):null;
            return {value:m.id,label:rate==null?m.name:m.name+' · '+format(rate)+t(' т/год',' t/h')};
          }),chooseModel)}
          {select('calc-crop',t('Культура','Crop'),draft.cropId,data.crops.map(c=>{
            const regime=selected?.reference.find(row=>row.cropId===c.id);
            const cropName=c[en?'en':'uk'];
            const label=regime ? cropName+' · '+(c.maxIncomingMoisture ?? regime.input)+'% → '+regime.output+'%' : cropName;
            return {value:c.id,label};
          }),applyReference)}
          {numeric('dailyHours',t('Робочих годин на добу','Operating hours per day'),true)}
          {numeric('volume',t('Прогнозований урожай за сезон, т','Forecast total seasonal harvest, t'),true)}
        </div>
        {mobileStep===0&&result.status!=='invalid'&&result.own?.hours!=null&&<output className="time-preview">
          {t('Час сушіння вашого зерна','Drying time for your grain')} · <b>{format(result.own.hours)} {t('год','h')}</b>
          {result.own.days!=null&&<> ({format(result.own.days)} {t('діб за цим графіком','days on this schedule')})</>}
        </output>}
        {mobileStep===0&&result.status!=='invalid'&&result.own?.hours!=null&&priceKeys.every(key=>!draft[key])&&
          <button type="button" className="text-link time-only" onClick={viewResults}>{t('Показати результат без цін','See results without prices')} →</button>}
        {reference && <div className="engineering-reference"><p>{data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']}: <b className="moisture-readout"><span>{draft.initialMoisture}%</span> → <span>{draft.finalMoisture}%</span></b></p><p className="engineering-caption">{t('Початкова → кінцева вологість. Режим змінюється автоматично разом із культурою.','Incoming → final moisture. The regime changes automatically with the crop.')}</p><details className="calculator-help"><summary>{t('Що означають вологість і т/год?','What do moisture and t/h mean?')}</summary><p>{t('Вхідна вологість — частка води в зерні до сушіння; кінцева — після сушіння. т/год висушеного зерна — маса продукту після сушіння за одну годину, а не маса вологого зерна на вході.','Incoming moisture is the water content before drying; final moisture is the water content after drying. t/h dried grain is the mass produced after drying per hour, not the incoming wet grain mass.')}</p></details>{result.capacity!==null&&<p>{t('Продуктивність за даними виробника','Manufacturer capacity')}: <b>{result.capacity} {t('т/год висушеного зерна','t/h dried grain')}</b></p>}{result.missing.includes('CAPACITY_CURVE')&&<p>{t('Продуктивність для оновленої вологості ще уточнюється. Баланс зерна розраховано; час, повна собівартість та окупність з’являться після підтвердження даних виробником.','Capacity for the updated moisture is pending confirmation. Grain balance is calculated; duration, full cost and payback will be available once manufacturer data is confirmed.')}</p>}</div>}</fieldset>
        <div data-step="1" hidden={mobileStep!==1}>

          <label className="price-progress">
            <span>{t('Основні ціни й тарифи','Key prices and rates')} · {priceCount}/{priceKeys.length}</span>
            <progress value={priceCount} max={priceKeys.length}/>
          </label>
          <div className="calculator-price-grid"><fieldset className="calc-group"><legend><Fuel size={18}/>{t('Енергоносії','Energy')}</legend><div className="fields">
          {select('eng-fuel',t('Паливо для розрахунку','Scenario fuel'),draft.fuelId,data.fuels.map(f=>({value:f.id,label:f[en?'en':'uk']})),value=>{setEditKey(null);rememberEdit('fuel',true);setHasSavedScenario(true);setDraft(d=>({...d,fuelId:value,fuelPrice:''}));})}
          {numeric('fuelPrice',`${t('Ціна палива','Fuel price')}, ${t('грн','UAH')}/${fuelUnit}`,true)}
          {numeric('ambientTemperature',t('Температура довкілля, °C','Ambient temperature, °C'),true)}
          {numeric('electricityPrice',t('Електроенергія, грн/кВт·год','Electricity, UAH/kWh'),true)}
        </div><details className="calculator-help"><summary id="calc-method">{t('Як рахуємо','How we calculate')}</summary><p className="engineering-caption">{t('ККД: газ і дизель — 90%, щепа — 65%. Тепловтрати 5%, потім рекуперація 20%. Нагрів сухої речовини до 50 °C. Для соняшнику — до 45 °C. Електрична потужність уже враховує коефіцієнт 0,8. Витрата розрахункова, не паспортна.','Efficiency: gas/diesel 90%, wood chips 65%. Apply 5% losses, then 20% recovery. Dry matter heated to 50 °C. Sunflower is heated to 45 °C. Electrical power already includes the 0.8 factor. Consumption is calculated, not a rated specification.')}</p><p className="engineering-caption">{t('Рекуперація — повторне використання частини тепла в процесі сушіння. ККД показує, яка частка енергії палива використовується корисно.','Heat recovery reuses part of the heat in the drying process. Efficiency describes the share of fuel energy put to useful work.')}</p></details>
        </fieldset>
        <fieldset className="calc-group"><legend><CalculatorIcon size={18}/>{t('Порівняння з елеватором','Elevator comparison')}</legend><div className="fields">
          <fieldset className="engineering-tariff-options"><legend>{t('Одиниця тарифу елеватора','Elevator billing unit')}</legend>{(['tonne-point','tonne'] as const).map(basis=><label key={basis}><input type="radio" name="elevator-basis" value={basis} checked={draft.elevatorBasis===basis} onChange={()=>set('elevatorBasis',basis)}/>{basis==='tonne-point'?t('грн/т-%','UAH/t-%'):t('грн/т','UAH/t')}</label>)}</fieldset>
          {numeric('elevatorTariff',t('Тариф сушіння на елеваторі','Elevator drying tariff') + (draft.elevatorBasis==='tonne-point' ? t(', грн/т-%', ', UAH/t-%') : t(', грн/т', ', UAH/t')),true)}

        </div></fieldset>
        <fieldset className="calc-group"><legend>{t('Ціна сушарки','Dryer price')}</legend><div className="fields">
          {numeric('dryerPrice',t(`Вартість сушарки ${selected?.name??model}, грн`,`Dryer price ${selected?.name??model}, UAH`),true)}
</div><details className="calculator-help"><summary>{t('Умови вартості обладнання','Equipment pricing terms')}</summary><p className="engineering-caption">{t('Ціни обладнання уточнюються. Вкажіть отриману пропозицію або залиште поля порожніми для часткового розрахунку. Порівнюйте всі суми на однаковій основі щодо ПДВ.','Equipment prices are pending. Enter a received quote or leave the field blank for partial results. Compare all amounts on the same VAT basis.')}</p></details></fieldset>
        </div>
        <details className="calc-advanced">
          <summary><span>{t('Розширені налаштування','Advanced settings')}
            {(draft.serviceEnabled||draft.delayedSale||[draft.elevatorDistanceKm,draft.elevatorOtherPerTonne,draft.ownOtherPerTonne,draft.operatorPerHour,draft.availableHours].some(value=>(number(value)??0)>0))&&
              <span className="condition-summary">{t(' · Враховано в розрахунку',' · Included in calculation')}</span>}
          </span></summary>
          <p className="calculator-step-guide">{t('Ці розділи заповнюйте, лише якщо вони стосуються вашого господарства. Для звичайного сушіння власного зерна послуги та відкладений продаж вмикати не потрібно.','Complete these sections only if they apply to your farm. For ordinary drying of your own grain, leave services and delayed sale switched off.')}</p>
        <details className="engineering-details"><summary>{t('Послуги іншим господарствам','Services for other farms')}{draft.serviceEnabled && <span className="condition-summary">{t(' · Увімкнено',' · Enabled')}{Number(draft.serviceVolume)>0?` · ${format(Number(draft.serviceVolume))} ${t('т','t')}`:''}</span>}</summary>
          <p className="engineering-caption">{t('Увімкніть, якщо плануєте за плату сушити зерно інших господарств.','Enable this if you plan to dry grain for other farms for a fee.')}</p>{checkbox('serviceEnabled',t('Сушити зерно для інших господарств','Dry grain for other farms'))}
          {draft.serviceEnabled && <><div className="fields">{numeric('serviceVolume',t('Стороннє зерно за сезон, т','Service grain per season, t'),true)}{numeric('serviceTariff',t('Тариф послуги, грн/т вхідного зерна','Service tariff, UAH/t of incoming grain'),true)}</div><p className="engineering-caption">{t('Для послуги застосовується та сама культура й вологість. Виручка та прибуток рахуються окремо від власного зерна.','Service uses the same crop and moisture. Revenue and profit are separate from your own grain.')}</p></>}
        </details>
        <details className="engineering-details"><summary>{t('Доставка на елеватор власним транспортом','Delivery to the elevator with your own truck')}{number(draft.elevatorDistanceKm)!==null&&Number(draft.elevatorDistanceKm)>0&&<span className="condition-summary"> · {format(Number(draft.elevatorDistanceKm))} {t('км','km')}</span>}</summary><div className="fields">
          {numeric('elevatorDistanceKm',t('Відстань в один бік, км (крок 5)','One-way distance, km (step 5)'),true)}
          {Number(draft.elevatorDistanceKm)>0 && <>{numeric('truckPayloadTonnes',t('Вантажність автомобіля, т','Truck payload, t'),true)}{numeric('truckLitresPer100Km',t('Витрата дизеля, л/100 км','Diesel consumption, L/100 km'),true)}{numeric('transportDieselPrice',t('Дизель для транспорту, грн/л','Transport diesel, UAH/L'),true)}{numeric('driverPerTrip',t('Оплата водія за рейс туди й назад, грн','Driver pay per round trip, UAH'),true)}</>}
        </div><p className="engineering-caption">{t('Враховуємо цілі рейси туди й назад. 0 км — доставка не включена. Вкажіть витрату дизеля для повного рейсу з урахуванням завантаження.','Counts whole round trips. 0 km excludes delivery. Enter average diesel consumption for the entire trip, including the loaded leg.')}</p></details>
        <details className="engineering-details"><summary>{t('Витрати, сезон і продаж зерна','Costs, season and grain sales')}{(draft.delayedSale||['elevatorOtherPerTonne','ownOtherPerTonne','operatorPerHour','availableHours'].some(key=>Number(draft[key as keyof Draft])>0))&&<span className="condition-summary">{t(' · Заповнено',' · Configured')}{draft.delayedSale?t(' · Відкладений продаж',' · Delayed sale'):''}</span>}</summary><div className="fields">
          {numeric('elevatorOtherPerTonne',t('Елеватор: інші витрати без доставки, грн/т','Elevator: other costs excluding delivery, UAH/t'))}
          {numeric('ownOtherPerTonne',t('Власна система: інші витрати сушіння, грн/т','Own system: other drying costs, UAH/t'))}
          {numeric('operatorPerHour',t('Оператор, грн/год (необов’язково)','Operator, UAH/h (optional)'))}
          {numeric('availableHours',t('Доступний час сезону, год (необов’язково)','Available seasonal hours (optional)'))}
        </div><p className="engineering-caption">{t('Додаткові витрати за весь сезон на тонну вхідного власного зерна; за замовчуванням не враховані (0).','Additional full-season costs per tonne of your incoming grain; excluded by default (0).')}</p>
        <p className="engineering-caption">{t('Увімкніть наступну опцію, якщо плануєте зберігати зерно й продати його пізніше.','Enable the option below if you plan to store grain and sell it later.')}</p>{checkbox('delayedSale',t('Порівняти продаж зараз і після зберігання','Compare immediate and delayed sale'))}
        {draft.delayedSale && <><div className="fields">{numeric('currentGrainPrice',t('Ціна продажу зараз, грн/т','Immediate sale price, UAH/t'),true)}{numeric('futureGrainPrice',t('Очікувана ціна після зберігання, грн/т','Expected later price, UAH/t'),true)}{numeric('storageCostPerTonne',t('Зберігання та супутні витрати, грн/т сухого зерна','Storage and related costs, UAH/t dried grain'),true)}</div><p className="engineering-caption">{t('Потенційний ефект, не гарантований прибуток. Врахуйте зберігання, вентиляцію, електроенергію, контроль, очікувані втрати й вартість оборотних коштів. Не дублюйте ці витрати в інших полях.','Potential effect, not guaranteed profit. Include storage, ventilation, electricity, monitoring, expected losses and working-capital costs. Do not duplicate these costs in other fields.')}</p></>}
        </details>
        </details>
        </div>
      </div>
      {mobileStep!==2 && <aside className="calculator-live-summary" aria-label={t('Короткий результат','Quick results')}>
        <p className="eyebrow">{t('Ваш сезон','Your season')}</p><h3>{selected?.name} · {data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']}</h3>
        <p className="engineering-status" data-status={result.status}>{result.status==='invalid'?t('Перевірте введені дані','Check your inputs'):result.status==='ready'?t('Попередня оцінка','Preliminary estimate'):t('Доступний частковий розрахунок','Partial calculation available')}</p>
        {result.status==='invalid'?<p className="error">{result.warnings.map(k=>warnings[k]||warnings.INVALID_INPUT).join(' ')}</p>:<><dl className="engineering-metrics live-primary-metrics" aria-live="polite">{metric(t("Продуктивність за висушеним зерном","Dried grain capacity"),result.capacity,t("т/год","t/h"))}{metric(t("Тривалість власного сушіння","Own drying duration"),result.own?.days,t(`діб по ${draft.dailyHours} год`,`days at ${draft.dailyHours} h/day`))}</dl><dl className="engineering-metrics engineering-outcomes" aria-live="polite">
            {metric(t('Собівартість сушіння','Drying cost'),result.own?.perTonne,t('грн/т','UAH/t'))}
            {metric(t('Економія за сезон','Seasonal savings'),result.savings,t('грн/сезон','UAH/season'))}
            {result.warnings.includes('NO_PAYBACK')?<div data-value-state="negative"><dt>{t('Окупність','Payback')}</dt><dd className="engineering-no-payback">{t('Не досягається','Not reached')}</dd></div>:metric(t('Окупність','Payback'),result.paybackSeasons,t('сезонів','seasons'))}
          </dl>{result.missing.length>0&&<p className="engineering-caption">{t('Прочерк означає, що даних для показника поки недостатньо.','A dash means there is not enough data for that result yet.')}</p>}</>}
        <button type="button" className="text-link" onClick={viewResults}>{t('Переглянути повний результат','View full results')}<ArrowUpRight size={18}/></button>
      </aside>}
      <aside className="result engineering-result" id="calculator-result" hidden={mobileStep!==2} tabIndex={-1} aria-busy={pdfBusy} aria-label={t('Результати','Results')}>
        <div className="season-heading"><p className="result-label">{t('Ваш сезон','Your season')}</p><h3 className="result-model">{selected?.name} <span>· {data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']}</span></h3>

        <p className="engineering-status" data-status={result.status}>{result.status==='invalid' ? t('Перевірте введені дані','Check your inputs') : result.status==='ready' ? t('Попередня оцінка','Preliminary estimate') : t('Доступний частковий розрахунок','Partial calculation available')}</p>
        {result.status==='partial'&&missingItems.length>0&&<button type="button" className="text-link missing-jump" onClick={()=>focusField('missing-summary')}>
          {t('Чого бракує','Missing data')} ({missingItems.length}) ↓
        </button>}
        </div>
        {result.status==='invalid' ? <p className="error" role="alert">{result.warnings.map(k=>warnings[k] || warnings.INVALID_INPUT).join(' ')}</p> : <>
          {result.warnings.includes('SEASON_TOO_SHORT')&&result.totalHours!==null&&input.availableHours!==null&&
            <div className="season-shortfall">
              <strong>{warnings.SEASON_TOO_SHORT}</strong>
              <span>{t('Бракує','Short by')} {new Intl.NumberFormat(en?'en':'uk',{maximumFractionDigits:1}).format(Math.ceil((result.totalHours-input.availableHours)*10)/10)} {t('год','h')}</span>
              <button type="button" className="text-link" onClick={()=>focusField('eng-availableHours')}>{t('Змінити час сезону','Edit seasonal hours')}</button>
            </div>}
          {result.savings==null&&<p className="buyer-verdict">{result.own?.hours!=null?t('Щоб висушити ваш урожай, потрібно близько ','Your harvest needs about ')+format(result.own.hours)+t(' год роботи. Для порівняння витрат додайте ціни.',' hours of drying. Add prices to compare costs.'):
            t('Доступний баланс зерна. Для оцінки часу бракує даних про продуктивність.','Grain balance is available. Timing needs confirmed output data.')}</p>}
          {mobileStep===2&&<SeasonDifference en={en} result={result}/>}
          <div className="season-overview">
          <dl className="engineering-metrics engineering-primary-metrics" aria-live="polite">
            {metric(t('Продуктивність за висушеним зерном','Dried grain capacity'),result.capacity,t('т/год','t/h'))}
            {metric(t('Тривалість власного сушіння','Own drying duration'),result.own?.days,t(`діб по ${draft.dailyHours} год`,`days at ${draft.dailyHours} h/day`))}
          </dl>


          </div>
          <dl className="engineering-metrics engineering-outcomes">
          {metric(t('Собівартість сушіння','Drying cost'),result.own?.perTonne,t('грн/т','UAH/t'),t('Витрати на сушіння однієї тонни вхідного зерна за введених умов.','Drying cost for one tonne of incoming grain under your entered conditions.'))}
          {metric(t('Економія за сезон','Seasonal savings'),result.savings,t('грн/сезон','UAH/season'),t('Різниця між витратами на елеватор і власну систему для вашого обсягу. Від’ємне значення означає, що власна система дорожча.','The difference between elevator and own-system costs for your volume. A negative value means the own system costs more.'))}
          {result.warnings.includes('NO_PAYBACK')?<div data-value-state="negative"><dt>{t('Окупність','Payback')}</dt><dd className="engineering-no-payback">{t('Не досягається','Not reached')}<span className="metric-explanation">{t('За введених умов економія на власному зерні не є додатною, тому вона не повертає інвестицію.','Under the entered conditions, own-grain savings are not positive, so they do not recover the investment.')}</span></dd></div>:metric(t('Окупність','Payback'),result.paybackSeasons,t('сезонів','seasons'),t('Скільки сезонів із такими самими умовами потрібно для повернення врахованих інвестицій за рахунок економії на власному зерні. Сезон не обов’язково дорівнює року.','The number of seasons with the same conditions needed to recover the included investment through savings on your own grain. A season is not necessarily a year.'))}
        </dl>
        {result.paybackSeasons!=null&&result.roiPerSeason!=null&&result.roiPerSeason>0&&
          <div className="season-recovery">
            <span>{t('Частка інвестиції, яку покриває економія за один сезон','Investment covered by one season of savings')}</span>
            <strong>{result.roiPerSeason>=100?'100':result.roiPerSeason<0.1?t('< 0,1','< 0.1'):result.roiPerSeason>99.9?t('> 99,9','> 99.9'):format(result.roiPerSeason,1)}%</strong>
            <progress aria-hidden="true" max={100} value={Math.min(100,result.roiPerSeason)}/>
          </div>}
        {mobileStep===2&&calculatorActions}
        {mobileStep===2&&result.savings!=null&&<details className="cost-breakdown engineering-details">
          <summary>{t('Витрати за сезон і порівняння з елеватором','Season costs and elevator comparison')}</summary>
          <CostGuide en={en} result={result} input={input}/>
        </details>}
          <details className="buyer-summary">
            <summary>{t('Підсумок для покупця','Buyer summary')} · {selected?.name}</summary>
            <ul>{buyerSummary.map(line=><li key={line}>{line}</li>)}</ul>
            <p>{t('Риска означає, що даних для оцінки бракує. Окупність рахуємо за економією на власному зерні.','A dash means data is missing. Payback uses savings on your own grain.')}</p>
          </details>
          {result.status==='partial'&&<details className="calculator-help result-available"><summary>{t("Що вже розраховано","What is already calculated")}</summary><p className="calculator-step-guide">{t('Уже доступно: ','Already available: ')}{[result.own?t('баланс зерна','grain balance'):null,result.own?.hours!=null?t('час сушіння','drying time'):null,result.own?.perTonne!=null?t('собівартість сушіння','drying cost'):null,result.savings!=null?t('порівняння з елеватором','comparison with an elevator'):null].filter(Boolean).join(' · ')}. {t('Для решти показників дивіться перелік нижче.','For the remaining results, see the list below.')}</p></details>}

        {open&&mobileStep===2&&<SeasonInsights fuelUnit={fuelUnit} key={serialized} en={en} input={input} result={result} model={selected?.name??model} data={data}/>}
        {mobileStep===2&&historyPanel}
        <details className="engineering-details result-conditions"><summary>{t('Умови цього розрахунку','Conditions for this calculation')}</summary><dl><div><dt>{t('Обсяг зерна','Grain volume')}</dt><dd>{format(input.volume)} {t('т','t')}</dd></div><div><dt>{t('Вологість до → після','Moisture before → after')}</dt><dd>{draft.initialMoisture}% → {draft.finalMoisture}%</dd></div><div><dt>{t('Робочий графік','Operating schedule')}</dt><dd>{draft.dailyHours} {t('год/добу','h/day')}</dd></div></dl><button type="button" className="text-link" onClick={()=>goToStep(0)}>{t('Редагувати умови','Edit conditions')}</button></details>
          {missingItems.length>0 && <details className="engineering-details missing-inputs" open>
            <summary id="missing-summary">{t('Що потрібно для повного розрахунку','What is needed for a complete calculation')} ({missingItems.length})</summary>
            <ul>{missingItems.map(({id,label},index) => <li key={id || label}>
              <span id={'missing-label-'+index}>{label}</span>
              {id ? <button type="button" className="text-link" aria-describedby={'missing-label-'+index} onClick={()=>focusField(id)}>{t('Заповнити','Enter value')}</button>
                : <p className="engineering-caption">{t('Потрібне підтвердження виробника. Додаткових полів для вас немає.','Manufacturer confirmation is needed. There are no additional fields for you to complete.')}</p>}
            </li>)}</ul>
          </details>}
          {result.own&&<figure className="engineering-balance"><figcaption>{t('Баланс власного зерна','Own grain balance')}<strong>{format(result.own.rawKg/1000)} {t('т до сушіння','t before drying')}</strong></figcaption><div className="engineering-balance-bar" aria-hidden="true"><span style={{width:(result.own.finalKg/result.own.rawKg*100)+'%'}}/><span style={{width:(result.own.waterKg/result.own.rawKg*100)+'%'}}/></div><div className="engineering-balance-key"><p><i/>{t('Після сушіння','After drying')}<b>{format(result.own.finalKg/1000)} {t('т','t')}</b></p><p><i/>{t('Видалена вода','Water removed')}<b>{format(result.own.waterKg/1000)} {t('т','t')}</b></p></div></figure>}


          <details className="engineering-details engineering-financial-details">
            <summary>{t('Як пораховано','How it is calculated')}</summary>
          <dl className="engineering-metrics engineering-financial">
            {financialMetric(t('Розрахункове паливо на тонну вхідного зерна','Calculated fuel per incoming tonne'),result.own?.fuelQuantity==null?null:result.own.fuelQuantity/input.volume,fuelUnit+t('/т','/t'))}
            {financialMetric(t('Паливо за сезон','Seasonal fuel cost'),result.own?.fuelCost,t('грн','UAH'))}
            {financialMetric(t('Електроенергія за сезон','Seasonal electricity cost'),result.own?.electricityCost,t('грн','UAH'))}
            {financialMetric(t('Оплата оператора','Operator wages'),result.own?.operatorCost,t('грн','UAH'))}
            {financialMetric(t('Обслуговування: 1% ціни за сезон','Maintenance: 1% of price per season'),result.own?.fixedCost,t('грн','UAH'))}
            {financialMetric(t('Собівартість сушіння','Drying cost'),result.own?.perTonne,t('грн/т','UAH/t'))}
            {financialMetric(t('Економія на власному зерні','Own grain savings'),result.savings,t('грн/сезон','UAH/season'))}
            {draft.serviceEnabled && financialMetric(t('Виручка від послуг (до витрат)','Service revenue (before costs)'),result.serviceRevenue,t('грн','UAH'))}
            {draft.serviceEnabled && financialMetric(t('Чистий прибуток від послуг','Net service profit'),result.serviceProfit,t('грн','UAH'))}
            {draft.delayedSale && financialMetric(t('Потенційний ефект відкладеного продажу','Potential delayed-sale effect'),result.priceEffect,t('грн','UAH'))}
            {financialMetric(t('Сумарний потенційний ефект','Combined potential effect'),result.economicEffect,t('грн/сезон','UAH/season'))}
            {financialMetric(t('Окупність на власному зерні','Own grain payback'),result.paybackSeasons,t('сезонів','seasons'))}
          </dl></details>{result.missing.length>0&&<p className="engineering-pending">{t('Прочерк означає, що даних для показника поки недостатньо. Вище вказано, що потрібно додати.','A dash means there is not enough data for that result yet. See the specific requirements above.')}</p>}
          {result.warnings.filter(code=>code!=='SEASON_TOO_SHORT').map(code=><p key={code} className="notice">{warnings[code]}</p>)}

          <details className="calculator-help"><summary>{t('Припущення та обмеження розрахунку','Calculation assumptions and limitations')}</summary><p className="engineering-caption">{t('Окупність враховує лише ціну сушарки; монтаж, підключення та додаткове обладнання не включені. Обслуговування: 1% ціни сушарки за сезон. Амортизація не враховується. Зарплата оператора включається лише за наявності введеного тарифу. Маса розрахована без втрат сухої речовини. Продуктивність доступна лише для наданих виробником режимів. Прочерк означає відсутні дані, а не нульові витрати.','Payback uses the dryer price only; installation, connections and additional equipment are excluded. Maintenance: 1% of dryer price per season. Depreciation is excluded. Operator wages are included only when a rate is entered. Mass assumes no dry-matter loss. Capacity is available only for manufacturer-supplied regimes. A dash means missing data, not zero costs.')}</p></details>

          <p className="engineering-caption engineering-scope-note" role="note">{scopeNote}</p>
          <details className="engineering-details"><summary>{t('Матеріальний баланс та енергія','Material balance and energy')}</summary><dl className="engineering-metrics">
            {metric(t('Суха речовина','Dry matter'),result.own?.dryMatterKg,t('кг','kg'))}{metric(t('Енергія палива з урахуванням ККД','Fuel energy including efficiency'),result.own?.burnerMJ,t('МДж','MJ'))}
            {metric(t('Паливо для власного зерна','Fuel for own grain'),result.own?.fuelQuantity,fuelUnit)}{metric(t('Електроенергія для власного зерна','Electricity for own grain'),result.own?.electricityKwh,t('кВт·год','kWh'))}
            {metric(t('Загальний час із послугами','Total time including service'),result.totalHours,t('год','h'))}{metric(t('Інвестиції','Investment'),result.investment,t('грн','UAH'))}
            {metric(t('ROI за сезон','ROI per season'),result.roiPerSeason,'%')}
          </dl></details>
        </>}
        <div className="engineering-actions">{site.calculationEndpoint.startsWith('https://') && localText(site.privacy,en) && <button type="button" className="button" disabled={result.status==='invalid'} onClick={()=>setLeadInput({...input})}>{t('Отримати персональний звіт','Get personalized report')}</button>}<button type="button" className="button button-secondary" onClick={()=>{
          setShowComparison(!showComparison);
          if(!showComparison)requestAnimationFrame(()=>{
            const panel=document.getElementById('engineering-comparison');
            panel?.focus({preventScroll:true});
            panel?.scrollIntoView({block:'start',behavior:'instant'});
          });
        }} aria-expanded={showComparison} aria-controls="engineering-comparison">{t('Порівняти моделі','Compare models')}<ArrowUpRight size={18}/></button>
        <button type="button" className="button" disabled={pdfBusy || result.status==='invalid'} onClick={()=>{setNotice('');setPdfOpen(true);}}>{pdfBusy?t('Готуємо PDF…','Preparing PDF…'):t('Завантажити розширений PDF','Download detailed PDF')}<Download size={18}/></button></div>
        {pdfFile&&pdfFile.scenario===serialized&&pdfFile.en===en&&<div className="pdf-download-ready"><output>{t('PDF сформовано. Завантаження розпочато.','PDF generated. Download started.')}</output><a className="text-link" href={pdfFile.url} download={pdfFile.filename}>{t('Зберегти останній сформований PDF','Save the last generated PDF')}</a></div>}
        <p className="engineering-caption">{t('PDF містить параметри, розклад витрат, пояснення енерговитрат та окремі сценарії окупності. Файл завантажується на ваш пристрій. Це не комерційна пропозиція.','The PDF includes inputs, cost and energy breakdowns, and separate payback scenarios. It downloads to your device. It is not a commercial offer.')}</p>
      {pdfBusy && <output className="engineering-pdf-status" aria-live="polite">{t('Готуємо PDF…','Preparing PDF…')}</output>}
      </aside>
    </div>
    <div className="scenario-tools" hidden={mobileStep!==2}>
      <button type="button" className="button button-secondary" disabled={!printSummary} onClick={()=>window.print()}>{t('Друкувати підсумок','Print summary')}</button><button id="calc-share" type="button" className="button button-secondary" onClick={share} disabled={result.status==='invalid'||shareBusy} aria-busy={shareBusy}>{shareBusy?t('Копіюємо…','Copying…'):t('Поділитися сценарієм','Share scenario')}</button><CalculationBrief summary={buyerSummary} input={input} en={en} modelName={selected?.name||model} cropName={data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']||draft.cropId} fuelName={fuel[en?'en':'uk']} fuelUnit={fuelUnit} disabled={result.status==='invalid'}/></div>
    <p className="engineering-caption scenario-storage-note" role="note">{t('Параметри зберігаються лише в цьому браузері. Спільне посилання містить введені параметри розрахунку та ціни моделей, але не контакти для PDF. Скидання очищає збережений сценарій і повертає початкові значення.','Inputs are stored only in this browser. A shared link includes calculation inputs and model prices, but not PDF contact details. Reset clears the saved scenario and restores the initial values.')}</p>
    {notice && <output>{notice==='copied'?t('Посилання скопійовано.','Link copied.'):notice==='reset'?t('Параметри скинуто.','Parameters reset.'):notice==='legacy'?t('Відновлено основні параметри старого сценарію. Логістику, ціни продажу та нові поля перевірте окремо.','Restored core values from your previous scenario. Review logistics, sale prices and new fields separately.'):notice==='pdf-error'?t('Не вдалося сформувати PDF. Спробуйте ще раз.','Could not generate PDF. Please retry.'):t('Не вдалося відновити сценарій із посилання.','Unable to restore the linked scenario.')}</output>}
    {link && <label className="field">{t('Скопіюйте посилання','Copy the link')}<input readOnly value={link} onFocus={e=>e.currentTarget.select()}/></label>}
    <details className="scenario-extras" hidden={mobileStep!==2}>
      <summary>{t('Додаткові дії — порівняти сценарії або скинути розрахунок','More tools — compare scenarios or reset')}</summary>
    {mobileStep===2&&<section className="scenario-comparison"><h3>{t('Два сценарії','Two scenarios')}</h3><p>{t('Зафіксуйте поточні умови як A, змініть модель або ціни й поверніться до результату: B показує поточний розрахунок. Порівняння доступне до перезавантаження сторінки.','Pin current inputs as A, change the model or prices, then return to results: B shows your current calculation. This comparison lasts until the page is reloaded.')}</p><div className="engineering-actions"><button type="button" className="button button-secondary" disabled={result.status==='invalid'} onClick={()=>setBaseline({...input})}>{baseline?t('Оновити сценарій A поточними даними','Replace A with current inputs'):t('Зафіксувати сценарій A','Pin scenario A')}</button>{baseline&&<><button type="button" className="text-link" onClick={()=>goToStep(0)}>{t('Змінити сценарій B','Edit scenario B')}</button><button type="button" className="text-link" onClick={()=>setBaseline(null)}>{t('Прибрати порівняння','Remove comparison')}</button></>}</div>{baseline&&<ScenarioComparison en={en} a={baseline} b={input} data={data}/>}</section>}
      <button type="button" className="text-link" onClick={()=>setResetOpen(true)}><RotateCcw size={16}/>{t('Скинути','Reset')}</button>
    </details>
    {showComparison && mobileStep===2 && <div id="engineering-comparison" tabIndex={-1} className="engineering-comparison"><h3>{t('Моделі для ваших умов','Models for your scenario')}</h3><p className="engineering-caption">{t('Ті самі обсяги, культура й вологість. Для кожної моделі використовуємо окремо введену ціну. Ціни зберігаються при перемиканні моделей; без ціни повна собівартість та окупність недоступні.','Same volumes, crop and moisture. Each model uses its own saved quote. Prices are remembered when switching models; full cost and payback require a model-specific price.')}</p>
      <div className="season-pair">
        <label>{t('Порівняти ','Compare ')}{selected?.name}{t(' з',' with')}
          <select value={other?.id??''} onChange={e=>{
            setOtherModel(e.target.value);
            requestAnimationFrame(()=>document.querySelector('.season-pair')?.scrollIntoView({block:'start',behavior:'instant'}));
          }}>
            <option value="">{t('Усі моделі','All models')}</option>
            {data.models.filter(m=>m.id!==model).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        {other&&hourGap!=null&&<output>{Math.abs(hourGap)<0.005?t('Однаковий час сушіння','Same drying time'):
          (hourGap>0?other.name:selected?.name)+t(' заощаджує ',' saves ')+format(Math.abs(hourGap))+t(' год за сезон',' h per season')}</output>}
      </div>
      <div className="engineering-model-cards">{comparisonModels.map(compareCard)}</div><section className="comparison-scroll engineering-comparison-table" aria-label={t('Порівняння моделей, прокрутіть горизонтально','Model comparison, scroll horizontally')}><table><caption className="sr-only">{t('Порівняння моделей сушарок','Dryer model comparison')}</caption><thead><tr><th scope="col">{t('Модель','Model')}</th><th scope="col">{t('т/год','t/h')}</th><th scope="col">{t('Годин за сезон','Hours / season')}</th><th scope="col">{t('Сушіння, грн/т','Drying, UAH/t')}</th><th scope="col">{t('Окупність, сезонів','Payback, seasons')}</th><th scope="col">{t('Ваш сезон','Your season')}</th><th scope="col">{t('Дія','Action')}</th></tr></thead><tbody>{comparisonModels.map(compareRow)}</tbody></table></section></div>}
    <Dialog open={resetOpen} onOpenChange={setResetOpen}><DialogContent className="engineering-lead-dialog" showCloseButton={false}><DialogTitle>{t('Скинути розрахунок?','Reset calculation?')}</DialogTitle><DialogDescription>{t('Буде видалено історію розрахунків, введені параметри та збережені ціни всіх моделей.','Calculation history, entered parameters and saved prices for all models will be cleared.')}</DialogDescription><div className="engineering-actions"><button className="button button-secondary" type="button" onClick={()=>setResetOpen(false)}>{t('Залишити розрахунок','Keep calculation')}</button><button className="button" type="button" onClick={()=>{setResetOpen(false);saveRecent([]);setRemoved(null);setEditKey(null);rememberEdit('reset',true);setBaseline(null);setHasSavedScenario(false);setDraft(initial);setModelPrices({});setOtherModel('');setShowComparison(false);goToStep(0);setAttempted(false);setTouched({});onModelChange(data.models[0].id);setNotice('reset');setLink('');const u=new URL(location.href);u.searchParams.delete('engineering');u.searchParams.delete('scenario');history.replaceState(null,'',u);}}>{t('Так, скинути','Yes, reset')}</button></div></DialogContent></Dialog>
    <Dialog open={pdfOpen} onOpenChange={value=>{setPdfOpen(value);if(!value){cancelPdf();setClientName('');setClientContact('');}}}><DialogContent className="engineering-lead-dialog" showCloseButton={false}><DialogClose className="modal-close" aria-label={t('Закрити звіт','Close report')}/><DialogTitle>{t('Результат розрахунку у PDF','Calculation result PDF')}</DialogTitle><DialogDescription>{t('Контакти використовуються тільки для підпису у файлі. Вони не надсилаються нам, не зберігаються в браузері й не додаються до посилання.','Contact details are used only to personalize the file. They are not sent to us, stored in your browser or added to the scenario link.')}</DialogDescription><div className="pdf-preview-summary"><strong>{selected?.name} · {data.crops.find(c=>c.id===draft.cropId)?.[en?'en':'uk']}</strong><p>{format(input.volume)} {t('т до сушіння','t before drying')} · {input.initialMoisture}% → {input.finalMoisture}%</p><p>{result.status==='ready'?t('Повний попередній розрахунок','Complete preliminary calculation'):t('Частковий розрахунок — деяких даних бракує','Partial calculation — some inputs are missing')}</p>{missingCodes.length>0&&<ul>{missingCodes.map(code=><li key={code}>{labels[code]}</li>)}</ul>}<p>{t('PDF міститиме поточний сценарій. Порівняння A/B до цього файлу не входить.','The PDF contains the current scenario. The A/B comparison is not included.')}</p><p className="pdf-reading-tip">{t('Щоб збільшити таблиці в PDF, поверніть телефон горизонтально або розведіть два пальці на екрані.','To enlarge tables in the PDF, rotate your phone sideways or pinch out with two fingers.')}</p><button type="button" className="text-link" onClick={()=>{cancelPdf();setPdfOpen(false);goToStep(0);}}>{t('Змінити параметри','Edit inputs')}</button></div><form onSubmit={event=>{event.preventDefault();void download();}} className="fields"><label className="field">{t('Ім’я (необов’язково)','Name (optional)')}<input aria-describedby="pdf-name-count" minLength={2} maxLength={100} autoComplete="name" value={clientName} onChange={e=>setClientName(e.target.value)}/><span id="pdf-name-count" className="pdf-field-count">{clientName.length} / 100 {t('символів','characters')}</span></label><label className="field">{t('Email або телефон (необов’язково)','Email or phone (optional)')}<input minLength={5} maxLength={100} value={clientContact} onChange={e=>setClientContact(e.target.value)}/></label><button type="submit" className="button" disabled={pdfBusy}>{pdfBusy?t('Готуємо PDF…','Preparing PDF…'):t('Завантажити файл','Download file')}<Download size={18}/></button>{notice==='pdf-error'&&<p role="alert">{t('Не вдалося сформувати файл. Спробуйте ще раз.','Could not generate the file. Please retry.')}</p>}</form></DialogContent></Dialog>
    <Dialog open={leadInput!==null} onOpenChange={open=>{if(!open)setLeadInput(null);}}><DialogContent className="engineering-lead-dialog"><DialogTitle>{t('Ваш персональний звіт','Your personalized report')}</DialogTitle><DialogDescription>{t('Розрахунок для обраних умов сезону.','Calculation for your seasonal conditions.')}</DialogDescription>{leadInput&&<EngineeringLead input={leadInput} en={en}/>}</DialogContent></Dialog>
      </div><div className="calculator-wizard-footer">{mobileStep===0
        ? <DialogClose className="button button-secondary">{t('Закрити','Close')}</DialogClose>
        : <button type="button" className="button button-secondary" onClick={()=>goToStep(mobileStep-1)}>{t('Назад','Back')}</button>}<output aria-live="polite">{t(`Крок ${mobileStep+1} з 3`,`Step ${mobileStep+1} of 3`)}</output>{mobileStep<2?<button type="button" className="button" onClick={mobileStep===0?nextStep:viewResults}>{mobileStep===0?t('Далі','Next'):t('Результат','Results')}<ArrowUpRight size={18}/></button>:<button type="button" className="button" onClick={()=>goToStep(0)}>{t('Змінити дані','Edit inputs')}</button>}</div></DialogContent></Dialog>
  </section>;
}

function QuickSeason({en,transfer,saved}:{saved:boolean;en:boolean;transfer:(id:string,draft:Draft)=>void}){
  const t=(uk:string,english:string)=>en?english:uk;
  const [modelId,setModelId]=useState(data.models[0].id);
  const [cropId,setCropId]=useState(data.crops[0].id);
  const [values,update]=useState({volume:'',fuelPrice:'',electricityPrice:'',elevatorTariff:'',dryerPrice:''});
  const crop=data.crops.find(c=>c.id===cropId)!;
  const ref=data.models.find(m=>m.id===modelId)?.reference.find(r=>r.cropId===cropId);
  const invalid=(value:string)=>value!==''&&(!/^\d{1,9}([.,]\d{1,6})?$/.test(value)||Number(value.replace(',','.'))<=0);
  const bad=Object.values(values).some(invalid);
  const draft={...initial,...values,cropId,initialMoisture:String(crop.maxIncomingMoisture??ref?.input),finalMoisture:String(ref?.output)};
  const input=buildInput(draft,modelId);
  const result=!bad&&values.volume&&ref?calculateEngineering(input,data):null;
  const fmt=(value:number)=>value.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2});
  const field=(key:keyof typeof values,label:string)=><label>{label}<input inputMode="decimal" autoComplete="off" enterKeyHint={key==='volume'||key==='elevatorTariff'?'done':'next'}
    onKeyDown={advanceEstimate} value={values[key]} maxLength={16} aria-invalid={invalid(values[key])} aria-describedby={invalid(values[key])?"quick-error":undefined} onChange={e=>update({...values,[key]:e.target.value})}/></label>;
  return <div className="quick-season">
    {saved&&<p>{t('Попередній розрахунок залишиться в історії після перенесення оцінки.','Transferring this estimate keeps your previous calculation in history.')}</p>}
    <div className="finder-fields">
      <label>{t('Модель','Model')}<select value={modelId} onChange={e=>setModelId(e.target.value)}>{data.models.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>{t('Культура','Crop')}<select value={cropId} onChange={e=>setCropId(e.target.value)}>{data.crops.map(c=><option key={c.id} value={c.id}>{c[en?'en':'uk']}</option>)}</select></label>
      {field('volume',t('Вологе зерно, т','Wet grain, t'))}
    </div>
    <p>{t('Вологість','Moisture')} {draft.initialMoisture}% → {draft.finalMoisture}% · {t('20 год роботи на добу, повітря 20 °C','20 hours per day, ambient air 20 °C')}</p>
    <details><summary>{t('Порівняти витрати з елеватором','Compare costs with an elevator')}</summary>
      <p>{t('Вкажіть, скільки елеватор бере за зниження вологості тонни зерна на один відсотковий пункт. Доставку й інші витрати можна додати в детальному розрахунку.','The rate per tonne-point is the price of removing one moisture percentage point from one tonne. Transport and extra costs are excluded.')}</p>
      <div className="finder-fields">
        {field('dryerPrice',t('Ціна сушарки, грн','Dryer price, UAH'))}
        {field('fuelPrice',t('Дизель, грн/л','Diesel, UAH/L'))}
        {field('electricityPrice',t('Електроенергія, грн/кВт·год','Power, UAH/kWh'))}
        {field('elevatorTariff',t('Елеватор, грн/т-%','Elevator, UAH/t-point'))}
      </div>
    </details>
    <output className={bad?"estimate-error":undefined}>{bad?<span id="quick-error">{t('Введіть додатні числа до 9 цифр перед комою.','Use positive numbers with up to 9 digits before the decimal point.')}</span>:result&&<>
      {result.totalHours==null?t('Для цього режиму виробник ще уточнює продуктивність.','Output for this moisture range is pending manufacturer confirmation.'):t('Час сушіння — ','Drying time — ')+fmt(result.totalHours)+t(' год',' h')}
      {result.savings!=null?<strong>{result.savings===0?t('Витрати однакові','Costs are equal'):result.savings<0?t('Додаткові витрати','Extra cost'):t('Економія','Savings')} · {fmt(Math.abs(result.savings))} {t('грн за сезон','UAH per season')}</strong>
        :result.totalHours!=null&&<span>{t('Для порівняння введіть ціну сушарки й три тарифи.','Enter the dryer price and all three rates to compare costs.')}</span>}
    </>}</output>
    {result&&<CostGuide en={en} result={result} input={input}/>}
    {result&&result.status!=='invalid'&&<button className="button transfer-estimate" type="button" aria-haspopup="dialog" onClick={()=>transfer(modelId,draft)}>{t('Перенести в детальний розрахунок','Transfer to detailed calculation')} <ArrowUpRight size={18}/></button>}
  </div>;
}

function SeasonDifference({en,result}:{en:boolean;result:EngineeringResult}){
  if(result.savings==null)return null;
  const t=(uk:string,english:string)=>en?english:uk;
  const format=(n:number,digits=2)=>n.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:digits});
  const relativeCostChange = result.elevatorCost != null && result.elevatorCost > 0 && result.savings != null
    ? Math.abs(result.savings / result.elevatorCost) * 100 : null;

  return <p className="seasonal-difference" data-loss={result.savings<0}>
    {result.savings===0?t('Витрати однакові','Costs are equal'):result.savings>0?t('Економія з власною сушаркою','Savings with your own dryer'):t('Додаткові витрати з власною сушаркою','Extra cost with your own dryer')}
    <b>{format(Math.abs(result.savings))} {t('грн','UAH')}</b>
    {relativeCostChange != null && relativeCostChange > 0 && Number.isFinite(relativeCostChange) &&
      <span className="seasonal-rate">
        {relativeCostChange < 0.1 ? '< '+format(0.1,1) : format(relativeCostChange,1)}%{' '}
        {result.savings > 0
          ? t('менше порівняно з елеватором','less than the elevator cost')
          : t('більше порівняно з елеватором','more than the elevator cost')}
      </span>}
    <span className="purchase-note">
      {result.savings<=0?t('За цих умов сушіння власного зерна не поверне вартість сушарки.','At these rates, drying your own grain will not recover the purchase price.'):
        result.paybackSeasons==null?t('Додайте ціну сушарки, щоб оцінити окупність.','Add the purchase price to estimate payback.'):
        result.paybackSeasons<=1?t('Економія покриє ціну сушарки за перший сезон.','Savings cover the purchase price in the first season.'):
        t('За незмінних умов купівля окупиться за ','At these rates, the dryer pays for itself in ')+formatPayback(result.paybackSeasons,en)+t(' сез.',' seasons.')}
    </span>
  </p>;
}

function CostGuide({en,result,input}:{en:boolean;result:EngineeringResult;input:EngineeringInput}){
  const [expanded,setExpanded]=useState(false);
  const t=(uk:string,english:string)=>en?english:uk;
  const format=(n:number,digits=2)=>n.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:digits});
  const seasonalCosts=result.ownSystemCost!=null && result.elevatorCost!=null
    ? [{label:t('Власна сушарка','Own dryer'),amount:result.ownSystemCost},
       {label:t('Елеватор','Elevator'),amount:result.elevatorCost}]
    : [];
  const peakCost=Math.max(0,...seasonalCosts.map(item=>item.amount));
  if(!seasonalCosts.length||result.savings==null||input.volume<=0)return null;
  const unit=t('грн','UAH');
  const difference=result.savings/input.volume;
  return <div className="cost-guide">
          <figure className="seasonal-costs">
            <figcaption>{t('Скільки коштує висушити врожай','What it costs to dry your harvest')}</figcaption>
            {seasonalCosts.map(({label,amount})=><div key={label} data-cheaper={amount<peakCost}>
              <span className="cost-label">{label}{amount<peakCost&&<small>{t('Дешевше','Lower cost')}</small>}</span><strong>{format(amount)} {t('грн','UAH')}</strong>
              <span className="cost-track" aria-hidden="true"><span style={{width:(peakCost>0?100*amount/peakCost:0)+'%'}}/></span>
              {input.volume>0&&<span className="cost-per-tonne">{format(amount/input.volume)} {t('грн за тонну вологого зерна','UAH per tonne of wet grain')}</span>}
            </div>)}
          </figure>
    <details className="tonne-note"><summary>{t('Як рахуємо витрати на тонну','How we calculate cost per tonne')}</summary>
    <p className="tonne-explanation">
      {t('Вартість сушіння тонни — це витрати за сезон, поділені на масу зерна до сушіння','Cost per tonne is the seasonal cost divided by the weight before drying')} ({format(input.volume,6)} {t('т','t')}).
      {' '}{difference===0?t('Ціна однакова.','Both options cost the same.'):
        t('На кожній тонні власна сушарка обходиться на ','Per tonne, your own dryer costs ')+
        (Math.abs(difference)<0.01?'< '+format(0.01):format(Math.abs(difference)))+' '+unit+
        (difference>0?t(' дешевше.',' less.'):t(' дорожче.',' more.'))}
    </p>
    </details>
    {result.investment!=null&&<div className="payback-meter">
      {result.paybackSeasons!=null&&result.savings>0?<>
        <b>{t('Окупність','Payback')} · {formatPayback(result.paybackSeasons,en)} {t('сезонів','seasons')}</b>
        <progress value={Math.min(result.savings,result.investment)} max={result.investment} aria-label={t('Покриття ціни сушарки за перший сезон','Dryer price recovered in season one')}/>
        <span>{result.savings>=result.investment?t('Економія покриє ціну сушарки вже за перший сезон.','Savings cover the dryer price in the first season.'):
          t('За перший сезон економія покриє ','First-season savings cover ')+(result.savings/result.investment<0.001?'< '+format(0.1,1):format(Math.floor(result.savings/result.investment*1000)/10,1))+
          t('% ціни сушарки. Залишиться повернути ','% of the dryer price. Remaining amount: ')+format(result.investment-result.savings)+' '+unit+'.'}</span>
      </>:<b>{t('За цих тарифів економії для окупності немає.','These rates yield no savings to repay the dryer.')}</b>}
    </div>}
    {result.investment!=null&&<SeasonCosts en={en} price={result.investment} own={seasonalCosts[0].amount} elevator={seasonalCosts[1].amount}/>}
    <SeasonPlan en={en} input={input} result={result}/>
    {input.fuelPrice!=null&&result.investment!=null&&<FuelCheck en={en} input={input} result={result} price={input.fuelPrice}/>}
    <details className="volume-check scenario-check" onToggle={e=>setExpanded(e.currentTarget.open)}>
      <summary>{t('Як зміниться вигода, якщо врожай буде іншим?','What if the harvest changes?')}</summary>
      {expanded&&<>
        <p>{t('Порівняння за тих самих цін, моделі й вологості. Змінюється лише обсяг власного зерна.','Same prices, model and moisture. Only your grain volume changes.')}</p>
        <ul>{[0.75,1,1.25].map(factor=>{
          const volume=input.volume*factor;
          const scenario=factor===1?result:calculateEngineering({...input,volume},data);
          const delta=scenario.savings;
          return <li key={factor} data-current={factor===1}>
            <span>{factor===1?t('Ваш урожай','Your harvest'):factor<1?'−25%':'+25%'} · {format(volume,6)} {t('т','t')}</span>
            <b>{delta==null?t('Недостатньо даних','Insufficient data'):delta===0?t('Витрати однакові','Equal costs'):
              (delta>0?t('Економія','Savings'):t('Перевитрати','Extra cost'))+' · '+format(Math.abs(delta))+' '+unit}</b>
            {scenario.own?.hours!=null&&<span>{t('Час сушіння','Drying time')} · {format(scenario.own.hours)} {t('год','h')}</span>}
            {scenario.warnings.includes('SEASON_TOO_SHORT')&&<em>{t('Бракує часу сезону','Exceeds available seasonal hours')}</em>}
          </li>;
        })}</ul>
      </>}
    </details>
  </div>;
}

function SeasonPlan({en,input,result}:{en:boolean;input:EngineeringInput;result:EngineeringResult}){
  const [open,setOpen]=useState(false);
  const [target,setTarget]=useState(5);
  const [rates,setRates]=useState<Record<string,string>>({});
  const t=(uk:string,english:string)=>en?english:uk;
  const money=(n:number)=>n.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2})+t(' грн',' UAH');
  const own=result.own;
  if(!own||result.savings==null||result.ownSystemCost==null)return null;
  const costs=[
    {name:t('Паливо','Fuel'),value:own.fuelCost??0},
    {name:t('Електроенергія','Electricity'),value:own.electricityCost??0},
    {name:t('Робота оператора','Operator'),value:own.operatorCost??0},
    {name:t('Постійні витрати','Fixed costs'),value:own.fixedCost??0},
    {name:t('Інші витрати','Other costs'),value:input.volume*input.ownOtherPerTonne+(own.maintenanceCost??0)}
  ].sort((a,b)=>b.value-a.value);
  const supported=data.models.find(m=>m.id===input.modelId)?.supportedFuels;
  const savings=result.savings;
  const minimum=()=>{
    if(!result.investment)return t('Додайте ціну сушарки.','Enter the dryer price.');
    // Trip charges are non-decreasing steps. Check that savings also grow between trips.
    const margin=savings+(own.fixedCost??0)-(result.transportCost??0);
    if(margin<0&&result.transportCost)return t('Через зміну кількості рейсів економія не зростає рівномірно. Порівняйте окремі обсяги нижче.','Trip charges make savings non-monotonic. Compare individual volumes below.');
    const at=(volume:number)=>calculateEngineering({...input,volume},data);
    const fits=(r:EngineeringResult)=>r.paybackSeasons!=null&&r.paybackSeasons<=target;
    let low=1,high=999999999;
    if(!fits(at(high)))return t('За заданих тарифів ціль недосяжна в межах розрахунку.','The target is outside the calculation range at these rates.');
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(fits(at(mid)))high=mid;
      else low=mid+1;
    }
    return low.toLocaleString(en?'en-GB':'uk-UA')+t(' т вологого зерна за сезон',' t of wet grain per season')+
      (at(low).warnings.includes('SEASON_TOO_SHORT')?t(' — бракує годин за вашим графіком.',' — exceeds your available hours.'):'');
  };
  return <>
    {result.ownSystemCost>0&&costs[0].value>0&&<p className="season-insight">{t('Найбільша стаття власних витрат','Largest on-farm expense')} — {costs[0].name.toLowerCase()} ({money(costs[0].value)}). {t('Це','This is')} {Math.round(100*costs[0].value/result.ownSystemCost)}% {t('витрат на сушіння свого зерна.','of the cost of drying your grain.')}</p>}
    <details className="scenario-check season-plan" onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>{t('План окупності й порівняння палива','Payback target and fuel comparison')}</summary>
      {open&&<>
        <label>{t('За скільки сезонів хочете окупити сушарку?','Target payback in seasons')}
          <select value={target} onChange={e=>setTarget(Number(e.target.value))}>{Array.from({length:20},(_,i)=><option key={i}>{i+1}</option>)}</select>
        </label>
        <p>{t('Мінімум у цілих тоннах за незмінних умов','Minimum in whole tonnes at the current rates')}</p>
        <output>{minimum()}</output>
        <p>{t('Введіть ціни інших видів палива, щоб порівняти витрати на власне зерно за сезон. Основний розрахунок не зміниться.','Enter alternative fuel prices to compare seasonal costs for your own grain. Your calculation stays unchanged.')}</p>
        <ul>{data.fuels.filter(f=>supported?.includes(f.id)).map(f=>{
          const current=f.id===input.fuelId;
          const raw=rates[f.id]??'';
          const price=current?input.fuelPrice:/^\d{1,9}([.,]\d{1,6})?$/.test(raw)?Number(raw.replace(',','.')):null;
          const cost=current?result.ownSystemCost:price!=null&&price>0?calculateEngineering({...input,fuelId:f.id,fuelPrice:price},data).ownSystemCost:null;
          const unit=f.unit==='L'?t('л','L'):f.unit==='kg'?t('кг','kg'):t('м³','m³');
          return <li key={f.id} data-current={current}>
            <label>{f[en?'en':'uk']} · {t('грн','UAH')}/{unit}
              <input readOnly={current} inputMode="decimal" maxLength={16} value={current?price??'':raw} aria-invalid={!!raw&&!(price&&price>0)} onChange={e=>setRates({...rates,[f.id]:e.target.value})}/>
            </label>
            <span aria-live="polite">{cost!=null?<>{money(cost)} {t('за сезон','per season')}
              <b className="fuel-tonne">{cost>0&&cost/input.volume<0.01?'< '+money(0.01):money(cost/input.volume)} {t('за тонну','per tonne')}</b></>:raw?t('Перевірте ціну','Check the price'):t('Введіть ціну','Enter a price')}</span>
          </li>;
        })}</ul>
      </>}
    </details>
  </>;
}

function FuelCheck({en,input,result,price}:{en:boolean;input:EngineeringInput;result:EngineeringResult;price:number}){
  const [open,setOpen]=useState(false);
  const t=(uk:string,english:string)=>en?english:uk;
  const fuel=data.fuels.find(item=>item.id===input.fuelId);
  if(!fuel||price<=0)return null;
  const unit=fuel.unit==='L'?t('л','L'):fuel.unit==='kg'?t('кг','kg'):t('м³','m³');
  return <details className="fuel-check scenario-check" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>{t('Як ціна палива впливає на окупність?','How does fuel price affect payback?')}</summary>
    {open&&<>
      <p>{fuel[en?'en':'uk']} · {t('Змінюємо лише ціну палива для сушіння. Окупність показує, за скільки сезонів економія на власному зерні покриє інвестицію.','Only the drying fuel price changes. Payback is the number of seasons it takes savings on your own grain to cover the investment.')}</p>
      <ul>{[90,100,110].map(percent=>{
        const fuelPrice=price*percent/100;
        const scenario=percent===100?result:calculateEngineering({...input,fuelPrice},data);
        return <li key={percent} data-current={percent===100}>
          <span>{percent===100?t('Ваша ціна','Your price'):percent===90?'−10%':'+10%'} · {fuelPrice.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:7})} {t('грн','UAH')}/{unit}</span>
          <b>{scenario.paybackSeasons!=null?formatPayback(scenario.paybackSeasons,en)+' '+t('сезонів','seasons'):
            scenario.savings!=null&&scenario.savings<=0?t('Не окупається','No payback'):t('Недостатньо даних','Insufficient data')}</b>
        </li>;
      })}</ul>
    </>}
  </details>;
}

function SeasonCosts({en,price,own,elevator}:{en:boolean;price:number;own:number;elevator:number}){
  const t=(uk:string,english:string)=>en?english:uk;
  const money=(amount:number)=>amount.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2})+' '+t('грн','UAH');
  const balance=Array.from({length:10},(_,i)=>Math.round(((i+1)*elevator-(price+(i+1)*own))*100)/100);
  const peak=Math.max(1,...balance.map(Math.abs));
  return <details className="season-costs">
    <summary>{t('Витрати за 3, 5 і 10 сезонів','Costs over 3, 5 and 10 seasons')}</summary>
    <p>{t('Ціна сушарки','Dryer price')} · <b>{money(price)}</b>. {t('Врахована один раз. Обсяг, тарифи й умови кожного сезону незмінні. Рахуємо лише власне зерно, без дисконтування.','Counted once. Volume, rates and conditions stay the same each season. Own grain only, with no discounting.')}</p>
    <figure className="net-chart">
      <figcaption>{t('Накопичена економія з урахуванням купівлі, грн','Cumulative savings after purchase, UAH')}</figcaption>
      <p>{t('Ліворуч від нуля — скільки ще не повернули. Праворуч — економія після окупності.','Left of zero shows the amount still to recover. Right shows savings after payback.')}</p>
      <ol>{balance.map((value,index)=><li key={index} data-loss={value<0}>
        <span><span className="sr-only">{t('Сезон','Season')} </span>{index+1}</span>
        <span aria-hidden="true" className="net-track"><span style={{width:Math.abs(value)/peak*50+'%'}}/></span>
        <span>{value>0?'+':''}{value.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2})}</span>
      </li>)}</ol>
    </figure>
    {[3,5,10].map(n=>{
      const farm=price+n*own,external=n*elevator;
      const difference=Math.round((external-farm)*100)/100;
      return <section key={n}>
        <b>{n} {en?'seasons':n===3?'сезони':'сезонів'}</b>
        {[farm,external].map((total,i)=><div key={i}>
          <span>{i?t('Елеватор','Elevator'):t('Купівля й сушіння','Purchase and drying')}</span>
          <b>{money(total)}</b>
          <i aria-hidden="true" style={{width:100*total/Math.max(farm,external)+'%'}}/>
        </div>)}
        <span>{difference===0?t('Витрати однакові','Equal costs'):(difference>0?t('Економія з власною сушаркою','Savings with your dryer'):t('Додаткові витрати з власною сушаркою','Extra cost with your dryer'))+' · '+money(Math.abs(difference))}</span>
      </section>;
    })}
  </details>;
}
