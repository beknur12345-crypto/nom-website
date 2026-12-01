import { About } from '@/components/About/About';
import { Articles } from '@/components/Articles/Articles';
import { Audience } from '@/components/Audience/Audience';
import { Banner } from '@/components/Banner/Banner';
import { Author } from '@/components/Author/Author';
import { ContactSection } from '@/components/ContactForm/ContactSection';
import { Footer } from '@/components/Footer/Footer';
import { Header } from '@/components/Header/Header';
import { Hero } from '@/components/Hero/Hero';
import { JsonLd } from '@/components/JsonLd';
import { OrderSection } from '@/components/OrderForm/OrderSection';
import { getPublishedArticles } from '@/lib/articles';
import { isEmailConfigured } from '@/lib/email';
import { navLinks } from '@/lib/nav';
import { getStock } from '@/lib/stock';

// Re-check the stock at most once a minute (orders refresh it immediately).
export const revalidate = 60;

export default async function Home() {
  const [stock, latest] = await Promise.all([getStock(), getPublishedArticles(3)]);
  // Without email delivery, contact messages would be silently dropped, so hide the form.
  const contactEnabled = isEmailConfigured();
  const links = navLinks({ hasArticles: latest.length > 0 });
  return (
    <>
      <JsonLd />
      <a className="skip-link" href="#main">
        Үндсэн агуулга руу очих
      </a>
      <Banner />
      <Header links={links} />
      <main id="main">
        <Hero />
        <About />
        <Audience />
        <Author />
        <OrderSection stock={stock} />
        <Articles articles={latest} />
        {contactEnabled && <ContactSection />}
      </main>
      <Footer />
    </>
  );
}
