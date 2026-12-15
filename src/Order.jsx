import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useLang } from './i18n.js';

// Order requests are emailed to the seller. Delivery tries each free service in turn:
// 1. EmailJS: sends from the seller's own Gmail, so it lands in the inbox, using the designed
//    template in email/order-template.html (fill EMAILJS from the EmailJS dashboard)
// 2. Web3Forms (plain list email)   3. FormSubmit (basic table email)
// If all fail, the customer can send the same request from their own email app.
const ORDER_INBOX = 'yetnora1@gmail.com';
const WEB3FORMS_KEY = '21bf7315-7429-41f4-be7e-b43d25049844'; // public by design: it only lets this site send to the inbox
const FORMSUBMIT = `https://formsubmit.co/ajax/${ORDER_INBOX}`;
const EMAILJS = { service: '', template: '', publicKey: '' }; // public by design, like the Web3Forms key

async function sendEmailJS(params) {
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_id: EMAILJS.service, template_id: EMAILJS.template, user_id: EMAILJS.publicKey, template_params: params }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
}

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || String(data.success) !== 'true') throw new Error(data.message || `HTTP ${res.status}`);
}

// Returns a log of every attempt; open the site with ?debug to see it on the confirmation screen.
async function deliver(details, subject, replyto, params) {
  const routes = [];
  if (EMAILJS.service && EMAILJS.template && EMAILJS.publicKey) routes.push(['EmailJS', () => sendEmailJS(params)]);
  if (WEB3FORMS_KEY) routes.push(['Web3Forms', () => post('https://api.web3forms.com/submit', { access_key: WEB3FORMS_KEY, subject, from_name: 'BYD Showroom orders', replyto, botcheck: false, ...details })]);
  routes.push(['FormSubmit', () => post(FORMSUBMIT, { ...details, _subject: subject, _template: 'table', _replyto: replyto, _honey: '' })]);
  const log = [];
  for (const [name, send] of routes) {
    try { await send(); log.push(`${name}: accepted`); return log; } catch (e) { log.push(`${name}: ${e.message}`); }
  }
  const err = new Error('No delivery service accepted the order');
  err.log = log;
  throw err;
}
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
const CONTACTS = ['phone', 'whatsapp', 'telegram', 'email'];
const PAYMENTS = ['cash', 'transfer', 'finance'];
const EMPTY = { name: '', phone: '', email: '', city: '', contact: 'phone', payment: 'cash', notes: '', consent: false, website: '' };

