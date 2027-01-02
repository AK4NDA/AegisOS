import { useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate, useParams } from 'react-router'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Download, FileUp, FolderInput, Trash2 } from 'lucide-react'
import { useSession } from '../presentation/session'
import { cn } from '../lib/utils'
import { classificationFor } from '../lib/classification'
import { ApiError } from '../infrastructure/api/types'
import { fieldErrorsFrom, hasFieldErrors } from '../infrastructure/api/errors'
import { queryKeys, invalidateByPrefix } from '../infrastructure/query-client'
import {
  createDocumentVersion,
  deleteDocument,
  DOCUMENT_MIME_TYPES,
  downloadDocumentContent,
  findVaultRow,
  listDocumentVersions,
  listFolders,
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENT_DESCRIPTION_LENGTH,
  MAX_DOCUMENT_TITLE_LENGTH,
  moveDocument,
  type DocumentMeta,
  type VersionMeta,
  type VaultRow,
} from '../infrastructure/api/vault'
import { ErrorBanner } from '../components/ui/error-banner'
import { Skeleton } from '../components/ui/skeleton'
import {
  accessLabel,
  extensionForMime,
  formatFileSize,
  formatVaultTimestamp,
  hasKnownExtension,
} from './vault-browse'

type PendingAction = 'download' | 'version' | 'move' | 'delete' | null

function isGoneError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

function isStepUpError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403 && error.reason === 'step_up_required'
}

function describeActionError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 413) return 'The file is too large. The limit is 25 MB.'
    if (error.status === 415) return 'This file type is not allowed.'
    if (error.status === 422) {
      return Object.keys(fieldErrorsFrom(error)).length > 0
        ? ''
        : 'Check the entered values and try again.'
    }
    if (error.status === 429) {
      return error.retryAfterSeconds
        ? `Too many attempts. Try again in ${error.retryAfterSeconds}s.`
        : 'Too many attempts. Try again shortly.'
    }
    if (typeof error.detail === 'string' && error.detail) return error.detail
  }
  return 'Something went wrong. Try again.'
}

function sanitizeFilename(title: string, id: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|]/g, '').trim()
  return cleaned || `document-${id}`
}

function downloadFilename(doc: VaultRow, mimeType: string | null): string {
  const base = sanitizeFilename(doc.title, doc.id)
  const ext = mimeType ? extensionForMime(mimeType) : ''
  if (!ext || hasKnownExtension(base)) return base
  return `${base}.${ext}`
}

function metaToRowPatch(meta: DocumentMeta): Partial<VaultRow> {
  return {
    title: meta.title,
    description: meta.description,
    owner_id: meta.owner_id,
    folder_id: meta.folder_id,
    classification: meta.classification,
    created_at: meta.created_at,
    updated_at: meta.updated_at,
  }
}

function accessBannerText(doc: VaultRow, clearance: number | null): string {
  if (doc.access === 'own') return 'Your document'
  if (doc.access === 'shared') return `Shared with you by ${doc.owner_username}`
  return clearance === null
    ? 'Readable at your clearance'
    : `Readable at your clearance (LVL ${clearance})`
}

function versionSummary(versions: VersionMeta[] | undefined): ReactNode {
  if (!versions) return null
  if (versions.length === 0) return 'No versions'
  const current = versions.find((v) => v.is_current) ?? versions[versions.length - 1]
  const size = Number.isFinite(current?.size_bytes)
    ? formatFileSize(current.size_bytes)
    : 'Unknown size'
  const mime = current?.mime_type || 'Unknown type'
  return `${versions.length} ${versions.length === 1 ? 'version' : 'versions'} · current v${
    current?.version_number ?? '?'
  } · ${size} · ${mime}`
}

