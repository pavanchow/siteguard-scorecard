import { useEffect, useRef, useState } from 'react';
import { scopeFor } from './history';
import { useText } from './language';

export default function Branding({ project }: { project: string }) {
  const key = scopeFor(project) + 'siteguard:branding';
  const [organization, setOrganization] = useState('');
  const [author, setAuthor] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const t = useText();
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [accent, setAccent] = useState('#08776d');
  const [logo, setLogo] = useState('');
  const [invalid, setInvalid] = useState(false);
  const version = useRef(0);

  useEffect(() => () => { version.current++; }, []);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.organization !== 'string' || typeof data.author !== 'string'
        || typeof data.title !== 'string' || typeof data.logo !== 'string'
        || !/^#[0-9a-f]{6}$/i.test(data.accent)
        || (data.logo && !/^data:image\/(png|jpeg);base64,/.test(data.logo))) throw new Error();
      setOrganization(data.organization.slice(0, 90));
      setAuthor(data.author.slice(0, 90));
      setTitle(data.title.slice(0, 100));
      setAccent(data.accent);
      setLogo(data.logo);
      setNotice('Saved branding applied');
    } catch { setNotice('Could not load branding'); }
  }, [key]);

  function remember(save: boolean) {
    try {
      if (save) localStorage.setItem(key, JSON.stringify({ organization, author, title, accent, logo }));
      else {
        localStorage.removeItem(key);
        setOrganization('');
        setAuthor('');
        setTitle('');
        setAccent('#08776d');
        setLogo('');
        setInvalid(false);
      }
      setNotice(save ? 'Branding saved' : 'Branding cleared');
    } catch { setNotice('Could not update branding. Check browser storage.'); }
  }

  async function choose(file: File) {
    const id = ++version.current;
    setBusy(false);
    setInvalid(false);
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setInvalid(true);
      return;
    }
    setBusy(true);
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const image = new Image();
      image.src = url;
      await image.decode();
      if (id === version.current) {
        setLogo(url);
        return;
      }
    } catch {
      if (id === version.current) setInvalid(true);
    } finally {
      if (id === version.current) setBusy(false);
    }
  }

  return <>
    <details onChange={() => setNotice('')} className="screen report-options" onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>{t('Report branding')}</summary>
    <div className="grid sm:grid-cols-2 gap-3">
      <label>{t('Organization')}<input maxLength={90} value={organization} onChange={e => setOrganization(e.target.value)} /></label>
      <label>{t('Prepared by')}<input maxLength={90} value={author} onChange={e => setAuthor(e.target.value)} /></label>
      <label>{t('Report title')}<input value={title} maxLength={100} onChange={e => setTitle(e.target.value)} /></label>
      <label>{t('Accent color')}<input type="color" value={accent} onChange={e => setAccent(e.target.value)} /></label>
    </div>
    <label>{t('Logo · PNG or JPEG, up to 2 MiB')}{expanded && <input type="file" accept="image/png,image/jpeg" onChange={e => {
      const file = e.target.files?.[0];
      if (file) void choose(file);
      e.target.value = '';
    }} />}</label>
    {invalid && <p role="alert">{t('Choose a valid PNG or JPEG up to 2 MiB.')}</p>}
    {logo && <button className="mt-2" onClick={() => { version.current++; setBusy(false); setNotice(''); setLogo(''); setInvalid(false); }}>{t('Remove logo')}</button>}
    <p className="help">{t('Saved branding is visible to anyone using this browser profile.')}</p>
    <div className="actions mt-3">
      <button disabled={busy || invalid} onClick={() => remember(true)}>{t('Save project branding')}</button>
      <button disabled={busy} onClick={() => remember(false)}>{t('Clear project branding')}</button>
    </div>
    <p role="status">{t(notice)}</p>
    </details>
    {(organization || author || logo || title.trim() || accent !== '#08776d') && <div className="brand" style={{ borderColor: accent }}>
      {logo && <img src={logo} alt="" />}
      <div><strong>{title.trim() || t('Manual review')}</strong>
        <p className="text-sm">{[organization, author && t('Prepared by') + ' ' + author].filter(Boolean).join(' · ')}</p>
      </div>
    </div>}
  </>;
}
