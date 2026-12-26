import { ClipboardPaste } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useRef } from 'react';
import { Button } from '../aiesec/Button.tsx';
import { importer as words } from '../copy.ts';

/** Excel still writes CSV files in the old encoding. */
async function textOf(file: File) {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function Paste({ onText, problem }: { onText: (text: string) => void; problem: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const take = async (files: FileList | null) => {
    const [file] = files ?? [];
    if (file) onText(await textOf(file));
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    void take(event.dataTransfer.files);
  };
  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const { currentTarget } = event;
    await take(currentTarget.files);
    currentTarget.value = '';
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dropping is the third way, next to pasting and choosing
    <div className="paste" onDragOver={(event) => event.preventDefault()} onDrop={drop}>
      <textarea
        aria-label={words.paste}
        aria-describedby={problem ? 'paste-problem' : undefined}
        // biome-ignore lint/a11y/noAutofocus: the page has one thing to do, and Ctrl+V has to land here
        autoFocus
        value=""
        onChange={(event) => onText(event.currentTarget.value)}
      />
      <ClipboardPaste size={48} strokeWidth={1.5} aria-hidden />
      <p className="ae-h3" aria-hidden>
        {words.paste}
      </p>
      {problem && (
        <p id="paste-problem" className="paste__problem ae-body" role="alert">
          {problem}
        </p>
      )}
      <Button variant="secondary" onClick={() => input.current?.click()}>
        {words.file}
      </Button>
      <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={choose} />
    </div>
  );
}
