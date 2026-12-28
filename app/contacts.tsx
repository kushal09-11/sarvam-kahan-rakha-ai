'use client';
import { useState } from 'react';
import type { Key } from '@/lib/i18n/keys';
import { telLink } from '@/lib/phone';
import type { Contact } from '@/lib/types';
import { api } from './client';
import { useText } from './lang';
import { Sheet } from './parts';

export type Kind = Contact['kind'];
const KINDS: Record<Kind, { title: Key; empty: Key; name: Key; phone: string }> = {
  insurer: { title: 'Insurer’s helpline', empty: 'Find the number on your insurance card.', name: 'Health insurance helpline', phone: '1800 123 4567' },
  emergency: { title: 'Emergency contact', empty: 'Someone who can come quickly.', name: 'Ravi bhaiya', phone: '98765 43210' },
};
export function Contacts({ contacts, edit, setEdit, load }: { contacts: Contact[]; edit: Kind | null; setEdit: (k: Kind | null) => void; load: () => Promise<void> }) {
  const tx = useText();
  return <section><div className="head"><h2>{tx('Important numbers')}</h2></div>
    <ul className="list">{(['insurer', 'emergency'] as const).map((k) => { const c = contacts.find((x) => x.kind === k), t = KINDS[k]; return <li key={k}>
      <span className="grow"><b>{c ? c.name : tx(t.title)}</b><small>{c ? `${tx(t.title)}, ${c.phone}` : tx(t.empty)}</small></span>
      {c && <a className="btn main" href={telLink(c.phone)} aria-label={tx('Call {who}', { who: c.name })}>{tx('Call')}</a>}
      <button className="btn" aria-label={`${tx(c ? 'Edit' : 'Add')}: ${tx(t.title)}`} onClick={() => setEdit(k)}>{tx(c ? 'Edit' : 'Add')}</button></li>; })}</ul>
    {edit && <ContactSheet key={edit} kind={edit} old={contacts.find((x) => x.kind === edit)} close={() => setEdit(null)} load={load} />}
  </section>;
}
function ContactSheet({ kind, old, close, load }: { kind: Kind; old?: Contact; close: () => void; load: () => Promise<void> }) {
  const tx = useText(), [name, setName] = useState(old?.name ?? ''), [phone, setPhone] = useState(old?.phone ?? ''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), t = KINDS[kind];
  const save = async () => { setBusy(true); setErr(''); try { await api('contacts', 'POST', { kind, name, phone }); await load(); close(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <Sheet title={tx(t.title)} close={close}><form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
    <label>{tx('Name')}<input name="contact" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder={tx(t.name)} maxLength={60} /></label>
    <div className="acts"><label>{tx('Phone number')}<input name="phone" autoComplete="off" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t.phone} maxLength={40} /></label></div>
    {err && <p className="err" role="alert">{tx.msg(err)}</p>}<button className="btn main" disabled={busy || !name.trim() || !phone.trim()}>{tx('Save number')}</button></form>
    <p className="note">{tx('Everyone in the family can see and call this number. Guests can’t.')}</p></Sheet>;
}
