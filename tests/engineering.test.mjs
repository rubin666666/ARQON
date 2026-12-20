import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculateEngineering} from '../lib/engineering.mjs';
const actual=JSON.parse(fs.readFileSync(new URL('../config/engineering.json',import.meta.url)));
const input={modelId:'sahara-s9',cropId:'corn',volume:1,initialMoisture:25,finalMoisture:15,fuelId:'diesel',fuelPrice:60,electricityPrice:8,serviceEnabled:false,serviceVolume:0,serviceTariff:null,elevatorTariff:200,elevatorBasis:'tonne',elevatorOtherPerTonne:0,ownOtherPerTonne:0,delayedSale:false,currentGrainPrice:null,futureGrainPrice:null,dryerPrice:100000,installation:10000,additionalInvestment:0,availableHours:null};
// Synthetic fixtures are deliberately confined to tests; not manufacturer values.
function fixture(){const d=structuredClone(actual);d.models[0].reference=d.models[0].previousReference;Object.assign(d.models[0],{thermalApproved:true,electricalPower:20,burnerPower:5000,supportedFuels:['diesel'],burnerEfficiency:.9,lossFactor:.1,recoveredFraction:.05,operatorPerHour:10,maintenancePerHour:5,seasonalFixed:100});Object.assign(d.crops[0],{grainHeat:.0015,latentHeat:2.3,waterDelta:50,grainDelta:30});d.fuels[0].heatingValue=36;return d;}
await test('manufacturer data yields mass and capacity without inventing operating rates',()=>{const r=calculateEngineering(input,actual);assert.equal(r.status,'ready');assert.ok(Math.abs(r.own.waterKg-117.647058824)<.0001);assert.equal(r.own.dryMatterKg,750);assert.equal(r.capacity,6);assert.ok(r.own.fuelQuantity>0);assert.ok(Number.isFinite(r.economicEffect));assert.equal(r.paybackSeasons,null);});
await test('every supplied model/crop point reproduces its capacity and working hours',()=>{for(const m of actual.models)for(const p of m.reference){const r=calculateEngineering({...input,modelId:m.id,cropId:p.cropId,initialMoisture:p.input,finalMoisture:p.output,volume:1000},actual);assert.equal(r.capacity,p.status==='pending'?null:p.capacity);assert.equal(r.own.hours,p.status==='pending'?null:r.own.finalKg/1000/p.capacity);assert.ok(Math.abs(r.own.rawKg-r.own.finalKg-r.own.waterKg)<1e-7);}});
await test('rejects unsupported target moisture',()=>{for(const change of [{finalMoisture:14}]){const r=calculateEngineering({...input,...change},actual);assert.equal(r.status,'invalid');assert.ok(r.warnings.includes('UNSUPPORTED_REGIME'));}});
await test('prices scale only their matching energy costs',()=>{const d=fixture(),i={...input,finalMoisture:15};const a=calculateEngineering(i,d),b=calculateEngineering({...i,fuelPrice:66},d),c=calculateEngineering({...i,electricityPrice:8.8},d);assert.equal(a.status,'ready');assert.ok(Math.abs(b.own.fuelCost/a.own.fuelCost-1.1)<1e-10);assert.equal(a.own.electricityCost,b.own.electricityCost);assert.ok(Math.abs(c.own.electricityCost/a.own.electricityCost-1.1)<1e-10);});
await test('service revenue is not profit and fixed cost is counted exactly once',()=>{const d=fixture(),r=calculateEngineering({...input,finalMoisture:15,volume:10,serviceEnabled:true,serviceVolume:5,serviceTariff:500},d);assert.equal(r.serviceRevenue,2500);assert.equal(r.serviceProfit,2500-r.service.dryingCost);assert.ok(Math.abs(r.own.fixedCost+r.service.fixedCost-1000)<1e-10);assert.ok(Math.abs(r.totalHours-(r.own.finalKg+r.service.finalKg)/1000/r.capacity)<1e-10);assert.equal(r.own.perTonne,r.own.dryingCost/10);});
await test('service OFF ignores hidden fields and returns zero service profit',()=>{const r=calculateEngineering({...input,serviceVolume:NaN,serviceTariff:NaN},actual);assert.notEqual(r.status,'invalid');assert.equal(r.serviceRevenue,0);assert.equal(r.serviceProfit,0);});
await test('negative economic effect gives no payback; ROI may be negative',()=>{const r=calculateEngineering({...input,finalMoisture:15,elevatorTariff:0},fixture());assert.ok(r.economicEffect<0);assert.equal(r.paybackSeasons,null);assert.ok(r.roiPerSeason<0);});
await test('tariff types differ and delayed sale uses final mass',()=>{const a=calculateEngineering({...input,finalMoisture:15,elevatorBasis:'tonne-point',delayedSale:true,currentGrainPrice:100,futureGrainPrice:110},fixture());assert.equal(a.elevatorCost,2000);assert.equal(a.priceRevenue,a.own.finalKg/1000*10);});
await test('hours include services; inadequate thermal capacity is flagged',()=>{const d=fixture();d.models[0].burnerPower=1;const r=calculateEngineering({...input,finalMoisture:15,availableHours:.01},d);assert.ok(r.warnings.includes('SEASON_TOO_SHORT'));assert.ok(r.warnings.includes('THERMAL_POWER_INSUFFICIENT'));});
await test('rejects impossible inputs and unknown models',()=>{for(const change of [{initialMoisture:100},{finalMoisture:25},{volume:0},{volume:Infinity},{modelId:'unknown'},{serviceEnabled:true,serviceVolume:0},{fuelPrice:-1}])assert.equal(calculateEngineering({...input,...change},actual).status,'invalid');});
await test('source points agree with published manufacturer specifications',()=>{const site=JSON.parse(fs.readFileSync(new URL('../config/site.json',import.meta.url)));for(const m of actual.models){const source=site.models.find(s=>s.id===m.id);m.reference.forEach((p,i)=>{if(p.status==='pending')assert.equal(source.specifications[i].value.en,'Pending confirmation');else assert.equal(p.capacity,parseFloat(source.specifications[i].value.en));});}});
await test('deterministic outputs and no mutation of input or parameters',()=>{const d=fixture(),before=JSON.stringify(d),i={...input,finalMoisture:15};assert.deepEqual(calculateEngineering(i,d),calculateEngineering(i,d));assert.equal(JSON.stringify(d),before);});

