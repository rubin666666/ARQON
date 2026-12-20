import {Truck, Wrench, Blocks} from 'lucide-react';
import description from '@/config/dryer-description.json';
import {localText} from '@/lib/site';
export function ProductBenefits({en}:{en:boolean}) {
 const items=[{index:0,Icon:Truck},{index:1,Icon:Wrench},{index:4,Icon:Blocks}];
 return <section id="dryer-benefits" className="section product-benefits" aria-labelledby="product-benefits-title"><div className="section-heading"><div><p className="eyebrow">{en?'Practical advantages':'Практичні переваги'}</p><h2 id="product-benefits-title">{en?'Equipment that fits your farm':'Обладнання під умови господарства'}</h2></div></div><div className="product-benefit-grid">{items.map(({index,Icon})=>{const item=description.benefits[index];return <article key={item.title.en}>
    <details>
      <summary><Icon size={24} aria-hidden="true"/><h3>{localText(item.title,en)}</h3></summary>
      {item.paragraphs.map(p=><p key={p.en}>{localText(p,en)}</p>)}
    </details>
  </article>;})}</div></section>;
}
