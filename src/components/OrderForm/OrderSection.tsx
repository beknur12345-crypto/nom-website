import Image from 'next/image';
import cover from '@/assets/book.webp';
import { site } from '@/content/site';
import { isPriceSet } from '@/lib/pricing';
import { OrderForm } from './OrderForm';
import styles from './OrderForm.module.css';

/** "550,000 төгрөг", spelled out as on the poster. */
const tugrik = (n: number) => `${new Intl.NumberFormat('en-US').format(n)} төгрөг`;

export function OrderSection({ stock }: { stock: number | null }) {
  return (
    <section className={styles.order} id="order" aria-labelledby="order-title">
      <div className={styles.intro}>
        <h2 id="order-title">
          Ном <br />
          захиалах
        </h2>
        {isPriceSet() && (
          <div className={styles.priceTag}>
            <p className={styles.priceMain}>
              <span>Номын үнэ</span>
              <b>{tugrik(site.pricing.unitPrice)}</b>
            </p>
            <p className={styles.priceBulk}>
              {site.pricing.bulk.minQty - 1} ширхэгээс дээш авбал нэг бүр нь{' '}
              <b>{tugrik(site.pricing.bulk.unitPrice)}</b>
            </p>
            {site.pricing.delivery === 0 && <p className={styles.priceFree}>Хүргэлт үнэгүй</p>}
          </div>
        )}
        <p className={styles.printNote}>{site.printRunNote}</p>
        <p className={styles.printNote}>
          <strong>{site.piracyReward}</strong>
        </p>
        <Image className={styles.cover} src={cover} alt="" sizes="372px" />
      </div>
      <OrderForm stock={stock} />
    </section>
  );
}