function DialogShell({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-scrim/70 animate-fade-in" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm border border-outline-variant bg-surface-container p-0 text-on-surface data-[state=open]:animate-modal-in data-[state=closed]:animate-modal-out">
          <div className="border-b border-outline-variant bg-surface-container-low p-gutter-lg">
            <DialogPrimitive.Title className="font-headline text-title-lg text-on-surface">
              {title}
            </DialogPrimitive.Title>
          </div>
          <div className="flex flex-col gap-gutter-md overflow-y-auto p-gutter-lg">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

const inputClass =
  'w-full rounded-sm border border-outline-variant bg-surface px-gutter-sm py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus-visible:outline-2 focus-visible:outline-primary'
const labelClass = 'font-label text-label-md text-on-surface-variant'
const primaryButtonClass =
  'inline-flex items-center justify-center gap-gutter-xs rounded-sm border border-primary bg-primary px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary transition-colors duration-100 ease-state hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none cursor-pointer'
const secondaryButtonClass =
  'inline-flex items-center justify-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-high px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface transition-colors duration-100 ease-state hover:bg-surface-container-highest disabled:opacity-50 disabled:pointer-events-none cursor-pointer'
const dangerButtonClass =
  'inline-flex items-center justify-center gap-gutter-xs rounded-sm border border-tertiary-container bg-tertiary-container px-gutter-md py-gutter-sm font-label text-label-lg text-on-tertiary-container transition-colors duration-100 ease-state hover:bg-tertiary-container/80 disabled:opacity-50 disabled:pointer-events-none cursor-pointer'

function DialogError({ error }: { error: string | null }) {
  if (!error) return null
  return (
    <p role="alert" className="font-body text-body-sm text-error">
      {error}
    </p>
  )
}

function NewVersionDialog({
  doc,
  open,
  onOpenChange,
  onSubmit,
  pending,
  error,
  fieldErrors,
}: {
  doc: VaultRow
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: { file: File; title?: string; description?: string }) => Promise<void>
  pending: boolean
  error: string | null
  fieldErrors?: Record<string, string>
}) {
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState(doc.title)
  const [description, setDescription] = useState(doc.description ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const reset = () => {
    setFile(null)
    setTitle(doc.title)
    setDescription(doc.description ?? '')
    setErrors({})
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!file) {
      next.file = 'Choose a file to upload.'
    } else {
      if (!DOCUMENT_MIME_TYPES.includes(file.type)) next.file = 'This file type is not allowed.'
      else if (file.size > MAX_DOCUMENT_BYTES)
        next.file = 'The file is too large. The limit is 25 MB.'
    }
    if (title.length > MAX_DOCUMENT_TITLE_LENGTH) next.title = 'Title is too long.'
    if (description.length > MAX_DOCUMENT_DESCRIPTION_LENGTH)
      next.description = 'Description is too long.'
    setErrors(next)
    if (Object.keys(next).length > 0 || !file) return
    await onSubmit({
      file,
      title: title.trim() || undefined,
      description: description.trim() || undefined,
    })
  }

  return (
    <DialogShell
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (!o) reset()
      }}
      title="Upload New Version"
    >
      <form onSubmit={submit} className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="version-file" className={labelClass}>
            File
          </label>
          <input
            id="version-file"
            type="file"
            accept={DOCUMENT_MIME_TYPES.join(',')}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="font-body text-body-md text-on-surface file:mr-gutter-sm file:rounded-sm file:border file:border-outline-variant file:bg-surface-container-high file:px-gutter-sm file:py-gutter-xs file:font-label file:text-label-md file:text-on-surface"
          />
          {errors.file && <p className="font-body text-body-sm text-error">{errors.file}</p>}
          {!errors.file && fieldErrors?.file && (
            <p className="font-body text-body-sm text-error">{fieldErrors.file}</p>
          )}
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="version-title" className={labelClass}>
            Title (optional)
          </label>
          <input
            id="version-title"
            type="text"
            value={title}
            maxLength={MAX_DOCUMENT_TITLE_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
          {errors.title && <p className="font-body text-body-sm text-error">{errors.title}</p>}
          {!errors.title && fieldErrors?.title && (
            <p className="font-body text-body-sm text-error">{fieldErrors.title}</p>
          )}
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="version-description" className={labelClass}>
            Description (optional)
          </label>
          <textarea
            id="version-description"
            value={description}
            maxLength={MAX_DOCUMENT_DESCRIPTION_LENGTH}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className={cn(inputClass, 'resize-y')}
          />
          {errors.description && (
            <p className="font-body text-body-sm text-error">{errors.description}</p>
          )}
          {!errors.description && fieldErrors?.description && (
            <p className="font-body text-body-sm text-error">{fieldErrors.description}</p>
          )}
        </div>
        <DialogError error={error} />
        {fieldErrors &&
          Object.entries(fieldErrors)
            .filter(([key]) => !['file', 'title', 'description'].includes(key))
            .map(([key, message]) => (
              <p key={key} role="alert" className="font-body text-body-sm text-error">
                {message}
              </p>
            ))}
        <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={secondaryButtonClass}
          >
            Cancel
          </button>
          <button type="submit" disabled={pending} className={primaryButtonClass}>
            {pending ? 'Uploading…' : 'Upload Version'}
          </button>
        </div>
      </form>
    </DialogShell>
  )
}

