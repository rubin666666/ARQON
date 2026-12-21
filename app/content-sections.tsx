'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  ArrowUpRight,
  Plus,
  Play,
  MapPin,
  Mail,
  Phone,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';
import { site, asset, localText, hasContacts, canSubmit } from '@/lib/site';
import dryerDescription from '@/config/dryer-description.json';
import {FaqItem,type CalculatorTarget} from './faq-item';
import { EnquiryForm } from './enquiry-form';
function FaqSection({ en,onCalculate }: { en: boolean; onCalculate:(target:CalculatorTarget)=>void }) {
  const t = (a: string, b: string) => (en ? b : a);
  const [query,setQuery]=useState('');
  useEffect(()=>{
    const reset=()=>{if(location.hash.startsWith('#faq'))setQuery('');};
    window.addEventListener('hashchange',reset);
    return ()=>window.removeEventListener('hashchange',reset);
  },[]);
  const normalize=(text:string)=>text.toLowerCase().replace(/[’'ʼ]/g,'').trim();
  const terms=normalize(query).split(/\s+/);
  const faqTopics=[{id:'choosing',uk:'Вибір сушарки',en:'Choosing a dryer',questions:[
 {question:{uk:'Які культури наведені в характеристиках?',en:'Which crops are listed in the specifications?'},answer:{uk:'У характеристиках наведені режими сушіння для культур: '+site.models[0].specifications.slice(0,3).map(s=>s.label.uk.split(':')[0]).join(', ')+'. Для кожної культури вказані початкова й кінцева вологість та температура повітря.',en:'The specifications list drying conditions for: '+site.models[0].specifications.slice(0,3).map(s=>s.label.en.split(':')[0]).join(', ')+'. Each crop includes incoming and final moisture and air temperature.'}},
 {question:{uk:'Чим відрізняються моделі SAHARA?',en:'How do SAHARA models differ?'},answer:{uk:site.productIntro.uk+' У галереї можна порівняти характеристики 2–3 моделей за однакових умов сушіння.',en:site.productIntro.en+' In the gallery, compare the specifications of 2–3 models under the same drying conditions.'}},
 {question:{uk:'Що потрібно знати про монтаж?',en:'What should I know about installation?'},answer:dryerDescription.benefits[1].paragraphs[0]}
 ]},{id:'technology',uk:'Технологія сушіння',en:'Drying technology',questions:site.faq.slice(0,1)},{id:'calculation',uk:'Розрахунок і збереження',en:'Calculation and saving',questions:site.faq.slice(1)}].map(group=>({...group,questions:group.questions.filter(f=>localText(f.question,en)&&localText(f.answer,en))})).filter(group=>group.questions.length);
  const matches=faqTopics.map(group=>({...group,questions:group.questions.filter(f=>{
    const text=normalize([en?group.en:group.uk,localText(f.question,en),localText(f.answer,en)].join(' '));
    return terms.every(term=>text.includes(term));
  })})).filter(group=>group.questions.length);
  return site.faq.some(f => localText(f.question, en) && localText(f.answer, en)) ? (
        <section className="section faq-section" id="faq">
          <p className="eyebrow">FAQ</p>
          <h2>{t('Питання та відповіді', 'Questions and answers')}</h2>
          <div className="faq-search">
            <input type="search" aria-label={t('Пошук у FAQ','Search FAQ')} placeholder={t('Пошук у питаннях і відповідях','Search questions and answers')}
              value={query} onChange={event=>setQuery(event.target.value)}/>
            {query&&<button type="button" className="text-link" onClick={()=>setQuery('')}>{t('Очистити','Clear')}</button>}
            <output>{query&&(matches.length?t('Знайдено питань — ','Questions found — ')+matches.reduce((n,g)=>n+g.questions.length,0):t('Нічого не знайдено. Спробуйте інше слово.','No matches. Try another word.'))}</output>
          </div>
          <div className="faq-groups" data-filtered={!!query}>
            {matches.map(group=>{
              const questions=group.questions;
              return <details className="faq-topic" key={group.id} open={!!query.trim()}>
                <summary id={'faq-topic-'+group.id}><h3>{en?group.en:group.uk}</h3></summary>
                <div className="faq-list">{questions.map(f=><FaqItem onCalculate={onCalculate} key={f.question.en} question={f.question} answer={f.answer} en={en}/>)}</div>
              </details>;
            })}
          </div>
        </section>
      ) : null;
}
export function ContentSections({ en,onCalculate }: { en: boolean; onCalculate:(target:CalculatorTarget)=>void }) {
  if (process.env.NEXT_PUBLIC_FAQ_ONLY === 'true') return <FaqSection en={en} onCalculate={onCalculate}/>;
  return <FullSections en={en} onCalculate={onCalculate}/>;
}
function FullSections({ en,onCalculate }: { en: boolean; onCalculate:(target:CalculatorTarget)=>void }) {
  const t = (a: string, b: string) => (en ? b : a);
  const [photo, setPhoto] = useState<number | null>(null),
    [playing, setPlaying] = useState<string | null>(null),
    [showMap, setShowMap] = useState(false);
  const [media, setMedia] = useState<'photo'|'video'>('photo');
  useEffect(()=>{
    function syncMedia(){setMedia(location.hash==='#video' && site.videos.length ? 'video':'photo');setPlaying(null);}
    syncMedia(); window.addEventListener('hashchange',syncMedia); return ()=>window.removeEventListener('hashchange',syncMedia);
  },[]);
  const contacts = site.contact;
  const nextPhoto = (delta: number) =>
    setPhoto((v) =>
      v === null ? null : (v + delta + site.photos.length) % site.photos.length,
    );
  return (
    <>
      {(site.photos.length > 0 || site.videos.length > 0) && <section className="section media-grid media-unified">
        <div className="media-heading"><p className="eyebrow">{t('Медіа','Media')}</p><h2>{t('SAHARA в деталях.','SAHARA in detail.')}</h2>
        {site.videos.length > 0 && <div className="media-controls" aria-label={t('Тип матеріалів','Media type')}>
          <button className="button button-secondary" aria-pressed={media==='photo'} onClick={()=>{setMedia('photo');setPlaying(null);}}>{t('Фото','Photos')} ({site.photos.length})</button>
          <button className="button button-secondary" aria-pressed={media==='video'} onClick={()=>setMedia('video')}>{t('Відео','Videos')} ({site.videos.length})</button>
        </div>}</div>
        <div id="photo" hidden={media!=='photo'}>
          <div className="photo-grid">
            {site.photos.map((p, i) => (
              <button
                key={p.src}
                className="gallery"
                onClick={() => setPhoto(i)}
                aria-label={t('Збільшити: ', 'Enlarge: ') + p[en ? 'en' : 'uk']}
              >
                <Image
                  width={1024}
                  height={1024}
                  src={asset(p.src)}
                  alt={p[en ? 'en' : 'uk']}
                  loading="lazy"
                />
                <span>
                  {p[en ? 'en' : 'uk']}
                  <Plus size={18} />
                </span>
              </button>
            ))}
          </div>
        </div>
        {site.videos.length > 0 && <div id="video" hidden={media!=='video'}>

          {site.videos.length ? (
            site.videos.map((v) => (
              <div key={v.id} className="video-frame">
                {media === 'video' && playing === v.id ? (
                  <iframe
                    title={localText(v.title, en)}
                    src={
                      v.provider === 'youtube'
                        ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}`
                        : `https://player.vimeo.com/video/${encodeURIComponent(v.id)}`
                    }
                    allow="fullscreen; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                  />
                ) : (
                  <button onClick={() => setPlaying(v.id)}>
                    <Play />
                    <span>{localText(v.title, en)}</span>
                    <small>
                      {t('Завантажити відео з ', 'Load video from ')}
                      {v.provider === 'youtube' ? 'YouTube' : 'Vimeo'}
                    </small>
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="video-placeholder">
              <span>SAHARA / FILM</span>
              <Play size={40} strokeWidth={1} />
              <p>
                {t(
                  'Відео роботи обладнання буде додано після отримання матеріалів.',
                  'Equipment videos will be added when the footage is available.',
                )}
              </p>
            </div>
          )}
        </div>}
      </section>}
      <FaqSection en={en} onCalculate={onCalculate}/>
      {hasContacts(en) && <section id="contacts" className="section contacts">
        <div>
          <p className="eyebrow">{t('Контакти в Україні', 'Contacts in Ukraine')}</p>
          <h2>
            {t('Ваш наступний сезон', 'Your next season')}
            <br />
            <em>{t('починається тут.', 'starts here.')}</em>
          </h2>
          <div className="contact-links">
            {contacts.phone && (
              <a href={'tel:' + contacts.phone.replace(/[^+\d]/g, '')}>
                <Phone size={20} />
                {contacts.phone}
              </a>
            )}
            {contacts.email && (
              <a href={'mailto:' + contacts.email}>
                <Mail size={20} />
                {contacts.email}
              </a>
            )}
            {localText(contacts.address, en) && (
              <p>
                <MapPin size={20} />
                {localText(contacts.address, en)}
              </p>
            )}
          </div>
          {!contacts.phone && !contacts.email && (
            <p className="muted">
              {t(
                'Контактні дані українського представництва готуються до публікації.',
                'Contact details for the Ukrainian office are being prepared for publication.',
              )}
            </p>
          )}
          <div className="messengers">
            {(['telegram', 'whatsapp', 'viber'] as const)
              .filter((key) => contacts[key])
              .map((key) => (
                <a
                  key={key}
                  href={contacts[key]}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {key[0].toUpperCase() + key.slice(1)}
                  <ArrowUpRight size={15} />
                </a>
              ))}
          </div>
          {contacts.mapEmbedUrl && (
            <div className="map-frame">
              {showMap ? (
                <iframe
                  title={t('ARQON на карті', 'ARQON on the map')}
                  src={contacts.mapEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <button className="button" onClick={() => setShowMap(true)}>
                  <MapPin size={18} />
                  {t('Відкрити Google Maps', 'Open Google Maps')}
                </button>
              )}
            </div>
          )}
        </div>
        {canSubmit(en) && <div className="contact-panel">
          <h3>
            {t('Обговоримо ваше господарство', 'Let’s discuss your farm')}
          </h3>
          <p>
            {t(
              'Залиште контакти та коротко опишіть потреби.',
              'Leave your details and briefly describe your requirements.',
            )}
          </p>
          <EnquiryForm en={en} message subject="Contact enquiry" />
        </div>}
      </section>}
      {site.partners.length > 0 && <section id="partners" className="partners">
        <span className="eyebrow">{t('Партнери', 'Partners')}</span>
        {site.partners.length ? (
          <div className="partner-grid">
            {site.partners.map((p) => (
              <div key={p.name}>
                {p.url ? (
                  <a href={p.url} target="_blank" rel="noopener noreferrer">
                    <Image
                      src={asset(p.logo)}
                      width={160}
                      height={70}
                      alt={p.name}
                    />
                  </a>
                ) : (
                  <Image
                    src={asset(p.logo)}
                    width={160}
                    height={70}
                    alt={p.name}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <p>
            {t(
              'Інформація про технологічних партнерів буде додана після підтвердження.',
              'Technology partners will be listed following confirmation.',
            )}
          </p>
        )}
      </section>}
      {(localText(site.privacy, en) || localText(site.terms, en)) && <section className="legal-section">
        {!!localText(site.privacy, en) && <details id="privacy">
          <summary>{t('Політика конфіденційності', 'Privacy policy')}</summary>
          <p>
            {localText(site.privacy, en) ||
              t(
                'Текст політики очікує погодження ARQON. До його публікації надсилання заявок вимкнено. Налаштування теми й аналітики зберігаються лише у вашому браузері.',
                'The privacy policy is awaiting ARQON approval. Enquiry submission is disabled until it is published. Theme and analytics preferences are stored only in your browser.',
              )}
          </p>
        </details>}
        {!!localText(site.terms, en) && <details id="terms">
          <summary>{t('Умови використання', 'Terms of use')}</summary>
          <p>
            {localText(site.terms, en) ||
              t(
                'Це попередня версія сайту для погодження. Характеристики та розрахунки потребують підтвердження виробником. Комерційні умови надаються окремо.',
                'This is a preliminary website for review. Specifications and calculations require manufacturer confirmation. Commercial terms are provided separately.',
              )}
          </p>
        </details>}
      </section>}
      <Dialog open={photo !== null} onOpenChange={(v) => !v && setPhoto(null)}>
        <DialogContent className="image-dialog" showCloseButton={false}>
          <DialogClose
            className="modal-close"
            aria-label={t('Закрити', 'Close')}
          >
            ×
          </DialogClose>
          <DialogTitle>{t('Фотогалерея', 'Photo gallery')}</DialogTitle>
          <DialogDescription>
            {photo !== null ? site.photos[photo]?.[en ? 'en' : 'uk'] : ''}
          </DialogDescription>
          {photo !== null && (
            <Image
              width={1024}
              height={1024}
              src={asset(site.photos[photo].src)}
              alt={site.photos[photo][en ? 'en' : 'uk']}
            />
          )}{' '}
          {site.photos.length > 1 && (
            <div className="gallery-controls">
              <button
                className="icon"
                aria-label={t('Попереднє фото', 'Previous photo')}
                onClick={() => nextPhoto(-1)}
              >
                <ChevronLeft />
              </button>
              <span>
                {(photo ?? 0) + 1} / {site.photos.length}
              </span>
              <button
                className="icon"
                aria-label={t('Наступне фото', 'Next photo')}
                onClick={() => nextPhoto(1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
