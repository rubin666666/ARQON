import {PDFDocument,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {asset} from './site';

type Row={label:string;value:number;display:string};
export type Chart={title:string;note:string;rows:Row[];max?:number};

export async function downloadCharts(en:boolean,context:string,charts:Chart[],signal:AbortSignal){
  const res=await fetch(asset('/fonts/NotoSans.ttf'),{signal});
  if(!res.ok)throw Error('Font unavailable');
  const pdf=await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font=await pdf.embedFont(await res.arrayBuffer(),{subset:true});
  const height=Math.max(430,250+charts.reduce((sum,c)=>sum+78+c.rows.length*27,0));
  const page=pdf.addPage([595,height]);
  const ink=rgb(.11,.15,.19),rust=rgb(.72,.24,.04),grey=rgb(.29,.34,.38);
  const text=(str:string,x:number,y:number,size:number,width:number,color=ink,right=false)=>{
    str=str.replaceAll('→',en?'to':'до').replaceAll('\u202f',' ');
    const fit=Math.min(size,width/font.widthOfTextAtSize(str,1));
    page.drawText(str,{x:right?x+width-font.widthOfTextAtSize(str,fit):x,y,size:fit,font,color});
  };
  const title=en?'Chart appendix':'Додаток із графіками';
  pdf.setTitle('SAHARA · '+title);
  text('ARQON   /   SAHARA',40,height-44,12,260,rust);
  text(title,40,height-87,25,510);
  text(context,40,height-114,12,510,grey);
  let y=height-163;
  for(const chart of charts){
    text(chart.title,40,y,16,510,rust);
    text(chart.note,40,y-21,10,510,grey);
    y-=52;
    const max=chart.max??Math.max(...chart.rows.map(row=>Math.abs(row.value)),1);
    for(const row of chart.rows){
      text(row.label,40,y,11,139);
      page.drawRectangle({x:188,y:y+1,width:199,height:8,color:rgb(.91,.92,.93)});
      page.drawRectangle({x:188,y:y+1,width:199*Math.min(1,Math.abs(row.value)/max),height:8,color:rust});
      text(row.display,397,y,11,156,ink,true);
      y-=27;
    }
    y-=26;
  }
  page.drawLine({start:{x:40,y:82},end:{x:553,y:82},thickness:.6,color:grey});
  text(en?'Preliminary estimate. For information only.':'Попередня оцінка. Матеріал має ознайомчий характер.',40,57,10,510,grey);
  const bytes=await pdf.save();
  signal.throwIfAborted();
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
  const link=document.createElement('a');
  link.href=url;link.download='SAHARA-charts.pdf';
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
