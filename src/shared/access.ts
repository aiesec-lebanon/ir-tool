// You change your own office, and you read everything below it. Nothing else decides access.

export type Office = { id: number; name: string; type: 'ai' | 'region' | 'mc' | 'lc'; parentId: number | null };
export type Offices = ReadonlyMap<number, Office>;
export type Position = { officeId: number; role: string; title: string; team: string };

// EXPA's own names. In an LC only these count.
export const LC_ROLES = ['LCP', 'LCVP'];

type Holding = Pick<Position, 'officeId' | 'role'>;
export const officesHeld = (positions: Holding[], offices: Offices): number[] => {
  const counts = ({ officeId, role }: Holding) => {
    const type = offices.get(officeId)?.type;
    return type !== undefined && (type !== 'lc' || LC_ROLES.includes(role));
  };
  return [...new Set(positions.filter(counts).map((position) => position.officeId))];
};

/** Who reads the bug reports: MCP, MCVP IM, MCVP oGX and MCM IM. EXPA says the team in the title or beside it. */
export const isAdmin = ({ role, title, team }: Position): boolean => {
  const rank = /^(MCP|MCVP|MCM)\b/i.exec(title)?.[1]?.toUpperCase() ?? role;
  const isIn = (names: RegExp) => names.test(title) || names.test(team);
  const im = isIn(/\b(IM|Information Management)\b/i);
  const ogx = isIn(/\b(oGX|Outgoing (Global )?Exchange)\b/i);
  return rank === 'MCP' || (rank === 'MCVP' && (im || ogx)) || (rank === 'MCM' && im);
};

export const canEdit = (held: number[], officeId: number, offices: Offices): boolean =>
  hasNetwork(offices.get(officeId)) && held.includes(officeId);

export const canView = (held: number[], officeId: number, offices: Offices): boolean =>
  hasNetwork(offices.get(officeId)) && lineOf(officeId, offices).some((office) => held.includes(office.id));

export const canPartner = (officeId: number, partnerId: number, offices: Offices): boolean =>
  hasNetwork(offices.get(partnerId)) && mcOf(partnerId, offices)?.id !== mcOf(officeId, offices)?.id;

export const mcOf = (officeId: number, offices: Offices) => lineOf(officeId, offices).find((o) => o.type === 'mc');
export const regionOf = (officeId: number, offices: Offices) =>
  lineOf(officeId, offices).find((o) => o.type === 'region');

const hasNetwork = (office: Office | undefined) => office?.type === 'mc' || office?.type === 'lc';

function lineOf(officeId: number, offices: Offices): Office[] {
  const line: Office[] = [];
  let office = offices.get(officeId);
  while (office && !line.includes(office)) {
    line.push(office);
    office = office.parentId === null ? undefined : offices.get(office.parentId);
  }
  return line;
}