const control={...input,modelId:'sahara-s13',volume:1000,electricityPrice:7,operatorPerHour:300,maintenancePerSeason:0,ambientTemperature:20};
await test('client control scenario uses dry matter, sequential recovery and per-incoming-tonne units',()=>{
 const r=calculateEngineering(control,actual);
 const dried=750000/.85, water=1000000-dried;
 assert.ok(Math.abs(r.own.waterKg-water)<1e-8);
 assert.ok(Math.abs(r.own.usefulMJ-(water*2.26+36000))<1e-8);
 assert.ok(Math.abs(r.own.hours-dried/1000/15)<1e-8);
 assert.ok(Math.abs(r.own.electricityKwh-(dried/1000/15)*70.4)<1e-8);
 assert.equal(r.capacity,15);
 assert.equal(r.own.perTonne,r.own.dryingCost/1000);
});
await test('gas and wood chips use fuel-specific efficiency with no duplicate heat-exchanger loss',()=>{
 const gas=calculateEngineering({...control,fuelId:'natural_gas'},actual),wood=calculateEngineering({...control,fuelId:'wood_chips'},actual);
 assert.ok(Math.abs(gas.own.fuelQuantity-gas.own.usefulMJ*1.05*.8/.9/34)<1e-8);
 assert.ok(Math.abs(wood.own.fuelQuantity-wood.own.usefulMJ*1.05*.8/.65/12)<1e-8);
});
await test('ambient temperature, crop limits and maintenance allocation',()=>{
 const cold=calculateEngineering({...control,ambientTemperature:0},actual),warm=calculateEngineering(control,actual);
 assert.ok(cold.own.fuelQuantity>warm.own.fuelQuantity);
 const flower=calculateEngineering({...control,cropId:'sunflower',initialMoisture:22,finalMoisture:7},actual);
 assert.ok(flower.own.fuelQuantity>0);assert.ok(!flower.missing.includes('THERMAL_PARAMETERS'));assert.equal(actual.crops.find(c=>c.id==='sunflower').finalGrainTemperature,45);
 const services=calculateEngineering({...control,maintenancePerSeason:90000,serviceEnabled:true,serviceVolume:1000,serviceTariff:1000},actual);
 assert.equal(services.own.fixedCost+services.service.fixedCost,control.dryerPrice*.01);
 for(const update of [{ambientTemperature:Infinity},{ambientTemperature:26},{ambientTemperature:-1},{operatorPerHour:-1}])assert.equal(calculateEngineering({...control,...update},actual).status,'invalid');
});
await test('control payback is a scenario, not a catalogue price',()=>{
 const r=calculateEngineering({...control,volume:2000,elevatorTariff:1500,dryerPrice:4500000,installation:0,maintenancePerSeason:90000},actual);
 assert.equal(r.paybackSeasons,4500000/r.savings);assert.ok(r.paybackSeasons>0);
 assert.equal(actual.models.find(m=>m.id==='sahara-s13').price,null);
});
await test('missing dryer price preserves partial results and withholds payback',()=>{
 const withPrice=calculateEngineering(control,actual);
 const partial=calculateEngineering({...control,dryerPrice:null},actual);
 assert.equal(partial.status,'partial');
 assert.equal(partial.investment,null);
 assert.equal(partial.paybackSeasons,null);
 assert.equal(partial.own.hours,withPrice.own.hours);
 assert.equal(partial.own.waterKg,withPrice.own.waterKg);
 assert.ok(partial.missing.includes('INVESTMENT'));
});

