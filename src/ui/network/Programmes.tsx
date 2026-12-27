import { PROGRAMMES, type Programme } from '../../shared/domain.ts';
import { PROGRAMME, PROGRAMME_SHORT, spoken } from '../copy.ts';
import { usePhone } from '../frame/media.ts';

export function Programmes({ off, onChange }: { off: Programme[]; onChange: (off: Programme[]) => void }) {
  const names = usePhone() ? PROGRAMME_SHORT : PROGRAMME;
  const press = (programme: Programme) =>
    onChange(PROGRAMMES.filter((p) => (p === programme ? !off.includes(p) : off.includes(p))));
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be laid out as a row in every browser
    <div className="filter" role="group" aria-label={spoken.programmes}>
      {PROGRAMMES.map((programme) => (
        <button
          key={programme}
          type="button"
          className="ae-body-sm"
          aria-pressed={!off.includes(programme)}
          onClick={() => press(programme)}
        >
          <i className="swatch" data-programme={programme} />
          {names[programme]}
        </button>
      ))}
    </div>
  );
}
