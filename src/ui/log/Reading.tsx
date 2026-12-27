import { useSuspenseQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { type Home, network } from '../api.ts';
import { spoken } from '../copy.ts';
import { usePhone } from '../frame/media.ts';
import { fullName, placeOf } from '../offices.ts';
import { Talk, type TalkShown } from '../partner/Talk.tsx';

type Props = { officeId: number; home: Home; talk: TalkShown; onClose: () => void };

/** The whole conversation, for those who may only read. */
export function Reading({ officeId, home, talk, onClose }: Props) {
  const offices = useSuspenseQuery(network).data;
  return (
    <div className="panel__form">
      <header className="panel__head">
        <h2 className="ae-h3" id="log-title">
          {fullName(placeOf(talk.partnerId, offices))}
        </h2>
        <button
          type="button"
          className="ae-btn ae-btn--ghost ae-btn--icon panel__close"
          aria-label={spoken.close}
          onClick={onClose}
        >
          <X size={20} aria-hidden />
        </button>
      </header>
      <div className="panel__body panel__body--read">
        <div className={usePhone() ? 'vstep' : undefined}>
          <Talk officeId={officeId} home={home} talk={talk} mayEdit={false} />
        </div>
      </div>
    </div>
  );
}
