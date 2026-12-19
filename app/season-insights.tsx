import {ChartButton} from './chart-button';
import {useState} from 'react';
import {calculateEngineering} from '@/lib/engineering.mjs';
import type {EngineeringData,EngineeringInput,EngineeringResult} from '@/lib/engineering-types';
import {formatPayback} from '@/lib/payback-format.mjs';

export function SeasonInsights({en,input,data,result,model,fuelUnit}:{
  en:boolean;input:EngineeringInput;data:EngineeringData;result:EngineeringResult;model:string;fuelUnit:string;
}){
  const [copy,setCopy]=useState<'idle'|'ok'|'manual'>('idle');
  const t=(uk:string,english:string)=>en?english:uk;
  const fmt=(n:number)=>n.toLocaleString(en?'en-GB':'uk-UA',{maximumFractionDigits:2});
  const money=(n:number)=>fmt(n)+' '+t('грн','UAH');
  const crop=data.crops.find(c=>c.id===input.cropId);
  const {savings,investment,paybackSeasons,ownSystemCost,totalHours}=result;
  const summary=[
    model+' · '+crop?.[en?'en':'uk']+' · '+fmt(input.volume)+' '+t('т','t'),
    fmt(input.initialMoisture)+'% → '+fmt(input.finalMoisture)+'%',
    totalHours!=null&&t('Час сушіння','Drying time')+' — '+fmt(totalHours)+' '+t('год','h'),
    ownSystemCost!=null&&t('Власна сушарка','Own dryer')+' — '+money(ownSystemCost),
    result.elevatorCost!=null&&t('Елеватор','Elevator')+' — '+money(result.elevatorCost),
    savings!=null&&t('Економія за сезон','Seasonal savings')+' — '+money(savings),
    paybackSeasons!=null&&t('Окупність','Payback')+' — '+formatPayback(paybackSeasons,en)+' '+t('сезонів','seasons'),
    result.warnings.includes('NO_PAYBACK')&&t('Окупність не досягається','No payback'),
    result.warnings.includes('SEASON_TOO_SHORT')&&t('Бракує часу сезону','Insufficient seasonal hours'),
    result.status==='partial'?t('Частковий розрахунок','Partial calculation'):t('Попередня оцінка','Preliminary estimate')
  ].filter(Boolean).join('\n');
  const years=paybackSeasons!=null&&savings!=null&&savings>0&&investment!=null&&investment>0
    ?Array.from({length:Math.min(10,Math.ceil(paybackSeasons))},(_,i)=>({year:i+1,percent:Math.min(100,100*(i+1)*savings/investment)})):[];
  const price=input.fuelPrice;
  const cases=price!=null&&price>0&&ownSystemCost!=null?[-10,0,10].map(change=>{
    const fuelPrice=change===0?price:price*(100+change)/100;
    const cost=calculateEngineering({...input,fuelPrice},data).ownSystemCost;
    return {change,fuelPrice,cost,delta:cost==null?null:cost-ownSystemCost};
  }):[];
  const percentLabel=(percent:number)=>(percent<0.01?'< '+fmt(0.01):percent>99.99&&percent<100?'> '+fmt(99.99):fmt(percent))+'%';
  const charts=[];
  if(years.length)charts.push({
    title:t('Окупність за роками','Yearly payback'),
    note:t('Частка ціни сушарки, покрита економією. Один сезон на рік за незмінних умов.','Share of dryer price recovered from savings. One season per year under unchanged conditions.'),
    max:100,rows:years.map(({year,percent})=>({label:t('Рік','Year')+' '+year,value:percent,display:percentLabel(percent)}))
  });
  if(cases.length)charts.push({
    title:t('Витрати на сушіння за сезон','Seasonal drying cost'),
    note:t('Зміна ціни палива за решти незмінних умов.','Fuel price changes with other inputs held constant.')+' '+data.fuels.find(f=>f.id===input.fuelId)?.[en?'en':'uk'],
    rows:cases.flatMap(c=>c.cost==null?[]:[{label:(c.change>0?'+':'')+c.change+'% · '+money(c.fuelPrice)+'/'+fuelUnit,value:c.cost,display:money(c.cost)}])
  });
  return <div className="season-insights">
    <button type="button" className="button button-secondary" onClick={async()=>{
      try{await navigator.clipboard.writeText(summary);setCopy('ok');}catch{setCopy('manual');}
    }}>{t('Копіювати підсумок','Copy summary')}</button>
    <ChartButton key={en?'en':'uk'} en={en} context={summary.split('\n').slice(0,2).join(' · ')} charts={charts}/>
    {copy==='ok'&&<output>{t('Підсумок скопійовано','Summary copied')}</output>}
    {copy==='manual'&&<textarea aria-label={t('Виділіть і скопіюйте підсумок','Select and copy summary')} readOnly rows={7} value={summary} onFocus={e=>e.currentTarget.select()}/>}
    {years.length>0&&<details className="engineering-details recovery-chart">
      <summary>{t('Окупність за роками','Yearly payback')}</summary>
      <p>{t('Частка ціни сушарки, покрита економією на власному зерні. Один сезон на рік за незмінних умов. Показано до 10 років.','Share of dryer price recovered from own grain savings. One season per year under unchanged conditions. Up to 10 years shown.')}</p>
      {years.map(({year,percent})=><div key={year} className="insight-row">
        <span>{t('Рік','Year')} {year}</span><progress aria-hidden="true" max={100} value={percent}/>
        <b>{percentLabel(percent)}</b>
      </div>)}
    </details>}
    {cases.length>0&&<details className="engineering-details fuel-cases">
      <summary>{t('Як впливає ціна палива','Fuel price impact')}</summary>
      <p>{t('Вартість сушіння за сезон і зміна відносно поточного розрахунку. Інші параметри залишаються сталими.','Seasonal dryer cost and change from your estimate. Other inputs stay fixed.')}</p>
      {cases.map(({change,fuelPrice,cost,delta})=><div key={change} className="insight-row">
        <b>{change>0?'+':''}{change}%</b><span>{t('Ціна','Price')} {money(fuelPrice)}/{fuelUnit}</span>
        <span>{cost==null?'—':money(cost)} {delta!=null&&change!==0&&'('+(delta>0?'+':'')+money(delta)+')'}</span>
      </div>)}
    </details>}
  </div>;
}
