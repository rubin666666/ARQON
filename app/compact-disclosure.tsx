'use client';
import {useState,useCallback,useSyncExternalStore,type ReactNode} from 'react';
export function CompactDisclosure({label,className,children,maxWidth=760}:{label:string;className:string;children:ReactNode;maxWidth?:number}){
 const query=`(max-width: ${maxWidth}px)`;
 const subscribe=useCallback((notify:()=>void)=>{const media=window.matchMedia(query);media.addEventListener('change',notify);return()=>media.removeEventListener('change',notify);},[query]);
 const snapshot=useCallback(()=>window.matchMedia(query).matches,[query]);
 const compact=useSyncExternalStore(subscribe,snapshot,()=>false);
 const [expanded,setExpanded]=useState(false);
 return <details className={`compact-disclosure ${className}`} open={!compact||expanded} onToggle={event=>{if(compact)setExpanded(event.currentTarget.open);}}><summary>{label}</summary><div>{children}</div></details>;
}
