import {site} from '@/lib/site';
import {cropRate} from './model-pair-comparison';

export type DryerChoice={cropId:string;volume:string;availableHours:string;dailyHours?:string};
export function dryerFit(crop:typeof site.models[number]['specifications'][number],harvest:string,hours:string){
  // Gallery specifications can use different moisture regimes from the calculator.
  const regime=crop.label.en.match(/(\d+)%\s*→\s*(\d+)%/);
  const positive=(raw:string)=>/^\d{1,9}(?:[.,]\d+)?$/.test(raw.trim())?Number(raw.replace(',','.')):0;
  const tonnes=positive(harvest),budget=positive(hours);
  const yieldRatio=regime?(100-Number(regime[1]))/(100-Number(regime[2])):0;
  const dried=regime?tonnes*(100-Number(regime[1]))/(100-Number(regime[2])):0;
  const invalid=!!((harvest&&!tonnes)||(hours&&!budget));
  const estimates=site.models.map(model=>{
    const capacity=cropRate(model,crop.id);
    const duration=capacity>0&&dried>0&&!invalid?dried/capacity:null;
    return {model,capacity,duration,maxWet:yieldRatio?budget*capacity/yieldRatio:0};
  });
  const fits=estimates.filter(({duration})=>duration!==null&&duration<=budget)
    .sort((a,b)=>a.capacity-b.capacity);
  const recommended=fits[0];
  return {tonnes,budget,dried,invalid,estimates,fits,recommended};
}
