'use client';
import {ArrowUpRight} from 'lucide-react';
import {useEffect,useState, type ComponentProps} from 'react';
import type {ModelExplorer as Gallery,ModelDetails as Details} from './model-explorer-content';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';

type Content=typeof import('./model-explorer-content');
let cached:Content|undefined;
const fetchModels=()=>import('./model-explorer-content').then(content=>cached=content);
function warmModels(){if(!cached)void fetchModels().catch(()=>{});}
function useModels(open:boolean){
  const [content,setContent]=useState(cached);
  const [failed,setFailed]=useState(false);
  if(!open&&failed)setFailed(false);
  useEffect(()=>{
    if(!open||content)return;
    let active=true;

    void fetchModels().then(value=>{if(active)setContent(value);},()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[open,content]);
  return {content,failed};
}
function ModelNotice({en,close}:{en:boolean;close:()=>void}){
  return <Dialog open onOpenChange={value=>{if(!value)close();}}>
    <DialogContent className="arqon-dialog model-load-notice" showCloseButton={false}>
      <DialogTitle>{en?'SAHARA models':'Моделі SAHARA'}</DialogTitle>
      <DialogDescription>{en?'Could not load models. Check your connection and reload the page.':'Не вдалося завантажити моделі. Перевірте з’єднання та оновіть сторінку.'}</DialogDescription>
      <DialogClose className="button button-secondary">{en?'Close':'Закрити'}</DialogClose>
    </DialogContent>
  </Dialog>;
}
export function ModelExplorer(props:ComponentProps<typeof Gallery>) {
  const [localOpen,setLocalOpen]=useState(false);

  const open=props.open??localOpen;
  const {content,failed}=useModels(open);
  const setOpen=(value:boolean)=>{setLocalOpen(value);props.onOpenChange?.(value);};
  return <><button type="button" className="button compare-button" onFocus={warmModels} onPointerEnter={warmModels} aria-busy={open&&!content&&!failed} aria-haspopup="dialog" aria-controls="model-gallery" aria-expanded={open} onClick={event=>{event.currentTarget.focus();setOpen(true);}}>{props.en?'Open model gallery':'Відкрити галерею моделей'}<ArrowUpRight aria-hidden="true" size={18}/></button>
    {content?<content.ModelExplorer {...props} open={open} onOpenChange={setOpen}/>:open&&(failed?<ModelNotice en={props.en} close={()=>setOpen(false)}/>:<output>{props.en?'Loading models…':'Завантаження моделей…'}</output>)}</>;
}
export function ModelDetails(props:ComponentProps<typeof Details>) {
  const {content,failed}=useModels(!!props.id);
  if(!props.id)return null;
  return content?<content.ModelDetails {...props}/>:failed?<ModelNotice en={props.en} close={props.onClose}/>:<output>{props.en?'Loading models…':'Завантаження моделей…'}</output>;
}