function MoveFolderDialog({
  doc,
  folders,
  open,
  onOpenChange,
  onSubmit,
  pending,
  error,
  fieldErrors,
}: {
  doc: VaultRow
  folders: { id: string; name: string }[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (folderId: string | null) => Promise<void>
  pending: boolean
  error: string | null
  fieldErrors?: Record<string, string>
}) {
  const currentInList = doc.folder_id !== null && folders.some((f) => f.id === doc.folder_id)
  const [selected, setSelected] = useState<string>(
    currentInList && doc.folder_id ? doc.folder_id : 'none',
  )

  return (
    <DialogShell open={open} onOpenChange={onOpenChange} title="Move to Folder">
      <div className="flex flex-col gap-gutter-xs">
        <label htmlFor="move-folder" className={labelClass}>
          Folder
        </label>
        <select
          id="move-folder"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className={inputClass}
        >
          <option value="none">Unfiled</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      {fieldErrors && Object.keys(fieldErrors).length > 0 && (
        <ul className="flex flex-col gap-1">
          {Object.values(fieldErrors).map((message) => (
            <li key={message} role="alert" className="font-body text-body-sm text-error">
              {message}
            </li>
          ))}
        </ul>
      )}
      <DialogError error={error} />
      <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant pt-gutter-md">
        <button type="button" onClick={() => onOpenChange(false)} className={secondaryButtonClass}>
          Cancel
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => void onSubmit(selected === 'none' ? null : selected)}
          className={primaryButtonClass}
        >
          {pending ? 'Moving…' : 'Move'}
        </button>
      </div>
    </DialogShell>
  )
}

function DeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  pending,
  error,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
  pending: boolean
  error: string | null
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-scrim/70 animate-fade-in" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm border border-tertiary-container bg-surface-container p-0 text-on-surface data-[state=open]:animate-modal-in data-[state=closed]:animate-modal-out">
          <div className="border-b border-outline-variant bg-surface-container-low p-gutter-lg">
            <DialogPrimitive.Title className="font-headline text-title-lg text-tertiary">
              Delete Document Permanently?
            </DialogPrimitive.Title>
          </div>
          <div className="flex flex-col gap-gutter-md p-gutter-lg">
            <DialogPrimitive.Description className="font-body text-body-md text-on-surface-variant">
              This action cannot be undone. The deletion will be recorded in the audit log.
            </DialogPrimitive.Description>
            <DialogError error={error} />
          </div>
          <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant bg-surface-container-low p-gutter-lg">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className={secondaryButtonClass}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void onConfirm()}
              className={dangerButtonClass}
            >
              {pending ? 'Deleting…' : 'Delete Permanently'}
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export function VaultDocumentPage({
  documentId,
  documentPathPrefix = '/vault',
}: {
  documentId?: string
  documentPathPrefix?: string
}) {
  const { id: routeId } = useParams()
  const id = documentId ?? routeId
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const session = useSession()
  const state = location.state as { doc?: VaultRow } | null
  const stateDoc = state?.doc && state.doc.id === id ? state.doc : null
  const rowQuery = useQuery({
    queryKey: queryKeys.vaultRow(id ?? ''),
    queryFn: () => findVaultRow(id ?? ''),
    enabled: !!id && !stateDoc,
  })
  const resolved = rowQuery.data !== undefined ? rowQuery.data : stateDoc
  const [docPatch, setDocPatch] = useState<{ id: string; patch: Partial<VaultRow> } | null>(null)
  const doc =
    resolved && docPatch?.id === resolved.id ? { ...resolved, ...docPatch.patch } : resolved
  const [gone, setGone] = useState(false)
  const [pending, setPending] = useState<PendingAction>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [stepUpNotice, setStepUpNotice] = useState(false)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [versionDialogOpen, setVersionDialogOpen] = useState(false)
  const [moveDialogOpen, setMoveDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const foldersQuery = useQuery({
    queryKey: queryKeys.folders,
    queryFn: listFolders,
    enabled: !!doc,
  })
  const versionsQuery = useQuery({
    queryKey: queryKeys.documentVersions(id ?? ''),
    queryFn: () => listDocumentVersions(id ?? ''),
    enabled: !!doc && !!id,
  })

  const folderName = useMemo(() => {
    if (!doc?.folder_id) return 'Unfiled'
    const match = foldersQuery.data?.folders.find((f) => f.id === doc.folder_id)
    return match?.name ?? 'Unfiled'
  }, [doc, foldersQuery.data])

  const currentMime = useMemo(() => {
    const versions = versionsQuery.data?.versions
    const current = versions?.find((v) => v.is_current) ?? versions?.[versions.length - 1]
    return current?.mime_type ?? null
  }, [versionsQuery.data])

  const invalidateDocument = () => {
    void invalidateByPrefix(queryClient, ['vault'])
    void invalidateByPrefix(queryClient, ['documents'])
    void invalidateByPrefix(queryClient, ['folders'])
  }

  const runAction = async (
    action: Exclude<PendingAction, null>,
    fn: () => Promise<void>,
  ): Promise<unknown> => {
    setPending(action)
    setActionError(null)
    setFieldErrors({})
    setStepUpNotice(false)
    setActionNotice(null)
    try {
      await fn()
      return null
    } catch (error) {
      if (isGoneError(error)) {
        setGone(true)
      } else {
        setActionError(describeActionError(error))
      }
      return error
    } finally {
      setPending(null)
    }
  }

  const closeDialog = (setter: (open: boolean) => void) => (open: boolean) => {
    setter(open)
    if (!open) {
      setActionError(null)
      setFieldErrors({})
    }
  }

  if (rowQuery.isPending && !stateDoc) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-gutter-md p-gutter-lg">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (!stateDoc && rowQuery.isError) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-gutter-md p-gutter-lg">
        <ErrorBanner
          description="The document could not be loaded."
          action={
            <button
              type="button"
              onClick={() => void rowQuery.refetch()}
              className="shrink-0 rounded-sm border border-outline-variant bg-surface-container-high px-gutter-sm py-1 font-label text-label-md text-on-surface hover:bg-surface-container-highest"
            >
              Retry
            </button>
          }
        />
      </div>
    )
  }

  if (gone || !doc || !id) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-gutter-md p-gutter-lg">
        <h1 className="font-headline text-title-lg text-on-surface">Document not found</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          This document does not exist or is not available to you.
        </p>
      </div>
    )
  }

  const info = classificationFor(doc.classification)
  const bannerTone =
    doc.access === 'own'
      ? 'border-primary/40 bg-primary/10 text-primary'
      : doc.access === 'shared'
        ? 'border-secondary/40 bg-secondary/10 text-secondary'
        : 'border-outline-variant bg-surface-container-low text-on-surface-variant'

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-gutter-md p-gutter-lg">
      <div
        className={cn(
          'rounded-sm border px-gutter-md py-gutter-sm font-label text-label-md',
          bannerTone,
        )}
        data-testid="access-banner"
      >
        {accessBannerText(doc, session.profile?.clearance ?? null)}
      </div>

      <div className="flex flex-col gap-gutter-sm rounded-sm border border-outline-variant bg-surface-container p-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span
            className={cn(
              'inline-flex items-center rounded-sm border px-gutter-sm py-0.5 font-mono text-mono-sm',
              info.classes,
            )}
          >
            {info.label}
          </span>
          <span className="font-mono text-mono-sm text-outline">{accessLabel(doc.access)}</span>
        </div>
        <h1 className="break-words font-headline text-title-lg text-on-surface">{doc.title}</h1>
        {doc.description && (
          <p className="font-body text-body-md text-on-surface-variant">{doc.description}</p>
        )}
        <dl className="mt-gutter-sm grid grid-cols-[120px_1fr] gap-x-gutter-md gap-y-1.5 font-mono text-mono-sm">
          <dt className="text-outline">OWNER</dt>
          <dd className="truncate text-on-surface">{doc.is_owner ? 'You' : doc.owner_username}</dd>
          <dt className="text-outline">ACCESS</dt>
          <dd className="truncate text-on-surface">{accessLabel(doc.access)}</dd>
          <dt className="text-outline">FOLDER</dt>
          <dd className="truncate text-on-surface">{folderName}</dd>
          <dt className="text-outline">CREATED</dt>
          <dd className="tabular-nums text-on-surface">{formatVaultTimestamp(doc.created_at)}</dd>
          <dt className="text-outline">UPDATED</dt>
          <dd className="tabular-nums text-on-surface">{formatVaultTimestamp(doc.updated_at)}</dd>
          <dt className="text-outline">VERSIONS</dt>
          <dd className="text-on-surface">
            {versionsQuery.isPending && <Skeleton className="h-4 w-56" />}
            {versionsQuery.isError && (
              <span className="text-on-surface-variant">Version info unavailable</span>
            )}
            {versionsQuery.data && (
              <span data-testid="version-info">{versionSummary(versionsQuery.data.versions)}</span>
            )}
          </dd>
        </dl>
      </div>

      {doc.is_owner && (
        <div className="flex flex-col gap-gutter-sm rounded-sm border border-outline-variant bg-surface-container p-gutter-lg">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              disabled={pending !== null}
              onClick={() =>
                void runAction('download', async () => {
                  try {
                    const { blob } = await downloadDocumentContent(doc.id)
                    const url = URL.createObjectURL(blob)
                    const anchor = document.createElement('a')
                    anchor.href = url
                    anchor.download = downloadFilename(doc, currentMime)
                    anchor.click()
                    setTimeout(() => URL.revokeObjectURL(url), 0)
                  } catch (error) {
                    if (isStepUpError(error)) {
                      setStepUpNotice(true)
                      return
                    }
                    throw error
                  }
                })
              }
              className={primaryButtonClass}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {pending === 'download' ? 'Downloading…' : 'Download'}
            </button>
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => setVersionDialogOpen(true)}
              className={secondaryButtonClass}
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              New version
            </button>
            <button
              type="button"
              disabled={pending !== null || foldersQuery.isPending || foldersQuery.isError}
              onClick={() => setMoveDialogOpen(true)}
              className={secondaryButtonClass}
            >
              <FolderInput className="h-4 w-4" aria-hidden="true" />
              Move folder
            </button>
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => setDeleteDialogOpen(true)}
              className={dangerButtonClass}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete
            </button>
          </div>
          {stepUpNotice && (
            <p className="rounded-sm border border-warning/40 bg-warning-container px-gutter-sm py-gutter-xs font-body text-body-sm text-on-warning-container">
              This document is SECRET or above. Downloads at that level require step up
              verification, which is not available yet.
            </p>
          )}
          {actionError && !versionDialogOpen && !moveDialogOpen && !deleteDialogOpen && (
            <p role="alert" className="font-body text-body-sm text-error">
              {actionError}
            </p>
          )}
          {actionNotice && <p className="font-body text-body-sm text-success">{actionNotice}</p>}
        </div>
      )}

      {versionDialogOpen && (
        <NewVersionDialog
          doc={doc}
          open={versionDialogOpen}
          onOpenChange={closeDialog(setVersionDialogOpen)}
          pending={pending === 'version'}
          error={actionError}
          fieldErrors={fieldErrors}
          onSubmit={async (input) => {
            const error = await runAction('version', async () => {
              const meta = await createDocumentVersion(doc.id, input)
              setDocPatch({ id: doc.id, patch: metaToRowPatch(meta) })
              invalidateDocument()
              setActionNotice('New version uploaded.')
              setVersionDialogOpen(false)
            })
            if (hasFieldErrors(error)) setFieldErrors(fieldErrorsFrom(error))
          }}
        />
      )}
      {moveDialogOpen && (
        <MoveFolderDialog
          doc={doc}
          folders={foldersQuery.data?.folders ?? []}
          open={moveDialogOpen}
          onOpenChange={closeDialog(setMoveDialogOpen)}
          pending={pending === 'move'}
          error={actionError}
          fieldErrors={fieldErrors}
          onSubmit={async (folderId) => {
            const error = await runAction('move', async () => {
              const meta = await moveDocument(doc.id, folderId)
              setDocPatch({ id: doc.id, patch: metaToRowPatch(meta) })
              invalidateDocument()
              setActionNotice('Document moved.')
              setMoveDialogOpen(false)
            })
            if (hasFieldErrors(error)) setFieldErrors(fieldErrorsFrom(error))
          }}
        />
      )}
      {deleteDialogOpen && (
        <DeleteDialog
          open={deleteDialogOpen}
          onOpenChange={closeDialog(setDeleteDialogOpen)}
          pending={pending === 'delete'}
          error={actionError}
          onConfirm={async () => {
            await runAction('delete', async () => {
              await deleteDocument(doc.id)
              invalidateDocument()
              navigate(documentPathPrefix)
            })
          }}
        />
      )}
    </div>
  )
}
