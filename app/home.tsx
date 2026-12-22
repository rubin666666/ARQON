'use client';
import { FavouriteComparison, ModelExplorer, ModelDetails, readFavourites } from './model-explorer';
import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import {ChartButton} from './chart-button';
import {CapacityBar,cropRate} from './model-pair-comparison';
import StaticImage from '@/components/static-image';
import { EnquiryForm } from './enquiry-form';
import type {CalculatorTarget} from './faq-item';
import { Calculator } from './engineering-calculator';
import { CompactDisclosure } from './compact-disclosure';
import { About } from './about';

import {DryerFinder} from './buyer-guide';
import type {DryerChoice} from './dryer-fit';
import { Technology } from './technology';

import { ContentSections } from './content-sections';
import { Analytics } from './analytics';
import {
  site,
  hasContacts,
  asset,
  localeUrl,
  localText,
  readPreference,
  writePreference,
  removePreference,
} from '@/lib/site';
import {
  ArrowUpRight,
  ArrowDown,
  ArrowRight,
  Boxes, Cog, Building2, CircleHelp, Calculator as CalculatorIcon,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';

function ModelChart({en}:{en:boolean}){
  const crops=site.models[0].specifications.slice(0,3);
  const [row,setRow]=useState(crops[0].id);
  const values=site.models.map(model=>cropRate(model,row));
  const max=Math.max(...values.filter(Number.isFinite));
  return <details className="model-chart">
    <summary>{en?'Compare output by crop':'Порівняти продуктивність за культурою'}</summary>
    <select value={row} onChange={e=>setRow(e.target.value)} aria-label={en?'Chart crop':'Культура для графіка'}>
      {crops.map(c=><option key={c.id} value={c.id}>{localText(c.label,en)}</option>)}
    </select>
    <p>{en?'Dried grain output (t/h) and time to produce 100 tonnes at this rate.':'Вихід сухого зерна (т/год) і час, щоб отримати 100 тонн за такої продуктивності.'}</p>
    {site.models.map((m,i)=><div className="insight-row" key={m.id}>
      <strong>{m.name}</strong>
      <progress aria-hidden="true" value={Number.isFinite(values[i])?values[i]:0} max={max>0?max:1}/>
      <b>{Number.isFinite(values[i])?values[i].toLocaleString(en?'en':'uk'):'—'}</b>
      <span className="batch-time">{values[i]>0?'≈ '+(100/values[i]).toLocaleString(en?'en':'uk',{maximumFractionDigits:1})+(en?' h':' год'):'—'}</span>
    </div>)}
    <ChartButton key={row+(en?'en':'uk')} en={en} context={localText(crops.find(c=>c.id===row)!.label,en)} charts={[{
      title:en?'Dryer output':'Продуктивність сушарок',
      note:en?'Dried grain, tonnes per hour':'Висушене зерно, тонн за годину',
      rows:site.models.flatMap((m,i)=>Number.isFinite(values[i])?[{label:m.name,value:values[i],display:values[i].toLocaleString(en?'en':'uk')+(en?' t/h':' т/год')}]:[])
    }]}/>
  </details>;
}

export default function Home({
  initialEnglish = false,
}: {
  initialEnglish?: boolean;
}) {
  const [lastId,setLastId]=useState<string|null>(null);
  const lastModel=site.models.find(m=>m.id===lastId);
  useEffect(()=>{
    const viewed=(event:Event)=>setLastId((event as CustomEvent<string>).detail);
    const frame=requestAnimationFrame(()=>setLastId(readPreference('arqon-last-model')));
    window.addEventListener('arqon-model-viewed',viewed);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('arqon-model-viewed',viewed);};
  },[]);
  const [en, E] = useState(initialEnglish),
    [dark, D] = useState(false),
    [themeReady, setThemeReady] = useState(false),
    [menu, M] = useState(false),
    [wideMenu, setWideMenu] = useState(false),
    [modal, O] = useState(''),
    [selectedModel, setSelectedModel] = useState(site.models[0].id),
    [faqTarget,setFaqTarget]=useState<CalculatorTarget|null>(null),
    [calculatorOpen, setCalculatorOpen] = useState(false),
    [galleryOpen, setGalleryOpen] = useState(false),
    [galleryFromCalculator,setGalleryFromCalculator] = useState(false),
    [galleryModel, setGalleryModel] = useState<string|null>(null),
    [savedIds,setSavedIds] = useState<string[]>([]),
    [detailModel, setDetailModel] = useState<string|null>(null),
    [activeSection, setActiveSection] = useState('');
  useEffect(() => {
    document.documentElement.lang = initialEnglish ? 'en' : 'uk';
  }, [initialEnglish]);
  useEffect(()=>{
    let frame = 0;
    let lastSection = '';
    const sections = Array.from(document.querySelectorAll('main > section[id], main div#photo, main div#video'));
    // Native fragment navigation puts keyboard focus at the destination.
    for(const section of sections)section.setAttribute('tabindex','-1');
    const header=document.querySelector('header');
    let inset=-1;
    const update = ()=>{
      if (frame) return;
      frame = requestAnimationFrame(()=>{
        frame = 0;
        const atEnd=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2;
        const threshold=Math.max((header?.getBoundingClientRect().bottom??76)+24,Math.min(180,window.innerHeight*0.2));
        let current = '';
        for(const el of sections){
          const box=el.getBoundingClientRect();
          if(!box.height)continue;
          // Sections follow document order, so later ones cannot be active yet.
          if(!atEnd&&box.top>threshold)break;
          current=el.id;
        }
        // Keep the header's space in the document while its top edge scrolls away.
        const nextInset=Math.min(16,Math.max(0,window.scrollY));
        if(nextInset!==inset){
          inset=nextInset;
          header?.style.setProperty('--header-progress',String(inset/16));
        }
        if (current!==lastSection) { lastSection=current; setActiveSection(current); }
      });
    };
    update(); window.addEventListener('scroll',update,{passive:true}); window.addEventListener('resize',update);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',update);window.removeEventListener('resize',update);};
  },[]);
  useEffect(()=>{
    const revealModel=()=>{
      const id=location.hash.slice(1);
      setGalleryFromCalculator(false);
      if(site.models.some(m=>m.id===id)){
        setGalleryModel(id);
        setGalleryOpen(true);
      } else {
        setGalleryModel(null);
        setGalleryOpen(false);
      }
    };
    const linkedId=new URLSearchParams(location.search).get('model');
    const frame=requestAnimationFrame(()=>{if(linkedId&&site.models.some(m=>m.id===linkedId))setDetailModel(linkedId);else revealModel();});
    window.addEventListener('hashchange',revealModel);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',revealModel);};
  },[]);
  const [choice,setChoice]=useState<DryerChoice|null>(null);
  function calculateModel(id:string) {
    setGalleryFromCalculator(false);
    setSelectedModel(id);
    setCalculatorOpen(true);
  }
  const t = (a: string, b: string) => (en ? b : a);
  // Browser preferences are read after hydration to preserve matching server markup.
  /* oxlint-disable react/react-compiler */
  useEffect(() => {
    D(
      readPreference('arqon-theme') === 'dark' ||
        (!readPreference('arqon-theme') &&
          matchMedia('(prefers-color-scheme: dark)').matches),
    );
    setThemeReady(true);
    const favourites=readFavourites();
    const legacy=readPreference('arqon-dryer-shortlist');
    if(legacy){
      const merged=site.models.filter(m=>favourites.includes(m.id)||legacy.split(',').includes(m.id)).map(m=>m.id);
      const value=JSON.stringify(merged);
      writePreference('arqon-favourites',value);
      if(readPreference('arqon-favourites')===value)removePreference('arqon-dryer-shortlist');
      setSavedIds(merged);
    }else setSavedIds(favourites);
    const syncSaved=(event:StorageEvent)=>{
      if(event.key==='arqon-favourites'||event.key===null)setSavedIds(readFavourites());
    };
    window.addEventListener('storage',syncSaved);
    if (new URLSearchParams(location.search).get('lang') === 'en') E(true);
    const syncLocale = () =>
      E(location.pathname.replace(/\/$/, '').endsWith('/en'));
    window.addEventListener('popstate', syncLocale);
    return () => {
      window.removeEventListener('popstate', syncLocale);
      window.removeEventListener('storage',syncSaved);
    };
  }, []);
  /* oxlint-enable react/react-compiler */
  useEffect(() => {
    if (themeReady) document.documentElement.classList.toggle('dark', dark);
  }, [dark, themeReady]);
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'uk';
    document.title = en
      ? 'ARQON — Engineering. Automation. Intelligence.'
      : 'ARQON — Інженерія. Автоматизація. Інтелект.';
    document.querySelector('meta[name="description"]')?.setAttribute('content', en
      ? 'Arqon is an engineering technology company specializing in industrial automation, intelligent machinery, and industrial software. SAHARA grain dryers and a payback calculator.'
      : 'Arqon — інженерно-технологічна компанія: промислова автоматизація, інтелектуальне обладнання та промислове ПЗ. Зерносушарки SAHARA та калькулятор окупності.');
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', site.origin + localeUrl(en));
  }, [en]);
  useEffect(() => {
    const desktop = matchMedia('(min-width: 1001px)');
    const sync = () => setWideMenu(desktop.matches);
    sync();
    desktop.addEventListener('change', sync);
    return () => desktop.removeEventListener('change', sync);
  }, []);
  const previewImage = useRef<HTMLImageElement | null>(null);
  const preparePreview = () => {
    if (previewImage.current) return;
    const image = new window.Image();
    previewImage.current = image;
    image.onerror = () => { previewImage.current = null; };
    image.src = asset('/sahara-preview.webp');
  };
  const desktopSections = ['about', 'products', 'technology', 'calculator', 'contacts', 'faq'];
  const menuIcons:Record<string,typeof Cog> = {products:Boxes, technology:Cog, about:Building2, faq:CircleHelp};
  const nav = [
    ['technology', t('Технологія', 'Technology')],
    ['products', t('Моделі', 'Models')],
    ['calculator', t('Калькулятор', 'Calculator')],
    ['about', t('Про компанію', 'About')],
    ['equipment', t('Обладнання', 'Equipment')],
    ['photo', t('Фото', 'Photos')],
    ['video', t('Відео', 'Videos')],
    ['contacts', t('Контакти', 'Contacts')],
    ['partners', t('Партнери', 'Partners')],
    ...(site.faq.some(f=>localText(f.question,en)&&localText(f.answer,en)) ? [['faq', t('Питання та відповіді','Questions and answers')]] : []),
  ].filter(([id]) => id !== 'photo' || site.photos.length).filter(([id]) => id !== 'video' || site.videos.length).filter(([id]) => id !== 'partners' || site.partners.length).filter(([id]) => id !== 'contacts' || hasContacts(en)).filter(([id]) => id !== 'equipment' || site.equipmentPublished);
  return (
    <>
      <a className="skip" href="#main">{t('До вмісту', 'Skip to content')}</a>
      <header>
        <a href="#main" className="brand">
          <StaticImage width={600} height={247} src={asset('/arqon-logo-600.webp')} srcSet={asset('/arqon-logo-360.webp')+' 360w, '+asset('/arqon-logo-600.webp')+' 600w'} sizes="160px" alt="ARQON Engineering & Innovation" />
          <StaticImage className="brand-light-letters" src={asset('/arqon-logo-600.webp')} srcSet={asset('/arqon-logo-360.webp')+' 360w, '+asset('/arqon-logo-600.webp')+' 600w'} sizes="160px" width={600} height={247} alt="" aria-hidden="true" />
        </a>
        <nav className="desktop-nav">
          {nav.filter(([id]) => desktopSections.includes(id)).map(([id, label]) => <a key={id} href={'#' + id} aria-current={activeSection === id ? 'location' : undefined}>{id==='faq'?'FAQ':label}</a>)}
        </nav>
        <div className="header-actions">
          <button
            onClick={() => {
              const v = !en;
              E(v);
              const params = new URLSearchParams(location.search);
              params.delete('lang');
              const query = params.toString();
              history.replaceState(null, '', `${localeUrl(v)}${query ? `?${query}` : ''}${location.hash}`);
            }}
            aria-label={en ? 'Українська' : 'English'}
          >
            {en ? 'EN' : 'UA'}
          </button>
          <button
            className="icon"
            aria-label={t('Перемкнути тему', 'Toggle theme')}
            onClick={() => {
              writePreference('arqon-theme', !dark ? 'dark' : 'light');
              D(!dark);
            }}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button
            className="icon"
            aria-label={t('Меню', 'Menu')}
            title={wideMenu?t('Швидкий вибір моделі','Quick model selection'):undefined}
            aria-expanded={menu}
            onClick={event => {event.currentTarget.focus();M(!menu);}}
          >
            {menu ? <X /> : wideMenu ? <Boxes /> : <Menu />}
          </button>
        </div>
        <Dialog open={menu} onOpenChange={M}>
          <DialogContent className="menu-dialog" showCloseButton={false}>
            <DialogTitle>{wideMenu?t('Виберіть модель SAHARA','Choose a SAHARA model'):t('Навігація', 'Navigation')}</DialogTitle>
            <DialogDescription className="sr-only">
              {t('Розділи сайту ARQON', 'ARQON website sections')}
            </DialogDescription>
            <DialogClose
              className="modal-close"
              aria-label={t('Закрити меню', 'Close menu')}
            >
              ×
            </DialogClose>
            <a className="button menu-calculator" href="#calculator" aria-haspopup="dialog" onClick={event=>{event.preventDefault();M(false);setCalculatorOpen(true);}}><CalculatorIcon size={18} aria-hidden="true"/>{t('Відкрити калькулятор','Open calculator')} <ArrowUpRight size={18}/></a>
            <nav className="menu-links">
              {nav.filter(([id])=>id!=="calculator" && (!wideMenu || id==="products" || !desktopSections.includes(id)))
                .sort(([a],[b])=>Number(b==='products')-Number(a==='products')).map(([id, label]) => {
                const Icon=menuIcons[id];
                return <div key={id}>
                  <a href={'#' + id} aria-current={activeSection===id?'location':undefined} onClick={() => M(false)}>
                    {Icon&&<Icon aria-hidden="true" size={20}/>}
                    {id==='products'?t('Підібрати сушарку','Find a dryer'):id==='technology'?t('Як працює сушарка','How the dryer works'):label}
                  </a>
                  {id === 'products' && (
                    <CompactDisclosure className="menu-model-picker" label={t('Усі моделі SAHARA','All SAHARA models')}><div className="menu-models" onPointerEnter={preparePreview} onFocus={preparePreview}>
                      {site.models.map((m) => (
                        <a
                          key={m.id}
                          href={'#' + m.id}
                          onClick={() => { M(false); setGalleryModel(m.id); setGalleryOpen(true); }}
                        >
                          {m.name}
                        </a>
                      ))}
                    </div></CompactDisclosure>
                  )}
                </div>;
              })}
            </nav>
          </DialogContent>
        </Dialog>
      </header>
      <main id="main">
        <div className="first-screen">
        <div className="hero">
          <div className="hero-copy">
            <p className="eyebrow hero-slogan">{t('Продаж обладнання ARQON', 'Equipment sales by ARQON')}</p>
            <h1>{t('Зерносушарки','Grain dryers')} <em>SAHARA</em> <span>{t('для вашого господарства','for your farm')}</span></h1>
            <p className="hero-summary">{t('Підберіть сушарку для свого врожаю й порівняйте витрати з тарифом елеватора.','Find a dryer for your harvest and compare your costs with grain elevator fees.')}</p>
            <figure className="hero-mobile-art hero-product-art">
              <picture>
                <source media="(max-width: 640px)" srcSet={asset('/images/sahara-product-v2-640.webp')} />
                <source media="(min-width: 1600px)" srcSet={asset('/images/sahara-product-v2.webp')} />
                <source media="(max-width: 1000px), (max-resolution: 1dppx)" srcSet={asset('/images/sahara-product-v2-800.webp')} />
                <StaticImage width={800} height={408} src={asset('/images/sahara-product-v2-1200.webp')}
                  alt={t('Зерносушарка SAHARA','SAHARA grain dryer')} fetchPriority="high"/>
              </picture>
            </figure>
            <div className="hero-links" aria-label={t('Що зробити далі','Choose your next step')}>
              <a className="button" href="#products">{t('Підібрати сушарку','Find a dryer')}<ArrowRight size={16} aria-hidden="true"/></a>
              <button type="button" className="button button-secondary hero-calculator" aria-haspopup="dialog" onClick={event=>{event.currentTarget.focus();setCalculatorOpen(true);}}>{t('Калькулятор витрат','Compare drying costs')}<ArrowRight size={16} aria-hidden="true"/></button>
              <a className="hero-how" href="#technology">{t('Як працює сушарка','How the dryer works')} <ArrowDown size={16} aria-hidden="true"/></a>
            </div>
            {savedIds.length>0&&<div className="saved-models hero-favourites">
              <strong>{t('Обране','Favourites')}</strong>
              {site.models.filter(m=>savedIds.includes(m.id)).map(m=>
                <button key={m.id} type="button" aria-haspopup="dialog" onClick={event=>{event.currentTarget.focus();setDetailModel(m.id);}}>
                  {m.name}<ArrowUpRight size={15} aria-hidden="true"/>
                </button>)}
              {savedIds.length>=2&&<FavouriteComparison key={savedIds.join(',')} en={en} ids={savedIds} onCalculate={calculateModel}/>}
            </div>}

          </div>
        </div>

        </div>
        <Technology en={en} />
        <section id="products" className="section" onPointerEnter={preparePreview} onFocus={preparePreview} onPointerDown={preparePreview}>
          <DryerFinder ids={savedIds} setIds={setSavedIds} en={en} details={setDetailModel} calculate={(id,preset)=>{setChoice(preset);calculateModel(id);}}/>
          {lastModel&&<button type="button" className="button button-secondary recent-model" aria-haspopup="dialog" onClick={()=>setDetailModel(lastModel.id)}>
            {t('Останній перегляд','Last viewed')} · SAHARA {lastModel.name} <ArrowUpRight size={16}/>
          </button>}
          <div className="gallery-launch-panel">
            <picture><source media="(max-width: 760px)" srcSet={asset('/images/sahara-context-mobile.webp')}/><StaticImage src={asset('/images/sahara-context-v2.webp')} srcSet={`${asset('/images/sahara-context-mobile.webp')} 768w, ${asset('/images/sahara-context-v2.webp')} 1536w`} sizes="90vw" decoding="async" alt={t('Сушарка SAHARA поруч із зерновим комплексом','SAHARA dryer alongside a grain facility')} width={1536} height={864} className="gallery-launch-image" loading="lazy" /></picture>
            <div className="gallery-launch-copy">

              <h2>{t('Шість моделей SAHARA','Six SAHARA models')}</h2>
              <ModelExplorer savedIds={savedIds} setSavedIds={setSavedIds} en={en} onResume={galleryFromCalculator?()=>{setGalleryOpen(false);setGalleryFromCalculator(false);setCalculatorOpen(true);}:undefined} open={galleryOpen} initialModelId={galleryModel} onOpenChange={value=>{setGalleryOpen(value);if(!value){setGalleryModel(null);setGalleryFromCalculator(false);}}} onCalculate={calculateModel} />
              <a className="text-link" href="#calculator" aria-haspopup="dialog" onClick={event=>{event.preventDefault();event.currentTarget.focus();setCalculatorOpen(true);}}>{t('Відкрити калькулятор','Open calculator')}<ArrowUpRight size={18}/></a>
            </div>
          </div>
          <details className="home-extra model-list">
            <summary>{t('Продуктивність на кукурудзі','Corn output by model')}</summary>
            <p className="model-comparison-context">{t('Вихід сухого зерна за годину. ','Dried grain output per hour. ')}{localText(site.models[0].specifications[0].label,en)}.</p><div className="product-previews">{site.models.map(m=><button key={m.id} type="button" className="product-preview" aria-label={t('Відкрити галерею продуктів: ','Open product gallery: ')+m.name} aria-expanded={galleryOpen} aria-controls="model-gallery" onClick={event=>{event.currentTarget.focus();setGalleryModel(m.id);setGalleryOpen(true);}}><Image src={asset('/sahara-preview.webp')} width={240} height={240} alt={`${m.name} — ${t('технічна ілюстрація серії','technical series illustration')}`} loading="lazy"/><span className="preview-copy"><strong>{m.name}</strong><span className="preview-capacity"><b>{localText(m.specifications[0].value,en).split(' ')[0]}</b> {localText(m.specifications[0].value,en).split(' ').slice(1).join(' ')}<CapacityBar models={site.models} model={m} row={m.specifications[0].id}/></span></span><ArrowUpRight aria-hidden="true" size={18}/></button>)}</div>
          </details>
          <ModelChart en={en}/>
        </section>

        <ModelDetails en={en} id={detailModel} onSwitch={id=>{
          setDetailModel(id);
          const url=new URL(location.href);
          if(!url.searchParams.has('model'))return;
          url.searchParams.set('model',id);
          history.replaceState(history.state,'',url);
        }} onClose={()=>setDetailModel(null)} onCalculate={calculateModel} />
        <Calculator choice={choice} clearChoice={()=>setChoice(null)} en={en} faqTarget={faqTarget} clearTarget={()=>setFaqTarget(null)} onBrowseModels={()=>{setGalleryFromCalculator(true);setCalculatorOpen(false);setGalleryModel(selectedModel);setGalleryOpen(true);}} model={selectedModel} onModelChange={setSelectedModel} open={calculatorOpen} onOpenChange={setCalculatorOpen} />
        <About en={en} />
        {site.equipmentPublished && <section id="equipment" className="section">
          <p className="eyebrow">{t('Додаткове обладнання', 'Optional equipment')}</p>
          <h2>
            {t('Єдина система.', 'One system.')}{' '}
            <em>{t('Більше можливостей.', 'More possibilities.')}</em>
          </h2>
          <div className="equipment">
            {[
              t('Транспортери', 'Conveyors'),
              t('Сепаратори', 'Separators'),
              t('Системи автоматизації', 'Automation systems'),
            ].map((s, i) => (
              <button key={s} onClick={() => O(s)}>
                <span>0{i + 1}</span>
                <h3>{s}</h3>
                <ArrowUpRight />
              </button>
            ))}
          </div>
        </section>}
        <ContentSections en={en} onCalculate={target=>{setFaqTarget(target);setCalculatorOpen(true);}} />
      </main>
      <footer className="site-footer">
        <div className="footer-main">
          <section className="footer-identity" aria-label="ARQON">
            <a className="brand footer-logo" href="#main">
              <StaticImage loading="lazy" src={asset('/arqon-logo-600.webp')} srcSet={asset('/arqon-logo-360.webp')+' 360w, '+asset('/arqon-logo-600.webp')+' 600w'} sizes="160px" width={600} height={247} alt="ARQON Engineering & Innovation" />
              <StaticImage loading="lazy" className="brand-light-letters" src={asset('/arqon-logo-600.webp')} srcSet={asset('/arqon-logo-360.webp')+' 360w, '+asset('/arqon-logo-600.webp')+' 600w'} sizes="160px" width={600} height={247} alt="" aria-hidden="true" />
            </a>
          </section>
          <nav className="footer-nav" aria-labelledby="footer-nav-title">
            <h2 id="footer-nav-title" className="footer-caption">{t('Розділи', 'Explore')}</h2>
            {nav.filter(([id])=>['about','products','technology','calculator','contacts','faq'].includes(id)).map(([id,label])=><a key={id} href={'#'+id}>{label}<ArrowUpRight size={15}/></a>)}
          </nav>
          {!!site.socials.length && <nav className="footer-socials" aria-labelledby="footer-social-title">
            <h2 id="footer-social-title" className="footer-caption">{t('Соціальні мережі', 'Social')}</h2>
            {site.socials.map((s) => <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>)}
          </nav>}
          <a className="footer-top" href="#main" aria-label={t('На початок', 'Back to top')}>↑</a>
        </div>
        <div className="footer-meta">
          <small className="footer-copyright">© 2026 ARQON. {t('Всі права захищені.', 'All rights reserved.')}</small>
          {!!(localText(site.privacy, en) || localText(site.terms, en)) && <nav className="footer-legal" aria-label={t('Правова інформація', 'Legal')}>
            {!!localText(site.privacy, en) && <a href="#privacy" onClick={() => { document.querySelector<HTMLDetailsElement>('#privacy')!.open = true; }}>{t('Конфіденційність', 'Privacy')}</a>}
            {!!localText(site.terms, en) && <a href="#terms" onClick={() => { document.querySelector<HTMLDetailsElement>('#terms')!.open = true; }}>{t('Умови використання', 'Terms of use')}</a>}
          </nav>}
        </div>
      </footer>
      {process.env.NEXT_PUBLIC_FAQ_ONLY !== 'true' && <Dialog open={!!modal} onOpenChange={(v) => !v && O('')}>
        <DialogContent className="arqon-dialog" showCloseButton={false}>
          <DialogClose
            className="modal-close"
            aria-label={t('Закрити', 'Close')}
          >
            ×
          </DialogClose>
          <DialogTitle>{modal}</DialogTitle>
          <DialogDescription>
            {t(
              'Залиште контакти для підбору обладнання та індивідуальної пропозиції.',
              'Leave your details for equipment selection and an individual proposal.',
            )}
          </DialogDescription>
          <EnquiryForm key={modal} en={en} subject={modal} />
          <button className="text-link" onClick={() => O('')}>
            {t('Зрозуміло', 'Got it')}
          </button>
        </DialogContent>
      </Dialog>}
      <nav className="mobile-section-nav" aria-label={t('Швидкі переходи','Quick navigation')} data-visible={!!activeSection&&activeSection!=='technology'}>
        <a href="#technology" aria-current={activeSection==='technology'?'location':undefined}>{t('Технологія','Technology')}</a>
        <a href="#products" aria-current={activeSection==='products'?'location':undefined}>{t('Підбір','Find a dryer')}</a>
        <button type="button" aria-haspopup="dialog" onClick={event=>{event.currentTarget.focus();setCalculatorOpen(true);}}>{t('Калькулятор','Calculator')}</button>
      </nav>
      <Analytics en={en} />
    </>
  );
}