await test('workbook power values are consumed without a second 0.8 multiplier',()=>{
 const power=[19.76,38.96,45.2,70.4,92.48,136.16],burners=[800,1600,1600,2000,3400,6000];
 actual.models.forEach((m,i)=>{const r=calculateEngineering({...input,modelId:m.id},actual);assert.equal(m.electricalPower,power[i]);assert.equal(m.burnerPower,burners[i]);assert.equal(r.own.electricityKwh,r.own.hours*power[i]);});
});

await test('operator wages are optional farm costs and never part of investment',()=>{
 const base={...input,maintenancePerSeason:0};
 const excluded=calculateEngineering(base,actual), included=calculateEngineering({...base,operatorPerHour:300},actual);
 assert.equal(excluded.own.operatorCost,0);
 assert.equal(included.own.operatorCost,included.own.hours*300);
 assert.ok(Math.abs(included.own.dryingCost-excluded.own.dryingCost-included.own.operatorCost)<1e-8);
 assert.equal(excluded.investment,included.investment);
 assert.equal(excluded.status,'ready');
});

await test('primary payback excludes additional services and speculative grain prices',()=>{
 const base={...control,volume:2000,elevatorTariff:150,elevatorBasis:'tonne-point',dryerPrice:8000000};
 const own=calculateEngineering(base,actual);
 const extra=calculateEngineering({...base,serviceEnabled:true,serviceVolume:500,serviceTariff:1800,delayedSale:true,currentGrainPrice:6500,futureGrainPrice:8500,storageCostPerTonne:200},actual);
 assert.equal(extra.savings,own.savings);assert.equal(extra.paybackSeasons,own.paybackSeasons);
 assert.equal(extra.priceEffect,extra.priceRevenue-extra.storageCost);
 assert.equal(extra.economicEffect,extra.savings+extra.serviceProfit+extra.priceEffect);
 assert.ok(extra.combinedPaybackSeasons<extra.paybackSeasons);
 assert.equal(extra.own.fixedCost,80000);assert.equal(extra.service.fixedCost,0);
 assert.equal(extra.totalDays,extra.totalHours/20);
});
await test('transport counts full round trips and requires explicit costs',()=>{
 const base={...control,volume:1000,elevatorTariff:150,elevatorBasis:'tonne-point',elevatorDistanceKm:25,truckPayloadTonnes:24,truckLitresPer100Km:30,transportDieselPrice:60,driverPerTrip:800};
 const result=calculateEngineering(base,actual);
 assert.equal(result.transportCost,42*(50/100*30*60+800));
 assert.equal(result.elevatorCost,1500000+result.transportCost);
 assert.ok(calculateEngineering({...base,driverPerTrip:null},actual).missing.includes('TRANSPORT_INPUTS'));
 assert.equal(calculateEngineering({...base,elevatorDistanceKm:0,driverPerTrip:NaN},actual).transportCost,0);
 assert.equal(calculateEngineering({...base,elevatorDistanceKm:26},actual).status,'invalid');
 assert.equal(calculateEngineering({...base,truckPayloadTonnes:0},actual).status,'invalid');
});
await test('unprovided storage costs cannot produce a net price scenario',()=>{
 const result=calculateEngineering({...control,delayedSale:true,currentGrainPrice:6500,futureGrainPrice:8500},actual);
 assert.ok(result.priceRevenue>0);assert.equal(result.priceEffect,null);assert.equal(result.economicEffect,null);assert.ok(result.missing.includes('STORAGE_COSTS'));
});
await test('removed investment and maintenance fields cannot alter updated calculations',()=>{
 const a=calculateEngineering(control,actual),b=calculateEngineering({...control,installation:2000000,additionalInvestment:1000000,maintenancePerSeason:999999},actual);
 assert.equal(a.investment,control.dryerPrice);assert.equal(a.investment,b.investment);assert.equal(a.own.dryingCost,b.own.dryingCost);
 assert.equal(a.own.dryingCost,a.own.fuelCost+a.own.electricityCost+a.own.operatorCost+a.own.fixedCost);
 assert.equal(a.own.usefulMJ,a.own.waterHeatingMJ+a.own.evaporationMJ+a.own.grainHeatingMJ);
});

