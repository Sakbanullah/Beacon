import { useId, useState } from 'react'
import { Dialog } from '../../components/ui/Dialog.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Input, Select, Textarea } from '../../components/ui/Form.jsx'
import { BUG_PROJECTS, BUG_STATUSES, BUG_STATUS_LABEL, SEVERITY_LABEL } from '../../lib/constants.js'
import { FINDING_SEVERITIES } from '../../lib/findingFilters.js'
import { validateBug } from '../../lib/validation.js'
import { useToasts } from '../../hooks/useToasts.js'
import { useBugCreateMutation, useBugUpdateMutation } from './api.js'

const BLANK = { project: '', title: '', description: '', status: 'open', severity: 'medium' }
const fromBug = (bug) => ({
  project: bug.project,
  title: bug.title,
  description: bug.description ?? '',
  status: bug.status,
  severity: bug.severity ?? 'medium',
})

export function BugFormDialog({ open, bug = null, onClose, onSaved }) {
  const formId = useId()
  const projectsListId = useId()
  const [saving, setSaving] = useState(false)
  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      title={bug ? `Edit finding in ${bug.project}` : 'Log a finding'}
      description={
        bug
          ? 'Update the details or move the bug to another status.'
          : 'Capture it now so it does not slip your mind. You can add daily notes afterwards.'
      }
      size="lg"
      dismissible={!saving}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving}>
            {bug ? 'Save changes' : 'Add finding'}
          </Button>
        </>
      }
    >
      {open && (
        <BugFormFields
          key={bug?.id ?? 'new'}
          formId={formId}
          projectsListId={projectsListId}
          bug={bug}
          setSaving={setSaving}
          onSaved={onSaved}
          onClose={onClose}
        />
      )}
    </Dialog>
  )
}

function BugFormFields({ formId, projectsListId, bug, setSaving, onSaved, onClose }) {
  const toasts = useToasts()
  const createBug = useBugCreateMutation()
  const updateBug = useBugUpdateMutation()
  const [form, setForm] = useState(() => (bug ? fromBug(bug) : BLANK))
  const [errors, setErrors] = useState({})
  const editing = Boolean(bug)

  const set = (key) => (event) => {
    const value = event?.target ? event.target.value : event
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e))
  }

  const submit = async (event) => {
    event.preventDefault()
    const { valid, errors: next, value } = validateBug(form)
    if (!valid) {
      setErrors(next)
      return
    }
    setSaving(true)
    try {
      const result = editing
        ? await updateBug.mutateAsync({ id: bug.id, input: value })
        : await createBug.mutateAsync(value)
      if (result?.errors) {
        setErrors(result.errors)
        return
      }
      toasts.success(editing ? 'Bug updated' : 'Bug logged', `${value.title}`)
      onSaved?.(result?.bug)
      onClose()
    } catch (error) {
      toasts.error(editing ? 'Could not update bug' : 'Could not log bug', error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form id={formId} onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project" htmlFor="bug-project" required error={errors.project} hint="Pick a tracked project or type another one.">
          <Input
            id="bug-project"
            value={form.project}
            onChange={set('project')}
            invalid={Boolean(errors.project)}
            list={projectsListId}
            maxLength={60}
            placeholder="TryoutSim"
            autoComplete="off"
            data-autofocus
          />
          <datalist id={projectsListId}>
            {BUG_PROJECTS.map((p) => <option key={p} value={p} />)}
          </datalist>
        </Field>
        <Field label="Status" htmlFor="bug-status" error={errors.status}>
          <Select id="bug-status" value={form.status} onChange={set('status')} invalid={Boolean(errors.status)}>
            {BUG_STATUSES.map((s) => <option key={s} value={s}>{BUG_STATUS_LABEL[s]}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Severity" htmlFor="bug-severity" error={errors.severity} hint="How much damage does this cause if left open?">
        <Select id="bug-severity" value={form.severity} onChange={set('severity')} invalid={Boolean(errors.severity)}>
          {FINDING_SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABEL[s] ?? s}</option>)}
        </Select>
      </Field>
      <Field label="Title" htmlFor="bug-title" required error={errors.title} hint="Short and specific — future you will thank you.">
        <Input id="bug-title" value={form.title} onChange={set('title')} invalid={Boolean(errors.title)} maxLength={100} placeholder="What went wrong?" />
      </Field>
      <Field label="Description" htmlFor="bug-description" error={errors.description} hint="Steps to reproduce, expected vs actual, or anything useful later.">
        <Textarea id="bug-description" value={form.description} onChange={set('description')} invalid={Boolean(errors.description)} rows={4} maxLength={1000} />
      </Field>
    </form>
  )
}
