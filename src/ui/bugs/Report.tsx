import { useMutation } from '@tanstack/react-query';
import { ImagePlus, X } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { MOST_BUG } from '../../shared/domain.ts';
import { Button } from '../aiesec/Button.tsx';
import { Textarea } from '../aiesec/Textarea.tsx';
import { useToast } from '../aiesec/Toast.tsx';
import { ApiError, api, ask, bugs, client } from '../api.ts';
import { bugs as words } from '../copy.ts';
import { asJpeg } from './picture.ts';

const isEnough = (error: unknown) => error instanceof ApiError && error.refusal.error === 'enough_today';

/** `page`: where the person came from. */
export function Report({ page }: { page: string | undefined }) {
  const [what, setWhat] = useState('');
  const [picture, setPicture] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const send = useMutation({
    mutationFn: () => ask(api.bugs.$post({ form: { what, ...(page && { page }), ...(picture && { picture }) } })),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: bugs.queryKey });
      setWhat('');
      setPicture(null);
      setTried(false);
      toast.show({ title: words.sent });
    },
    onError: (error) => toast.show({ tone: 'danger', title: isEnough(error) ? words.enough : words.notSent }),
  });
  const isEmpty = what.trim() === '';
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (send.isPending) return;
    if (!isEmpty) return send.mutate();
    setTried(true);
    text.current?.focus();
  };
  const take = async (file: File | undefined) => {
    if (!file) return;
    const jpeg = await asJpeg(file);
    setProblem(jpeg ? null : words.noPicture);
    if (jpeg) setPicture(jpeg);
  };
  return (
    <form className="report" onSubmit={submit} noValidate>
      <Textarea
        ref={text}
        label={words.what}
        hint={words.whatHint}
        error={tried && isEmpty ? words.whatMissing : undefined}
        rows={6}
        maxLength={MOST_BUG}
        value={what}
        onChange={(event) => setWhat(event.currentTarget.value)}
        onPaste={(event) => void take(event.clipboardData.files[0])}
      />
      {picture ? (
        <p className="report__picture ae-body-sm">
          <span>{picture.name}</span>
          <button
            type="button"
            className="ae-btn ae-btn--ghost ae-btn--icon"
            aria-label={words.withoutPicture}
            data-then="picture"
            onClick={() => setPicture(null)}
          >
            <X size={18} aria-hidden />
          </button>
        </p>
      ) : (
        <Button id="picture" variant="secondary" onClick={() => files.current?.click()}>
          <ImagePlus size={18} aria-hidden />
          {words.addPicture}
        </Button>
      )}
      <input
        ref={files}
        type="file"
        accept="image/*"
        aria-label={words.addPicture}
        hidden
        onChange={(event) => {
          void take(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
      />
      {problem && (
        <p className="ask__error ae-body-sm" role="alert">
          {problem}
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" loading={send.isPending}>
        {words.send}
      </Button>
      <p className="ae-body-sm muted">{words.goes}</p>
    </form>
  );
}
