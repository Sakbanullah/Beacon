import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Monitor, Moon, RotateCcw, Sun } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { SegmentedControl, Switch } from '../components/ui/Form.jsx'
import { FilterSelect } from '../components/ui/Controls.jsx'
import { ConfirmDialog } from '../components/ui/Dialog.jsx'
import { useToasts } from '../hooks/useToasts.js'
import { useSettings, settingsMutations } from '../features/settings/api.js'
import { useAuth } from '../app/AuthContext.jsx'
import { DEFAULT_SETTINGS, isDefault } from '../lib/settings.js'

export function SettingsPage() {
  const { settings, update, reset } = useSettings()
  const { adapter } = useAuth()
  const toasts = useToasts()
  const navigate = useNavigate()
  const [resetOpen, setResetOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const set = async (patch, message) => {
    await update(patch)
    if (message) toasts.success('Setting saved', message)
  }

  const resetAll = async () => {
    setBusy(true)
    try {
      await settingsMutations.resetDemo()
      await reset()
      toasts.success('Demo data reset', 'Services, incidents and settings were restored to their seed state.')
      setResetOpen(false)
      navigate('/')
    } catch (error) {
      toasts.error('Could not reset demo data', error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings"
        description="Preferences are stored locally in this browser and apply to this frontend only."
        actions={
          <Button variant="ghost" disabled={isDefault(settings)} onClick={() => reset()}>
            <RotateCcw /> Restore defaults
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Appearance" description="Theme applies immediately across every page.">
          <div className="divide-y divide-line px-4">
            <SettingRow label="Theme" hint="Follow the operating system or force light / dark.">
              <SegmentedControl
                label="Theme"
                value={settings.theme}
                onChange={(theme) => set({ theme }, `Theme set to ${theme}.`)}
                options={[
                  { value: 'light', label: 'Light', icon: <Sun /> },
                  { value: 'dark', label: 'Dark', icon: <Moon /> },
                  { value: 'system', label: 'System', icon: <Monitor /> },
                ]}
              />
            </SettingRow>
            <SettingRow label="Table density" hint="Compact rows fit more checks on screen.">
              <SegmentedControl
                label="Table density"
                value={settings.density}
                onChange={(density) => set({ density })}
                options={[
                  { value: 'comfortable', label: 'Comfortable' },
                  { value: 'compact', label: 'Compact' },
                ]}
                size="sm"
              />
            </SettingRow>
          </div>
        </Panel>

        <Panel title="Time & date" description="How timestamps are written.">
          <div className="divide-y divide-line px-4">
            <SettingRow label="Clock format" hint="12-hour with AM/PM, or 24-hour.">
              <SegmentedControl
                label="Clock format"
                value={settings.timeFormat}
                onChange={(timeFormat) => set({ timeFormat })}
                options={[
                  { value: '24h', label: '24-hour' },
                  { value: '12h', label: '12-hour' },
                ]}
                size="sm"
              />
            </SettingRow>
            <SettingRow label="Timestamps" hint={settings.timestamps === 'relative' ? `e.g. “4 min ago” (switch to absolute for “Dec 11, 09:02”)` : `e.g. “Dec 11, 09:02”`}>
              <SegmentedControl
                label="Timestamp style"
                value={settings.timestamps}
                onChange={(timestamps) => set({ timestamps })}
                options={[
                  { value: 'relative', label: 'Relative' },
                  { value: 'absolute', label: 'Absolute' },
                ]}
                size="sm"
              />
            </SettingRow>
          </div>
        </Panel>

        <Panel title="Dashboard" description="Defaults for the Overview and services list.">
          <div className="divide-y divide-line px-4">
            <SettingRow label="Default time range" hint="Range selected when the Overview opens.">
              <FilterSelect
                label="Default range"
                allLabel={null}
                value={settings.dashboardRange}
                onChange={(dashboardRange) => set({ dashboardRange })}
                options={[
                  { value: '24h', label: 'Last 24 hours' },
                  { value: '7d', label: 'Last 7 days' },
                  { value: '30d', label: 'Last 30 days' },
                ]}
              />
            </SettingRow>
            <SettingRow label="Services layout" hint="Default view on the Services page.">
              <SegmentedControl
                label="Default services layout"
                value={settings.defaultView}
                onChange={(defaultView) => set({ defaultView })}
                options={[
                  { value: 'table', label: 'Table' },
                  { value: 'cards', label: 'Cards' },
                ]}
                size="sm"
              />
            </SettingRow>
            <SettingRow label="History page size" hint="Rows per page in check history.">
              <FilterSelect
                label="History page size"
                allLabel={null}
                value={settings.checksPerPage}
                onChange={(v) => set({ checksPerPage: Number(v) })}
                options={[10, 25, 50, 100].map((n) => ({ value: n, label: `${n} rows` }))}
              />
            </SettingRow>
          </div>
        </Panel>

        <Panel title="Monitoring display" description="What the tables emphasise.">
          <div className="space-y-4 p-4">
            <Switch
              label="Sparklines"
              description="Show the 24-hour latency trend next to each service."
              checked={settings.showSparklines}
              onChange={(showSparklines) => set({ showSparklines })}
            />
            <div className="h-px bg-line" />
            <Switch
              label="Response metrics"
              description="Show current response time and expected status codes."
              checked={settings.showCheckerStatus}
              onChange={(showCheckerStatus) => set({ showCheckerStatus })}
            />
          </div>
        </Panel>
      </div>

      {adapter === 'mock' && (
        <Panel className="border-crit/25" title="Demo data" description="This frontend runs on a deterministic mock adapter.">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl text-[13px] leading-relaxed text-muted">
              Reset restores the seed services, incidents and every preference to their original state. Services you added, edits,
              pauses and acknowledgements are discarded.
            </div>
            <Button variant="danger" onClick={() => setResetOpen(true)}>
              <RotateCcw /> Reset demo data
            </Button>
          </div>
        </Panel>
      )}

      {adapter === 'mock' && (
        <ConfirmDialog
          open={resetOpen}
          title="Reset all demo data?"
          description={`Every service change, incident acknowledgement and preference will be discarded. Defaults: ${DEFAULT_SETTINGS.theme} theme, ${DEFAULT_SETTINGS.timestamps} timestamps.`}
          confirmLabel="Reset everything"
          loading={busy}
          onConfirm={resetAll}
          onCancel={() => setResetOpen(false)}
        />
      )}
    </div>
  )
}

function SettingRow({ label, hint, children }) {
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-fg">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-faint">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