const reference = () => {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `BYD-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

function check(f, o) {
  const errors = {};
  if (f.name.trim().length < 2) errors.name = o.required;
  if (f.phone.replace(/\D/g, '').length < 9) errors.phone = o.invalidPhone;
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) errors.email = o.invalidEmail;
  if (f.city.trim().length < 2) errors.city = o.required;
  if (!f.consent) errors.consent = o.consentNeeded;
  return errors;
}

export default function Order({ open, onClose, model, trim, color, interior, total, usd, birr, pounds, photo }) {
  const { t, tx, lang } = useLang();
  const o = t.order;
  const dialog = useRef(null), form = useRef(null);
  const [fields, setFields] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('form'); // form | sending | sent | failed
  const [ref, setRef] = useState('');
  const [log, setLog] = useState([]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) { setState('form'); setErrors({}); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFields((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  // What the seller receives, always in English so every order reads the same
  const order = (id) => ({
    Reference: id,
    Model: `BYD ${model.name}`,
    Version: trim.name,
    Paint: `${color.name}${color.premium ? ` (+${pounds(color.premium)} in the UK)` : ''}`,
    Interior: interior?.name ?? '-',
    'Indicative price': `${usd(total)} / ${birr(total)} (BYD UK price ${pounds(total)})`,
    Name: fields.name.trim(),
    Phone: fields.phone.trim(),
    Email: fields.email.trim() || '-',
    'City and country': fields.city.trim(),
    'Contact by': UI_EN.contacts[fields.contact],
    'Payment preference': UI_EN.payments[fields.payment],
    Notes: fields.notes.trim() || '-',
    'Customer language': lang === 'am' ? 'Amharic' : 'English',
  });

  // Values for the EmailJS template (email/order-template.html)
  const templateParams = (id) => {
    const dial = fields.phone.trim().replace(/[^\d+]/g, '');
    return {
      reference: id, model: model.name, version: trim.name,
      paint: `${color.name}${color.premium ? ` (+${usd(color.premium)})` : ''}`, interior: interior?.name ?? '-',
      price_usd: usd(total), price_etb: birr(total), price_gbp: pounds(total),
      name: fields.name.trim(), phone: fields.phone.trim(), phone_link: dial, whatsapp: dial.replace(/^\+/, ''),
      email: fields.email.trim() || '-', reply_to: fields.email.trim() || ORDER_INBOX, city: fields.city.trim(),
      contact: UI_EN.contacts[fields.contact], payment: UI_EN.payments[fields.payment], notes: fields.notes.trim() || '-',
      language: lang === 'am' ? 'Amharic' : 'English', photo_url: new URL(photo, location.href).href,
      submitted_at: new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
    };
  };

  const mailto = (id) => {
    const body = Object.entries(order(id)).map(([k, v]) => `${k}: ${v}`).join('\n');
    return `mailto:${ORDER_INBOX}?subject=${encodeURIComponent(`Order request ${id}: BYD ${model.name}`)}&body=${encodeURIComponent(body)}`;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (fields.website) return; // a bot filled the hidden field
    const found = check(fields, o);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { form.current?.querySelector(`[name="${first}"]`)?.focus(); return; }
    const id = ref && state === 'failed' ? ref : reference();
    setRef(id);
    setState('sending');
    try {
      setLog(await deliver(order(id), `Order request ${id}: BYD ${model.name} ${trim.name}, ${color.name}`, fields.email.trim() || undefined, templateParams(id)));
      setState('sent');
      setFields(EMPTY);
    } catch (e) {
      setLog(e.log ?? [e.message]);
      setState('failed');
    }
  };

  const err = (k) => errors[k] && <span className="field-error" id={`${k}-error`}>{errors[k]}</span>;
  const aria = (k) => ({ 'aria-invalid': errors[k] ? true : undefined, 'aria-describedby': errors[k] ? `${k}-error` : undefined });

  return (
    <dialog ref={dialog} className="order" aria-labelledby="order-title" onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) onClose(); }}>
      <div className="order-sheet">
        <button type="button" className="order-close" aria-label={o.close} onClick={onClose}><X size={20} /></button>

        <aside className="order-summary" aria-label={o.summary}>
          <img src={photo} alt="" />
          <p className="order-model">{model.name}</p>
          <dl>
            <div><dt>{o.version}</dt><dd>{trim.name}</dd></div>
            <div><dt>{o.paint}</dt><dd>{tx(color.name)}{color.premium ? `, +${usd(color.premium)}` : ''}</dd></div>
            {interior && <div><dt>{o.interior}</dt><dd>{tx(interior.name)}</dd></div>}
          </dl>
          <p className="order-price"><span>{o.price}</span>{usd(total)}</p>
          <p className="order-birr">{birr(total)}</p>
          <p className="order-note">{o.priceNote(pounds(total))}</p>
        </aside>

        <div className="order-main">
          {state === 'sent' ? (
            <div className="order-result" role="status">
              <span className="order-tick"><Check size={28} /></span>
              <h2 id="order-title">{o.successTitle}</h2>
              <p>{o.success(ref)}</p>
              <button type="button" className="order-submit" onClick={onClose}>{o.done}</button>
              {DEBUG && <pre className="order-debug">{log.join('\n')}</pre>}
            </div>
          ) : state === 'failed' ? (
            <div className="order-result" role="alert">
              <h2 id="order-title">{o.errorTitle}</h2>
              <p>{o.error}</p>
              <div className="order-actions">
                <button type="button" className="order-submit" onClick={() => setState('form')}>{o.retry}</button>
                <a className="order-secondary" href={mailto(ref)}>{o.emailInstead}</a>
              </div>
              {DEBUG && <pre className="order-debug">{log.join('\n')}</pre>}
            </div>
          ) : (
            <form ref={form} noValidate onSubmit={submit}>
              <h2 id="order-title">{o.title(model.name)}</h2>
              <p className="order-intro">{o.intro}</p>

              <label className="field">
                <span>{o.name}</span>
                <input name="name" autoComplete="name" value={fields.name} onChange={set('name')} {...aria('name')} />
                {err('name')}
              </label>
              <div className="field-row">
                <label className="field">
                  <span>{o.phone}</span>
                  <input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+251 91 123 4567" value={fields.phone} onChange={set('phone')} {...aria('phone')} />
                  {err('phone')}
                </label>
                <label className="field">
                  <span>{o.email} <small>{o.optional}</small></span>
                  <input name="email" type="email" inputMode="email" autoComplete="email" value={fields.email} onChange={set('email')} {...aria('email')} />
                  {err('email')}
                </label>
              </div>
              <label className="field">
                <span>{o.city}</span>
                <input name="city" autoComplete="address-level2" placeholder={o.cityHint} value={fields.city} onChange={set('city')} {...aria('city')} />
                {err('city')}
              </label>

              <fieldset className="choice">
                <legend>{o.contact}</legend>
                <div className="chips">
                  {CONTACTS.map((c) => (
                    <label key={c} className="chip"><input type="radio" name="contact" value={c} checked={fields.contact === c} onChange={set('contact')} /><span>{o.contacts[c]}</span></label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="choice">
                <legend>{o.payment}</legend>
                <div className="chips">
                  {PAYMENTS.map((p) => (
                    <label key={p} className="chip"><input type="radio" name="payment" value={p} checked={fields.payment === p} onChange={set('payment')} /><span>{o.payments[p]}</span></label>
                  ))}
                </div>
              </fieldset>

              <label className="field">
                <span>{o.notes} <small>{o.optional}</small></span>
                <textarea name="notes" rows={3} placeholder={o.notesHint} value={fields.notes} onChange={set('notes')} />
              </label>
              <label className="hp" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set('website')} /></label>

              <label className="consent">
                <input name="consent" type="checkbox" checked={fields.consent} onChange={set('consent')} {...aria('consent')} />
                <span>{o.consent}</span>
              </label>
              {err('consent')}

              <button type="submit" className="order-submit" disabled={state === 'sending'}>{state === 'sending' ? o.sending : o.submit}</button>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}

// The seller's email is always in English
const UI_EN = {
  contacts: { phone: 'Phone call', whatsapp: 'WhatsApp', telegram: 'Telegram', email: 'Email' },
  payments: { cash: 'Cash', transfer: 'Bank transfer', finance: 'Financing' },
};
