import { CalendarDays, Clock, MapPin, ShieldAlert, Ticket } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DestinationFacts } from '@/data/destinations';

/** `2026-12-30` → `30/12/2026`, without any timezone shift. */
export function formatVerifiedDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

/** True when at least one owner-verified fact would be shown. */
export function hasVisibleDestinationFacts(facts: DestinationFacts | undefined): facts is DestinationFacts {
  if (!facts) return false;
  return !!(facts.openingHours || facts.ticketInfo || facts.seasonNotes || facts.safetyNotes
    || (facts.latitude !== null && facts.longitude !== null));
}

function FactRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="cp-facts__row">
      <dt>{icon}<span>{label}</span></dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * "Thông tin hữu ích": only the facts the owner recorded from an official
 * source are rendered. Nothing here is defaulted or inferred — an empty field
 * is simply not shown, and the block disappears when every field is empty.
 */
export function DestinationFactsCard({ facts }: { facts: DestinationFacts | undefined }) {
  if (!hasVisibleDestinationFacts(facts)) return null;
  const hasCoordinates = facts.latitude !== null && facts.longitude !== null;
  const provenance = [
    facts.sourceNote ? `Nguồn: ${facts.sourceNote}` : null,
    facts.verifiedAt ? `Xác minh ngày ${formatVerifiedDate(facts.verifiedAt)}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <section className="cp-detail__card cp-facts" aria-labelledby="dest-facts">
      <h2 id="dest-facts">Thông tin hữu ích</h2>
      <dl className="cp-facts__list">
        {facts.openingHours && <FactRow icon={<Clock size={17} aria-hidden="true" />} label="Giờ mở cửa">{facts.openingHours}</FactRow>}
        {facts.ticketInfo && <FactRow icon={<Ticket size={17} aria-hidden="true" />} label="Vé tham quan">{facts.ticketInfo}</FactRow>}
        {facts.seasonNotes && <FactRow icon={<CalendarDays size={17} aria-hidden="true" />} label="Mùa & thời điểm">{facts.seasonNotes}</FactRow>}
        {facts.safetyNotes && <FactRow icon={<ShieldAlert size={17} aria-hidden="true" />} label="Lưu ý an toàn">{facts.safetyNotes}</FactRow>}
        {hasCoordinates && <FactRow icon={<MapPin size={17} aria-hidden="true" />} label="Tọa độ">
          {facts.latitude!.toFixed(6)}, {facts.longitude!.toFixed(6)}
          {!facts.coordinatesExact && <span className="cp-facts__hint"> (vị trí gần đúng)</span>}
        </FactRow>}
      </dl>
      {provenance && <p className="cp-facts__source">{provenance}</p>}
    </section>
  );
}
