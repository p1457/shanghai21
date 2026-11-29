import { useRef, useState } from 'react';
import { formatDate } from '../colors.ts';
import { ErrorText, Sheet, Switch, TopBar } from '../components/common.tsx';
import * as data from '../data.ts';
import type { ImportPreview } from '../data.ts';
import { wakeLockSupported } from '../effects.ts';
import type { UiSettings } from '../settings.tsx';

const VERSION = '0.1.0';

function backupName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `shanghai21-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`;
}

export function SettingsScreen({
  settings,
  onChange,
  onBack,
  onDataChanged,
}: {
  settings: UiSettings;
  onChange: (s: UiSettings) => void;
  onBack: () => void;
  onDataChanged: () => Promise<void> | void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ json: string; preview: ImportPreview } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clearStep, setClearStep] = useState(false);
  const set = <K extends keyof UiSettings>(k: K, v: UiSettings[K]) => onChange({ ...settings, [k]: v });

  const doExport = async () => {
    setError(null);
    try {
      const json = await data.exportData();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backupName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Backup exporterad.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const onFile = async (file: File | undefined) => {
    setError(null);
    setMessage(null);
    if (!file) return;
    try {
      const json = await file.text();
      setPending({ json, preview: data.previewImport(json) });
    } catch (e) {
      setError(`Filen kunde inte läsas: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doImport = async () => {
    if (!pending) return;
    try {
      const r = await data.importData(pending.json);
      setMessage(`Importerade ${r.players} spelare och ${r.matches} matcher.`);
      setPending(null);
      await onDataChanged();
    } catch (e) {
      setPending(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <main className="screen">
      <TopBar title="Inställningar" onBack={onBack} />
      <div className="screen-body">
        <div className="setting-row">
          <span>Tema</span>
          <div className="segmented" role="radiogroup" aria-label="Tema">
            {(['pub', 'ljust'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={settings.theme === t}
                className={settings.theme === t ? 'on' : ''}
                onClick={() => set('theme', t)}
              >
                {settings.theme === t ? '● ' : '○ '}
                {t === 'pub' ? 'Pub' : 'Ljust'}
              </button>
            ))}
          </div>
        </div>
        <Switch label="Ljud" checked={settings.sound} onChange={(v) => set('sound', v)} />
        <Switch
          label="Effekter (animationer)"
          help="Följer systemets 'minska rörelse'"
          checked={settings.effects}
          onChange={(v) => set('effects', v)}
        />
        <Switch label="Vibration" checked={settings.vibration} onChange={(v) => set('vibration', v)} />
        {wakeLockSupported() && (
          <Switch label="Håll skärmen tänd under match" checked={settings.keepAwake} onChange={(v) => set('keepAwake', v)} />
        )}
        <div className="setting-row">
          <span>Ångra-knapp placering</span>
          <div className="segmented" role="radiogroup" aria-label="Ångra-knapp placering">
            {[false, true].map((left) => (
              <button
                key={String(left)}
                type="button"
                role="radio"
                aria-checked={settings.undoLeft === left}
                className={settings.undoLeft === left ? 'on' : ''}
                onClick={() => set('undoLeft', left)}
              >
                {left ? 'Vänster' : 'Höger'}
              </button>
            ))}
          </div>
        </div>

        <h2 className="section-title">Data</h2>
        <button type="button" className="big-btn short" onClick={() => void doExport()}>
          Exportera backup (JSON)
        </button>
        <button type="button" className="big-btn short" onClick={() => fileRef.current?.click()}>
          Importera backup …
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Välj backupfil"
          data-testid="import-file"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <button type="button" className="big-btn short danger-text" onClick={() => setClearStep(true)}>
          Radera all data
        </button>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {error && <ErrorText>{error}</ErrorText>}
        <p className="muted">Version {VERSION}</p>
      </div>

      {pending && (
        <Sheet title="Importera backup?" onClose={() => setPending(null)}>
          <p>
            Filen innehåller {pending.preview.players} spelare och {pending.preview.matches} matcher
            {pending.preview.latestFinishedAt ? ` (senaste ${formatDate(pending.preview.latestFinishedAt)})` : ''}
            {pending.preview.hasActiveMatch ? ' samt en pågående match' : ''}. All nuvarande data ersätts.
          </p>
          <div className="btn-row">
            <button type="button" className="big-btn" onClick={() => setPending(null)}>
              Avbryt
            </button>
            <button type="button" className="big-btn danger" onClick={() => void doImport()}>
              Ersätt data
            </button>
          </div>
        </Sheet>
      )}
      {clearStep && (
        <Sheet title="Radera all data?" onClose={() => setClearStep(false)}>
          <p>Alla spelare, matcher, inställningar och en pågående match tas bort. Det går inte att ångra.</p>
          <div className="btn-row">
            <button type="button" className="big-btn" onClick={() => setClearStep(false)}>
              Avbryt
            </button>
            <button
              type="button"
              className="big-btn danger"
              onClick={async () => {
                setClearStep(false);
                try {
                  await data.clearAllData();
                  setMessage('All data är raderad.');
                  await onDataChanged();
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                }
              }}
            >
              Radera allt
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
