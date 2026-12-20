'use client';
import {useRef,useState} from 'react';
import { site, localText } from '@/lib/site';

import { CopyAccent } from './copy-accent';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription, DialogClose } from '@/components/ui/dialog';
import AboutPanels from './about-panels';
import { ArrowUpRight, Cog } from 'lucide-react';

export function About({ en }: { en: boolean }) {
  const mobileLauncher=useRef<HTMLButtonElement|null>(null);
  const [mobilePanel,setMobilePanel]=useState<string|null>(null);
  const t = (uk: string, english: string) => en ? english : uk;
  return <section id="about" className="section about-compact">
    <div className="about-intro">
      <p className="eyebrow">{t('Про ARQON', 'About ARQON')}</p>
      <h2><CopyAccent text={localText(site.tagline, en)} phrase={t('Інтелект.', 'Intelligence.')} /></h2>
      <p>{t('ARQON розробляє промислове обладнання, автоматизацію та власне програмне забезпечення — від концепції до запуску єдиної системи.', 'ARQON develops industrial equipment, automation and proprietary software — from concept to the launch of a unified system.')}</p>
    </div>
    <div className="about-mobile-links">
      {[['company',t('Докладніше про компанію','More about the company')],['expertise',t('Компетенції','Expertise')],['network',t('Міжнародна мережа','International network')]].map(([id,label])=><button type="button" key={id} aria-haspopup="dialog" onClick={event=>{mobileLauncher.current=event.currentTarget;event.currentTarget.focus();setMobilePanel(id);}}><span>{label}</span><ArrowUpRight size={18} aria-hidden="true"/></button>)}
    </div>
    <Dialog open={mobilePanel!==null} onOpenChangeComplete={open=>{if(!open)mobileLauncher.current?.focus({preventScroll:true});}} onOpenChange={open=>{if(!open)setMobilePanel(null);}}>
      <DialogContent className="arqon-dialog dryer-description-dialog about-dialog about-topic-dialog" showCloseButton={false}>
        <div className="dryer-dialog-heading"><div><DialogClose className="dialog-back">← {t("До розділу «Про компанію»","Back to About")}</DialogClose><DialogTitle>{mobilePanel==='expertise'?t('Компетенції','Expertise'):mobilePanel==='network'?t('Міжнародна мережа','International network'):t('Докладніше про компанію','More about the company')}</DialogTitle><DialogDescription>ARQON · Engineering &amp; Innovation</DialogDescription></div><DialogClose className="modal-close" aria-label={t('Закрити опис компанії','Close company description')}>×</DialogClose></div>
        {mobilePanel&&<AboutPanels key={mobilePanel} en={en} initialTab={mobilePanel} single/>}
      </DialogContent>
    </Dialog>
    <Dialog>
      <DialogTrigger className="dryer-description-launch about-dialog-launch">
        <span className="description-entry-icon" aria-hidden="true"><Cog size={42} strokeWidth={1.4} /></span><span className="dryer-description-label"><strong>{t('Докладніше про компанію', 'More about the company')}</strong><small>{t('Компанія · Компетенції · Міжнародна мережа', 'Company · Expertise · International network')}</small></span>
        <span className="description-entry-art" aria-hidden="true"><Cog strokeWidth={0.7} /></span><span className="description-entry-action" aria-hidden="true">{t('Про компанію','About the company')}<ArrowUpRight size={20}/></span>
      </DialogTrigger>
      <DialogContent className="arqon-dialog dryer-description-dialog about-dialog" showCloseButton={false}>
        <div className="dryer-dialog-heading">
          <div><DialogTitle>{t('Докладніше про компанію', 'More about the company')}</DialogTitle><DialogDescription>ARQON · Engineering &amp; Innovation</DialogDescription></div>
          <DialogClose className="modal-close" aria-label={t('Закрити опис компанії', 'Close company description')}>×</DialogClose>
        </div>
        <AboutPanels en={en}/>
      </DialogContent>
    </Dialog>
  </section>;
}
