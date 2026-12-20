import { useState } from 'react'
import { Pencil, Trash2, CheckCircle2, CirclePlay, RotateCcw } from 'lucide-react'
import { Dialog, ConfirmDialog } from '../../components/ui/Dialog.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Field, Textarea } from '../../components/ui/Form.jsx'
import { BugStatusBadge, CompactSeverityBadge, ConfidenceBadge, SourceBadge } from '../../components/ui/Badge.jsx'
import { useToasts } from '../../hooks/useToasts.js'
import { useSettings } from '../../features/settings/api.js'
import { effectiveSeverity } from '../../lib/findingFilters.js'
import { formatTimestamp } from '../../lib/format.js'
import { validateBugNote } from '../../lib/validation.js'
import {
  useBugDeleteMutation,
  useBugNoteMutation,
  useBugStatusMutation,
} from './api.js'

export function BugDetailDialog({ open, bug, onClose, onEdit, onDeleted }) {
  const toasts = useToasts()
  const { settings } = useSettings()
  const statusMutation = useBugStatusMutation()
  const noteMutation = useBugNoteMutation()
  const deleteMutation = useBugDeleteMutation()
  const [busy, setBusy] = useState(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!open || !bug) return null

  const act = async (key, task, title, onSuccess) => {
    setBusy(key)
    try {
      const result = await task()
      if (result?.errors?.body) {
        setNoteError(result.errors.body)
        return
      }
      if (title) toasts.success(title)
      onSuccess?.(result?.bug ?? bug)
    } catch (error) {
      toasts.error('Action failed', error.message)
    } finally {
      setBusy(null)
    }
  }

  const submitNote = (event) => {
    event.preventDefault()
    const { valid, errors, value } = validateBugNote({ body: note })
    if (!valid) {
      setNoteError(errors.body)
      return
    }
    setNoteError('')
    act('note', () => noteMutation.mutateAsync({ id: bug.id, input: value }), null, () => setNote(''))
  }

  const changeStatus = (status, label) =>
    act(status, () => statusMutation.mutateAsync({ id: bug.id, status }), label)

  const remove = async () => {
    setBusy('delete')
    try {
      await deleteMutation.mutateAsync(bug.id)
      toasts.success('Bug deleted', bug.title)
      setConfirmDelete(false)
      onDeleted?.(bug.id)
    } catch (error) {
      toasts.error('Could not delete bug', error.message)
    } finally {
      setBusy(null)
    }
  }

  const notes = [...(bug.notes ?? [])].reverse()
  const filePaths = bug.filePaths ?? bug.files ?? []
  const date = bug.updatedAt ? new Date(bug.updatedAt) : null
  const dateTime = date && !Number.isNaN(date.getTime()) ? date.toISOString() : undefined
  return (
    <>
      <Dialog
        open={open}
        onClose={() => !busy && onClose()}
        title={bug.title}
        description={`${bug.project} · logged ${formatTimestamp(bug.createdAt, settings)}`}
        size="lg"
        dismissible={!busy}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => { setConfirmDelete(true) }}
              disabled={Boolean(busy)}
              className="mr-auto text-crit hover:text-crit"
            >
              <Trash2 /> Delete
            </Button>
            <Button variant="secondary" onClick={() => onEdit?.(bug)} disabled={Boolean(busy)}>
              <Pencil /> Edit
            </Button>
            {bug.status !== 'resolved' ? (
              <Button
                variant="primary"
                onClick={() => changeStatus('resolved', 'Bug resolved')}
                loading={busy === 'resolved'}
                disabled={Boolean(busy)}
              >
                <CheckCircle2 /> Resolve
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => changeStatus('open', 'Bug reopened')}
                loading={busy === 'open'}
                disabled={Boolean(busy)}
              >
                <RotateCcw /> Reopen
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <BugStatusBadge status={bug.status} />
            <CompactSeverityBadge severity={bug.severity ?? effectiveSeverity(bug)} />
            <ConfidenceBadge confidence={bug.confidence} />
            <SourceBadge source={bug.source} agent={bug.sourceAgent ?? bug.agentName ?? bug.agent} />
            <span className="text-2xs text-faint" title={formatTimestamp(bug.updatedAt, settings)}>
              Updated <time dateTime={dateTime}>{formatTimestamp(bug.updatedAt, settings)}</time>
            </span>
          </div>

          {bug.description ? (
            <div>
              <h3 className="mb-1 text-2xs font-semibold uppercase tracking-wider text-faint">Description</h3>
              <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-fg">{bug.description}</p>
            </div>
          ) : (
            <p className="text-xs text-faint">No description.</p>
          )}

          {filePaths.length > 0 && (
            <div>
              <h3 className="mb-1 text-2xs font-semibold uppercase tracking-wider text-faint">Files</h3>
              <ul className="space-y-1">
                {Array.from(new Set(filePaths)).map((path, index) => (
                  <li key={`${path}-${index}`} className="truncate font-mono text-2xs text-muted" title={path}>
                    {path}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {bug.status === 'open' && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => changeStatus('in_progress', 'Marked in progress')}
              loading={busy === 'in_progress'}
              disabled={Boolean(busy)}
            >
              <CirclePlay /> Start working on it
            </Button>
          )}

          <div>
            <h3 className="mb-2 text-2xs font-semibold uppercase tracking-wider text-faint">
              Notes ({notes.length})
            </h3>
            {notes.length === 0 ? (
              <p className="text-xs text-faint">No notes yet. Add one below so tomorrow-you remembers.</p>
            ) : (
              <ol className="space-y-2">
                {notes.map((note) => (
                  <li key={note.id} className="rounded border border-line bg-surface-2/40 px-3 py-2">
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-fg">{note.body}</p>
                    <p className="mt-1 text-2xs text-faint">{formatTimestamp(note.createdAt, settings)}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <form onSubmit={submitNote} className="space-y-2 border-t border-line pt-4">
            <Field label="Add a note" htmlFor="bug-note" error={noteError} hint="What did you try? What is left?">
              <Textarea
                id="bug-note"
                value={note}
                onChange={(e) => { setNote(e.target.value); setNoteError('') }}
                rows={3}
                maxLength={1000}
                disabled={Boolean(busy)}
              />
            </Field>
            <Button type="submit" size="sm" variant="secondary" loading={busy === 'note'} disabled={Boolean(busy) || !note.trim()}>
              Add note
            </Button>
          </form>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this bug?"
        description={`“${bug.title}” and its ${notes.length} note${notes.length === 1 ? '' : 's'} will be removed.`}
        confirmLabel="Delete bug"
        loading={busy === 'delete'}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}
