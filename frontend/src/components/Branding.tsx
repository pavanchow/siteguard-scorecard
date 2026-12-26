import { useEffect, useRef, useState } from 'react';
import { useText } from './language';

export default function Branding() {
  const t = useText();
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [accent, setAccent] = useState('#08776d');
  const [logo, setLogo] = useState('');
  const [invalid, setInvalid] = useState(false);
  const version = useRef(0);

  useEffect(() => () => { version.current++; }, []);
  useEffect(() => () => { if (logo) URL.revokeObjectURL(logo); }, [logo]);

  async function choose(file: File) {
    const id = ++version.current;
    setInvalid(false);
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setInvalid(true);
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (id === version.current) {
        setLogo(url);
        return;
      }
    } catch {
      if (id === version.current) setInvalid(true);
    }
    URL.revokeObjectURL(url);
  }

  return <>
    <details className="screen report-options" onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary>{t('Report branding')}</summary>
    <div className="grid sm:grid-cols-2 gap-3">
      <label>{t('Report title')}<input value={title} maxLength={100} onChange={e => setTitle(e.target.value)} /></label>
      <label>{t('Accent color')}<input type="color" value={accent} onChange={e => setAccent(e.target.value)} /></label>
    </div>
    <label>{t('Logo · PNG or JPEG, up to 2 MiB')}{expanded && <input type="file" accept="image/png,image/jpeg" onChange={e => {
      const file = e.target.files?.[0];
      if (file) void choose(file);
      e.target.value = '';
    }} />}</label>
    {invalid && <p role="alert">{t('Choose a valid PNG or JPEG up to 2 MiB.')}</p>}
    {logo && <button className="mt-2" onClick={() => { version.current++; setLogo(''); setInvalid(false); }}>{t('Remove logo')}</button>}
    <p className="help">{t('Branding stays in this view and resets when you switch reviews.')}</p>
    </details>
    {(logo || title.trim() || accent !== '#08776d') && <div className="brand" style={{ borderColor: accent }}>
      {logo && <img src={logo} alt="" />}
      <strong>{title.trim() || t('Manual review')}</strong>
    </div>}
  </>;
}