await test('daily schedule changes days but not energy or financial results',()=>{
 const a=calculateEngineering({...control,dailyHours:20},actual),b=calculateEngineering({...control,dailyHours:10},actual);
 assert.equal(b.totalDays,a.totalDays*2);assert.equal(b.own.days,a.own.days*2);assert.equal(b.totalHours,a.totalHours);assert.equal(b.own.dryingCost,a.own.dryingCost);
 for(const dailyHours of [0,0.5,25,NaN,Infinity])assert.equal(calculateEngineering({...control,dailyHours},actual).status,'invalid');
});

await test('editable incoming moisture updates balance without inventing capacity',()=>{
 for(const initialMoisture of [20,30]) {
 const r=calculateEngineering({...input,initialMoisture},actual);
 assert.equal(r.status,'partial');assert.ok(r.missing.includes('CAPACITY_CURVE'));
 assert.equal(r.capacity,null);assert.equal(r.totalHours,null);assert.equal(r.paybackSeasons,null);
 assert.ok(Math.abs(r.own.finalKg-1000*(1-initialMoisture/100)/.85)<1e-8);
 }
 for(const initialMoisture of [0,15,100])assert.equal(calculateEngineering({...input,initialMoisture},actual).status,'invalid');
});

await test('client crop maxima keep historical capacities separate from new regimes',()=>{
 const expected={corn:25,sunflower:14,rapeseed:12};
 for(const m of actual.models)for(const c of actual.crops){
 assert.equal(c.maxIncomingMoisture,expected[c.id]);
 const ref=m.reference.find(p=>p.cropId===c.id);
 const r=calculateEngineering({...input,modelId:m.id,cropId:c.id,initialMoisture:c.maxIncomingMoisture,finalMoisture:ref.output},actual);
 assert.notEqual(r.status,'invalid');assert.ok(r.own.finalKg>0);
 if(ref.input!==c.maxIncomingMoisture){assert.equal(r.capacity,null);assert.ok(r.missing.includes('CAPACITY_CURVE'));}
 }
});

