'use client';

import { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  inventoryItemSchema,
  InventoryItemInput,
  CATEGORIES,
  CONDITIONS,
  STORES,
  METAL_TYPES,
  GEMSTONE_TYPES,
  MAX_PHOTOS,
} from '@/lib/schema';
import { useLiff, sendConfirmationToChat, closeLiffWindow } from '@/lib/liff-client';

const BRANDS = ['Cartier', 'Van Cleef & Arpels', 'Tiffany & Co.', 'Bulgari', 'Harry Winston', 'Mikimoto', 'Rolex', 'Patek Philippe', 'Other'];

type Step = 'photo' | 'details' | 'ticket';

export default function RegisterPage() {
  const liff = useLiff();
  const [step, setStep] = useState<Step>('photo');
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState<InventoryItemInput | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<InventoryItemInput>({
    resolver: zodResolver(inventoryItemSchema),
    defaultValues: { lineUserId: '', category: undefined, condition: undefined, store: undefined },
  });

  const category = watch('category');

  // Keep lineUserId in the form in sync with the resolved LIFF profile.
  if (liff.userId && watch('lineUserId') !== liff.userId) {
    setValue('lineUserId', liff.userId);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS - photos.length);
    if (files.length === 0) return;

    Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          })
      )
    ).then((dataUrls) => {
      const next = [...photos, ...dataUrls];
      setPhotos(next);
      setValue('photoDataUrls', next);
    });
  }

  function removePhoto(index: number) {
    const next = photos.filter((_, i) => i !== index);
    setPhotos(next);
    setValue('photoDataUrls', next);
  }

  async function onSubmit(data: InventoryItemInput) {
    setSubmitting(true);
    try {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Registration failed');
      setSubmitted(data);
      setStep('ticket');
      await sendConfirmationToChat(`Registered ${data.productName}${data.brand ? ` (${data.brand})` : ''} — ¥${data.price.toLocaleString()}`);
    } catch (err) {
      console.error(err);
      alert('Could not register the item. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (liff.error) {
    return <ErrorScreen message={liff.error} />;
  }

  if (!liff.ready) {
    return <LoadingScreen />;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-5 pb-10 pt-8">
      <Header staffName={liff.displayName} step={step} />

      {step === 'photo' && (
        <section className="mt-8 flex flex-1 flex-col items-center justify-center gap-6 text-center">
          {photos.length === 0 ? (
            <div className="rounded-tag border border-dashed border-hairline p-10">
              <p className="font-display text-xl italic text-brassLight">New item</p>
              <p className="mt-2 text-sm text-muted">Photograph the piece to begin the appraisal ticket.</p>
            </div>
          ) : (
            <div className="grid w-full grid-cols-3 gap-2">
              {photos.map((src, i) => (
                <div key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Item photo ${i + 1}`} className="h-24 w-full rounded-tag object-cover" />
                  <button
                    onClick={() => removePhoto(i)}
                    className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-burgundy text-xs text-ivory"
                    aria-label="Remove photo"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={handleFile}
            className="hidden"
          />
          {photos.length < MAX_PHOTOS && (
            <button
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-tag bg-brass py-3 font-body text-sm font-medium text-ink transition hover:bg-brassLight"
            >
              {photos.length === 0 ? 'Take photo' : `Add another photo (${photos.length}/${MAX_PHOTOS})`}
            </button>
          )}
          {photos.length > 0 && (
            <button
              onClick={() => setStep('details')}
              className="w-full rounded-tag border border-brass py-3 text-sm text-brassLight"
            >
              Continue
            </button>
          )}
          <button onClick={() => setStep('details')} className="text-xs text-muted underline underline-offset-4">
            Skip photo for now
          </button>
        </section>
      )}

      {step === 'details' && (
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-1 flex-col gap-5">
          {photos.length > 0 && (
            <div className="flex gap-2 overflow-x-auto">
              {photos.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt="Item" className="h-20 w-20 flex-none rounded-tag object-cover" />
              ))}
            </div>
          )}

          <Field label="Category" error={errors.category?.message}>
            <select {...register('category')} className={inputCls}>
              <option value="">Select category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Brand (optional)" error={errors.brand?.message}>
            <select {...register('brand')} className={inputCls}>
              <option value="">No brand / bespoke</option>
              {BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Item name" error={errors.productName?.message}>
            <input {...register('productName')} placeholder="e.g. Solitaire ring, 0.5ct" className={inputCls} />
          </Field>

          <Field label="Price (¥)" error={errors.price?.message}>
            <input
              type="number"
              inputMode="numeric"
              {...register('price', { valueAsNumber: true })}
              placeholder="1200000"
              className={inputCls}
            />
          </Field>

          <Field label="Condition grade" error={errors.condition?.message}>
            <div className="grid grid-cols-4 gap-2">
              {CONDITIONS.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" value={c} {...register('condition')} className="peer sr-only" />
                  <div className="rounded-tag border border-hairline py-2 text-center text-sm text-muted peer-checked:border-brass peer-checked:bg-brass/10 peer-checked:text-brassLight">
                    {c}
                  </div>
                </label>
              ))}
            </div>
          </Field>

          <Field label="Store" error={errors.store?.message}>
            <select {...register('store')} className={inputCls}>
              <option value="">Select store</option>
              {STORES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>

          <div className="border-t border-hairline pt-4">
            <p className="mb-3 text-xs uppercase tracking-wide text-brass">Metal</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type" error={errors.metalType?.message}>
                <select {...register('metalType')} className={inputCls}>
                  <option value="">—</option>
                  {METAL_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Purity" error={errors.metalPurity?.message}>
                <input {...register('metalPurity')} placeholder="18K, PT950, 925" className={inputCls} />
              </Field>
            </div>
            <div className="mt-3">
              <Field label="Weight (g)" error={errors.metalWeight?.message}>
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  {...register('metalWeight', { valueAsNumber: true })}
                  placeholder="5.2"
                  className={inputCls}
                />
              </Field>
            </div>
          </div>

          {category !== 'Watch' && (
            <div className="border-t border-hairline pt-4">
              <p className="mb-3 text-xs uppercase tracking-wide text-brass">Gemstone (optional)</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type" error={errors.gemstoneType?.message}>
                  <select {...register('gemstoneType')} className={inputCls}>
                    <option value="">—</option>
                    {GEMSTONE_TYPES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Carat weight" error={errors.caratWeight?.message}>
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    {...register('caratWeight', { valueAsNumber: true })}
                    placeholder="0.5"
                    className={inputCls}
                  />
                </Field>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Clarity" error={errors.gemstoneClarity?.message}>
                  <input {...register('gemstoneClarity')} placeholder="VS1, SI2…" className={inputCls} />
                </Field>
                <Field label="Color" error={errors.gemstoneColor?.message}>
                  <input {...register('gemstoneColor')} placeholder="D, G…" className={inputCls} />
                </Field>
              </div>
            </div>
          )}

          <Field label="Certification (optional)" error={errors.certification?.message}>
            <input {...register('certification')} placeholder="GIA report #, hallmark…" className={inputCls} />
          </Field>

          <Field label="Notes (optional)" error={errors.notes?.message}>
            <textarea {...register('notes')} rows={2} className={inputCls} />
          </Field>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-tag bg-brass py-3 text-sm font-medium text-ink transition hover:bg-brassLight disabled:opacity-50"
          >
            {submitting ? 'Registering…' : 'Review ticket'}
          </button>
        </form>
      )}

      {step === 'ticket' && submitted && <Ticket item={submitted} onDone={closeLiffWindow} />}
    </main>
  );
}

const inputCls =
  'w-full rounded-tag border border-hairline bg-surface px-3 py-2.5 text-sm text-ivory placeholder:text-muted/60 focus:border-brass';

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs uppercase tracking-wide text-muted">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-burgundy">{error}</span>}
    </label>
  );
}

function Header({ staffName, step }: { staffName: string | null; step: Step }) {
  const stepLabel = { photo: 'Photo', details: 'Details', ticket: 'Confirmed' }[step];
  return (
    <header className="flex items-center justify-between border-b border-hairline pb-4">
      <div>
        <p className="font-display text-lg italic text-ivory">Appraisal Register</p>
        {staffName && <p className="text-xs text-muted">{staffName}</p>}
      </div>
      <span className="rounded-tag border border-hairline px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-brass">
        {stepLabel}
      </span>
    </header>
  );
}

function Ticket({ item, onDone }: { item: InventoryItemInput; onDone: () => void }) {
  return (
    <section className="mt-8 flex flex-1 flex-col items-center gap-6">
      <div className="relative w-full rounded-tag border border-hairline bg-surface p-6">
        <div className="absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-ink" />
        <div className="absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-ink" />
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass">Registered · In stock</p>
        <p className="mt-3 font-display text-2xl italic text-ivory">{item.productName}</p>
        <p className="text-sm text-muted">{[item.category, item.brand].filter(Boolean).join(' · ')}</p>
        <div className="my-4 border-t border-dashed border-hairline" />
        <dl className="space-y-2 text-sm">
          <Row label="Price" value={`¥${item.price.toLocaleString()}`} />
          <Row label="Grade" value={item.condition} />
          <Row label="Store" value={item.store} />
          {(item.metalType || item.metalPurity) && (
            <Row label="Metal" value={[item.metalType, item.metalPurity].filter(Boolean).join(' ')} />
          )}
          {item.metalWeight && <Row label="Weight" value={`${item.metalWeight} g`} />}
          {item.gemstoneType && (
            <Row
              label="Gemstone"
              value={[item.gemstoneType, item.caratWeight ? `${item.caratWeight}ct` : null].filter(Boolean).join(' ')}
            />
          )}
          {(item.gemstoneClarity || item.gemstoneColor) && (
            <Row label="Clarity / Color" value={[item.gemstoneClarity, item.gemstoneColor].filter(Boolean).join(' / ')} />
          )}
          {item.certification && <Row label="Certification" value={item.certification} />}
        </dl>
      </div>
      <p className="text-center text-xs text-muted">Sent to the chat. Return to LINE to keep working.</p>
      <button onClick={onDone} className="w-full rounded-tag border border-brass py-3 text-sm text-brassLight">
        Done
      </button>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ivory">{value}</dd>
    </div>
  );
}

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink">
      <p className="font-display italic text-muted">Opening register…</p>
    </main>
  );
}

function ErrorScreen({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-2 bg-ink px-6 text-center">
      <p className="font-display italic text-brassLight">Could not open</p>
      <p className="text-sm text-muted">{message}</p>
    </main>
  );
}
