import styles from './Banner.module.css';

/** Announcement bar above the menu. Scrolls away, so the sticky menu keeps its place. */
export function Banner({ home = true }: { home?: boolean }) {
  return (
    <a className={styles.banner} href={home ? '#order' : '/#order'}>
      <span className={styles.text}>Урьдчилсан захиалга эхэллээ</span>
      <span className={styles.cta} aria-hidden="true">
        Захиалах →
      </span>
    </a>
  );
}
