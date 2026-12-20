import engineering from '@/config/engineering.json';

export function RegimeNote({en,index}:{en:boolean;index:number}){
  const reference=engineering.models[0].reference[index];
  const crop=engineering.crops.find(c=>c.id===reference?.cropId);
  if(!crop||crop.maxIncomingMoisture===reference.input)return null;
  const t=(uk:string,english:string)=>en?english:uk;
  return <p className="regime-note" role="note">
    {t('У каталозі вологість на вході','Incoming moisture in the catalogue is')} {reference.input}%,
    {' '}{t('у калькуляторі','in the calculator it is')} {crop.maxIncomingMoisture}%.
    {' '}{t('За цієї вологості виробник ще не підтвердив продуктивність. Калькулятор покаже баланс зерна без часу сушіння та окупності.','Output at the calculator moisture level is unconfirmed. The calculator shows grain balance without drying time or payback.')}
  </p>;
}
