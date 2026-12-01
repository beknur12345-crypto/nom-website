import type { Metadata } from 'next';
import Link from 'next/link';
import { ArticleCard } from '@/components/Articles/ArticleCard';
import styles from '@/components/Articles/Articles.module.css';
import { Footer } from '@/components/Footer/Footer';
import { Banner } from '@/components/Banner/Banner';
import { Header } from '@/components/Header/Header';
import { site } from '@/content/site';
import { getPublishedArticles } from '@/lib/articles';
import { navLinks } from '@/lib/nav';

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Мэдээ мэдээлэл | ${site.title}`,
  description: `${site.author}: улс төр, стратегийн харилцааны тухай мэдээ.`,
  alternates: { canonical: '/niitlel' },
};

export default async function ArticlesPage() {
  const list = await getPublishedArticles();
  return (
    <>
      <Banner home={false} />
      <Header links={navLinks({ hasArticles: list.length > 0, home: false })} home={false} orderCta={false} />
      <main id="main" className={styles.page}>
        <Link className={styles.back} href="/">
          ← Буцах
        </Link>
        <h1>Мэдээ мэдээлэл</h1>
        {list.length === 0 ? (
          <p className={styles.excerpt} style={{ marginTop: 24 }}>
            Удахгүй мэдээ нэмэгдэнэ.
          </p>
        ) : (
          <div className={styles.list}>
            {list.map((a) => (
              <ArticleCard key={a.id} article={a} headingLevel={2} />
            ))}
          </div>
        )}
      </main>
      <Footer share={false} />
    </>
  );
}
