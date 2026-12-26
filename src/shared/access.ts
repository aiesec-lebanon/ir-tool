// You change your own office, and you read everything below it. Nothing else decides access.

export type Office = { id: number; name: string; type: 'ai' | 'region' | 'mc' | 'lc'; parentId: number | null };
export type Offices = ReadonlyMap<number, Office>;
export type Position = { officeId: number; role: string };

// EXPA's own names. In an LC only these count.
export const LC_ROLES = ['LCP', 'LCVP'];

export const officesHeld = (positions: Position[], offices: Offices): number[] => {
  const counts = ({ officeId, role }: Position) => {
    const type = offices.get(officeId)?.type;
    return type !== undefined && (type !== 'lc' || LC_ROLES.includes(role));
  };
  return [...new Set(positions.filter(counts).map((position) => position.officeId))];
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
