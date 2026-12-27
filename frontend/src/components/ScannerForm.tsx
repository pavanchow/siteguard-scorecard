import React, { useState } from 'react';

import type { Translate } from './healthLanguage';

interface ScannerFormProps {
  t: Translate;
  onScan: (url: string) => void;
  isLoading: boolean;
  initialUrl?: string;
}

export const ScannerForm: React.FC<ScannerFormProps> = ({ t, onScan, isLoading, initialUrl = '' }) => {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState('');

  const validateUrl = (inputUrl: string): boolean => {
    try {
      const parsed = new URL(inputUrl);
      if (parsed.username || parsed.password || parsed.search || parsed.hash || !['http:', 'https:'].includes(parsed.protocol)) {
        setError(t('invalid'));
        return false;
      }
      return true;
    } catch {
      setError(t('invalid'));
      return false;
    }
  };

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError(t('invalid'));
      return;
    }

    if (validateUrl(trimmedUrl)) {
      onScan(trimmedUrl);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card mb-8">
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <label htmlFor="url-input" className="block text-sm font-medium text-gray-300 mb-2">
            URL
          </label>
          <input
            type="text" inputMode="url" autoCapitalize="none" spellCheck={false} autoComplete="off" dir="ltr"
            id="url-input"
            value={url}
            onChange={e => { setUrl(e.target.value); setError(''); }}
            placeholder="https://example.com"
            className="input-field"
            disabled={isLoading}
            aria-invalid={!!error} aria-describedby={error ? 'health-notice url-error' : 'health-notice'}
          />
          {error && (
            <p id="url-error" role="alert" className="text-red-400 text-sm mt-2">{error}</p>
          )}
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            id="scan-button"
            className="btn-primary w-full md:w-auto"
            disabled={isLoading}
            aria-label={isLoading ? t('wait') : t('scan')}
          >
            {isLoading ? (
              <>
                <span className="inline-block animate-spin mr-2">⟳</span>
                {t('wait')}
              </>
            ) : (
              t('scan')
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default ScannerForm;
