import { useId, useState } from 'react'
import { Dialog } from '../../components/ui/Dialog.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Input, Select, Textarea } from '../../components/ui/Form.jsx'
import { envOptions, methodOptions } from './options.js'
import { validateService, slugify } from '../../lib/validation.js'
import { useToasts } from '../../hooks/useToasts.js'
import { useCreateService, useUpdateService } from './api.js'

const BLANK = {
  name: '',
  url: '',
  environment: 'production',
  method: 'https',
  intervalSeconds: 60,
  timeoutMs: 5000,
  expectedStatus: 200,
  description: '',
  tags: '',
}

const fromService = (service) => ({
  name: service.name,
  url: service.url,
  environment: service.environment,
  method: service.method,
  intervalSeconds: service.intervalSeconds,
  timeoutMs: service.timeoutMs,
  expectedStatus: service.expectedStatus ?? 200,
  description: service.description ?? '',
  tags: (service.tags ?? []).join(', '),
})

/**
 * Create/edit dialog. The form body is a child keyed by service id so it is
 * re-initialised whenever the dialog opens for a different service.
 */
export function ServiceFormDialog({ open, service = null, existing = [], onClose, onSaved }) {
  const formId = useId()
  const [saving, setSaving] = useState(false)
  const editing = Boolean(service)

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      title={editing ? `Edit ${service.name}` : 'Add service'}
      description={
        editing
          ? 'Changing the URL, method, interval, timeout or expected status resets this service’s history.'
          : 'Register an endpoint to monitor. Checks run on an interval and drive status, uptime and incidents.'
      }
      size="lg"
      dismissible={!saving}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={saving}>
            {editing ? 'Save changes' : 'Add service'}
          </Button>
        </>
      }
    >
      {open && (
        <ServiceFormFields
          key={service?.id ?? 'new'}
          formId={formId}
          service={service}
          existing={existing}
          setSaving={setSaving}
          onSaved={onSaved}
          onClose={onClose}
        />
      )}
    </Dialog>
  )
}

function ServiceFormFields({ formId, service, existing, setSaving, onSaved, onClose }) {
  const toasts = useToasts()
  const createService = useCreateService()
  const updateService = useUpdateService()
  const [form, setForm] = useState(() => (service ? fromService(service) : BLANK))
  const [errors, setErrors] = useState({})
  const editing = Boolean(service)

  const set = (key) => (event) => {
    const value = event?.target ? event.target.value : event
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e))
  }

  const submit = async (event) => {
    event.preventDefault()
    const payload = {
      ...form,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    }
    const local = validateService(payload, { existing, id: service?.id })
    if (!local.valid) {
      setErrors(local.errors)
      return
    }
    setSaving(true)
    try {
      const result = editing
        ? await updateService.mutateAsync({ id: service.id, data: local.value })
        : await createService.mutateAsync(local.value)
      toasts.success(editing ? 'Service updated' : 'Service added', `${result.service.name} · ${result.service.environment}`)
      onSaved?.(result.service, { created: !editing })
      onClose()
    } catch (error) {
      setErrors(error.fieldErrors ?? {})
      toasts.error(editing ? 'Could not update service' : 'Could not add service', error.message)
    } finally {
      setSaving(false)
    }
  }

  const isTcp = form.method === 'tcp'

  return (
    <form id={formId} onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="Name" htmlFor="svc-name" error={errors.name} required className="sm:col-span-2">
        <Input id="svc-name" value={form.name} onChange={set('name')} invalid={!!errors.name} placeholder="TryoutSim API" autoComplete="off" data-autofocus />
      </Field>
      <Field
        label="Endpoint URL"
        htmlFor="svc-url"
        error={errors.url}
        hint={isTcp ? 'tcp://host:port' : 'Full https:// URL including the health path'}
        required
        className="sm:col-span-2"
      >
        <Input id="svc-url" value={form.url} onChange={set('url')} invalid={!!errors.url} placeholder={isTcp ? 'tcp://db.internal:5432' : 'https://api.example.com/health'} className="font-mono text-xs" spellCheck={false} />
      </Field>
      <Field label="Environment" htmlFor="svc-env" error={errors.environment}>
        <Select id="svc-env" value={form.environment} onChange={set('environment')} invalid={!!errors.environment}>
          {envOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Monitoring method" htmlFor="svc-method" error={errors.method}>
        <Select id="svc-method" value={form.method} onChange={set('method')} invalid={!!errors.method}>
          {methodOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Check interval (seconds)" htmlFor="svc-interval" error={errors.intervalSeconds} hint="15 – 3600">
        <Input id="svc-interval" type="number" min={15} max={3600} value={form.intervalSeconds} onChange={set('intervalSeconds')} invalid={!!errors.intervalSeconds} className="tnum" />
      </Field>
      <Field label="Timeout (ms)" htmlFor="svc-timeout" error={errors.timeoutMs} hint="500 – 60000, shorter than the interval">
        <Input id="svc-timeout" type="number" min={500} max={60000} step={100} value={form.timeoutMs} onChange={set('timeoutMs')} invalid={!!errors.timeoutMs} className="tnum" />
      </Field>
      {!isTcp && (
        <Field label="Expected HTTP status" htmlFor="svc-status" error={errors.expectedStatus}>
          <Input id="svc-status" type="number" min={100} max={599} value={form.expectedStatus} onChange={set('expectedStatus')} invalid={!!errors.expectedStatus} className="tnum" />
        </Field>
      )}
      <Field label="Tags" htmlFor="svc-tags" error={errors.tags} hint="Comma separated, up to 8">
        <Input id="svc-tags" value={form.tags} onChange={set('tags')} placeholder="api, tier-1" />
      </Field>
      <Field label="Description" htmlFor="svc-desc" error={errors.description} hint="Optional — what this service is responsible for" className="sm:col-span-2">
        <Textarea id="svc-desc" value={form.description} onChange={set('description')} invalid={!!errors.description} rows={2} maxLength={280} />
      </Field>
      {editing && form.name && slugify(form.name) !== service.slug && (
        <p className="text-xs text-faint sm:col-span-2">
          Slug: <span className="font-mono">{slugify(form.name)}</span>
        </p>
      )}
    </form>
  )
}
