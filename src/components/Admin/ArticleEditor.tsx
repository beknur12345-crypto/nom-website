'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { saveArticle, type ArticleState } from '@/app/admin/article-actions';
import type { Article } from '@/db/schema';
import { Submit } from './ClientBits';
import { MediaPicker } from './MediaPicker';
import styles from './Admin.module.css';

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ulaanbaatar' });

export function ArticleEditor({ article, uploadsEnabled }: { article?: Article; uploadsEnabled: boolean }) {
  const [state, action] = useActionState<ArticleState, FormData>(saveArticle, {});
  const [uploading, setUploading] = useState(false);
  const e = state.errors ?? {};
  const err = (k: keyof typeof e) =>
    e[k] ? (
      <p className="field__error" id={`${k}-error`} role="alert">
        {e[k]}
      </p>
    ) : null;
  const a11y = (k: keyof typeof e) =>
    e[k] ? { 'aria-invalid': true, 'aria-describedby': `${k}-error` } : {};
  // After a failed save React resets the form to its defaults, so the defaults are
  // what was just typed; otherwise everything the admin wrote would be wiped.
  const v = state.values;
  const messages = Object.values(e).filter(Boolean);

  // A failed save: bring the first field that needs fixing into view.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.errors) return;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
    first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (first?.matches('input, textarea')) first.focus({ preventScroll: true });
  }, [state]);

  return (
    <form ref={formRef} action={action} className={styles.editor} noValidate>
      {article && <input type="hidden" name="id" value={article.id} />}
      {err('form')}

      <label className="field">
        <span className="field__label">Гарчиг</span>
        <input
          className="input"
          name="title"
          defaultValue={v?.title ?? article?.title}
          required
          maxLength={200}
          {...a11y('title')}
        />
        {err('title')}
      </label>

      <div className={styles.editorRow}>
        <label className="field">
          <span className="field__label">Огноо</span>
          <input
            className="input"
            type="date"
            name="publishedOn"
            defaultValue={v?.publishedOn ?? article?.publishedOn ?? today()}
            required
            {...a11y('publishedOn')}
          />
          {err('publishedOn')}
        </label>
        <label className="field">
          <span className="field__label">Эх сурвалж (заавал биш)</span>
          <input
            className="input"
            name="sourceName"
            defaultValue={v?.sourceName ?? article?.sourceName ?? ''}
            placeholder="Жишээ нь: Өдрийн сонин"
          />
        </label>
      </div>

      <label className="field">
        <span className="field__label">Эх сурвалжийн холбоос (заавал биш)</span>
        <input
          className="input"
          type="text"
          name="sourceUrl"
          inputMode="url"
          defaultValue={v?.sourceUrl ?? article?.sourceUrl ?? ''}
          placeholder="https://ikon.mn/… эсвэл facebook.com/…"
          {...a11y('sourceUrl')}
        />
        {err('sourceUrl')}
      </label>

      <label className="field">
        <span className="field__label">Товч агуулга</span>
        <textarea
          className="input"
          name="excerpt"
          rows={2}
          maxLength={400}
          defaultValue={v?.excerpt ?? article?.excerpt}
          placeholder="Жагсаалтад харагдах 1–2 өгүүлбэр. Хоосон орхивол эхний догол мөрийг ашиглана."
        />
      </label>

      <label className="field">
        <span className="field__label">Мэдээний текст</span>
        <textarea
          className="input"
          name="body"
          rows={16}
          defaultValue={v?.body ?? article?.body}
          {...a11y('body')}
        />
        <span className={styles.hint}>
          Догол мөрийн хооронд хоосон мөр үлдээнэ. Дэд гарчиг бол мөрийн эхэнд <code>## </code> бичнэ. Өөр
          сайтад гарсан мэдээ бол текстгүйгээр зөвхөн холбоосыг нь, эсвэл зөвхөн зураг, PDF оруулж болно.
        </span>
        {err('body')}
      </label>

      <MediaPicker
        initialImages={article?.images ?? []}
        initialFiles={article?.files ?? []}
        enabled={uploadsEnabled}
        error={e.media}
        onBusyChange={setUploading}
      />

      {messages.length > 0 && (
        <div className={styles.saveError} role="alert">
          <b>Хадгалагдсангүй.</b> Дараахыг засаад дахин дарна уу:
          <ul>
            {messages.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.editorActions}>
        <Submit className="btn" name="intent" value="publish" disabled={uploading}>
          {article?.isPublished ? 'Хадгалах' : 'Нийтлэх'}
        </Submit>
        {!article?.isPublished && (
          <Submit className="btn btn--alt" name="intent" value="draft" disabled={uploading}>
            Ноорог болгон хадгалах
          </Submit>
        )}
        {uploading && <span className={styles.hint}>Файл хуулж дуустал хүлээнэ үү…</span>}
        <Link className={styles.clear} href="/admin/medee">
          Болих
        </Link>
      </div>
    </form>
  );
}
