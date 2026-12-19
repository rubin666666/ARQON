import {useEffect,useRef,useState} from 'react';
import type {Chart} from '@/lib/chart-appendix';

export function ChartButton({en,context,charts}:{en:boolean;context:string;charts:Chart[]}){
  const t=(uk:string,english:string)=>en?english:uk;
  const task=useRef<AbortController|null>(null);
  const [printing,setPrinting]=useState<'idle'|'busy'|'error'>('idle');
  useEffect(()=>()=>task.current?.abort(),[]);
  async function exportCharts(){
    if(task.current)return;
    const controller=new AbortController();
    task.current=controller;setPrinting('busy');
    const timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const {downloadCharts}=await import('@/lib/chart-appendix');
      await downloadCharts(en,context,charts,controller.signal);
      setPrinting('idle');
    }catch{setPrinting('error');}finally{clearTimeout(timeout);task.current=null;}
  }

  return <>
    {charts.length>0&&<button type="button" className="button button-secondary chart-download" disabled={printing==='busy'} onClick={exportCharts}>
      {printing==='busy'?t('Готуємо графіки…','Preparing charts…'):t('Графіки окремим PDF','Charts as separate PDF')}
    </button>}
    {printing==='error'&&<p role="alert">{t('Не вдалося створити додаток. Спробуйте ще раз.','Could not create appendix. Try again.')}</p>}
  </>;
}