await test('reject arithmetic overflow without producing misleading totals',()=>{
  for(const field of ['elevatorTariff','ownOtherPerTonne','fuelPrice']){
    const r=calculateEngineering({...input,volume:1e9,[field]:Number.MAX_VALUE},actual);
    assert.equal(r.status,'invalid',field);
    assert.equal(r.savings,null);
    assert.equal(r.elevatorCost,null);
    assert.equal(r.own,null);
  }
});
await test('all models preserve grain balance at the supported volume boundaries',()=>{
  for(const model of actual.models)for(const crop of actual.crops){
    const point=model.reference.find(row=>row.cropId===crop.id);
    const params={...input,modelId:model.id,cropId:crop.id,initialMoisture:crop.maxIncomingMoisture,finalMoisture:point.output};
    for(const volume of [0.000001,1,1e9]){
      const r=calculateEngineering({...params,volume},actual);
      assert.notEqual(r.status,'invalid');
      assert.ok(Math.abs(r.own.finalKg+r.own.waterKg-volume*1000)<volume*1e-9);
      if(r.savings!==null)assert.equal(r.savings,r.elevatorCost-r.ownSystemCost);
    }
    for(const volume of [0,1e9+1])assert.equal(calculateEngineering({...params,volume},actual).status,'invalid');
  }
});

await test('both catalogue languages match each model and the calculator only uses confirmed regimes',()=>{
  const site=JSON.parse(fs.readFileSync(new URL('../config/site.json',import.meta.url)));
  assert.deepEqual(site.models.map(m=>m.id),actual.models.map(m=>m.id));
  for(const model of actual.models){
    const catalogue=site.models.find(m=>m.id===model.id);
    assert.equal(catalogue.name,model.name);
    for(const lang of ['uk','en']){
      const power=id=>Number.parseFloat(catalogue.specifications.find(row=>row.id===id).value[lang].replace(',','.'));
      assert.equal(power('spec-11')*power('spec-13'),power('burner-total'),model.name);
      assert.equal(power('burner-total'),model.burnerPower,model.name);
      assert.equal(power('electrical-working'),model.electricalPower,model.name);
      for(const [i,ref] of model.reference.entries()){
        const row=catalogue.specifications[i];
        const crop=actual.crops.find(c=>c.id===ref.cropId);
        assert.deepEqual(row.label[lang].match(/\d+/g).map(Number),[ref.input,ref.output,ref.temperature],model.name+' '+row.label[lang]);
        assert.equal(power(row.id),ref.capacity);
        const scenario=calculateEngineering({...input,modelId:model.id,cropId:ref.cropId,initialMoisture:crop.maxIncomingMoisture,finalMoisture:ref.output},actual);
        const confirmed=model.correctionPoints.find(p=>p.cropId===ref.cropId&&p.input===crop.maxIncomingMoisture&&p.output===ref.output);
        assert.equal(scenario.capacity,confirmed?.capacity??(crop.maxIncomingMoisture===ref.input?ref.capacity:null));
        if(scenario.capacity===null){
          assert.equal(scenario.own.hours,null);
          assert.equal(scenario.paybackSeasons,null);
        }
      }
    }
  }
});
