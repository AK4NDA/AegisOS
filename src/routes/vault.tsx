import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, PointerEvent, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  ArrowLeft,
  BadgeCheck,
  Boxes,
  Check,
  ContactRound,
  Copy,
  Download,
  Eraser,
  FileText,
  FileUp,
  FolderOpen,
  Info,
  Lock,
  LogOut,
  Minus,
  Monitor,
  NotebookPen,
  Search,
  ShieldLock,
  Square,
  Trash,
  Undo2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useSession, useSignOut } from '../presentation/session'
import { ThemeToggle } from '../presentation/theme'
import { strings } from '../strings'
import { cn } from '../lib/utils'
import { classificationFor, type ClassificationLevel } from '../lib/classification'
import { findVaultRow, listFolders, vaultBrowse, type VaultRow } from '../infrastructure/api/vault'
import { queryKeys } from '../infrastructure/query-client'
import { ErrorBanner } from '../components/ui/error-banner'
import { Skeleton } from '../components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../components/ui/tooltip'
import {
  accessLabel,
  formatVaultTimestamp,
  parseVaultBrowseState,
  serializeVaultBrowseState,
  VAULT_PAGE_SIZES,
  type VaultBrowseState,
  type VaultView,
} from './vault-browse'
import { VaultDocumentPage } from './vault-document'

const CURRENT_USER = 'M. Vance'

interface VaultDocument {
  id: string
  name: string
  level: number
  size: string
  mimeType: string
  versions: number
  createdAt: string
  hash?: string
  owner: string
  sharedWithMe: boolean
  body: string
  redactedSegments: string[]
}

interface TrashItem {
  id: string
  name: string
  level: number
  size: string
  mimeType: string
  versions: number
  createdAt: string
  deletedAt: string
  owner: string
  body: string
}

type WindowState = 'popup' | 'maximized' | 'minimized' | 'closed'
type ModalKind = 'create' | 'upload' | 'purge' | null
type ExplorerView = Exclude<VaultView, 'trash'>

interface ViewDef {
  id: ExplorerView
  name: string
  icon: LucideIcon
  badge: string
  breadcrumb: string
}

const VIEWS: ViewDef[] = [
  {
    id: 'my',
    name: 'My Documents',
    icon: FolderOpen,
    badge: 'GET /v1/documents',
    breadcrumb: '/Vault/My_Documents',
  },
  {
    id: 'shared',
    name: 'Shared With Me',
    icon: Users,
    badge: 'GET /v1/shares/mine',
    breadcrumb: '/Vault/Shared_With_Me',
  },
  {
    id: 'browse',
    name: 'Vault Browse',
    icon: Boxes,
    badge: 'GET /v1/vault',
    breadcrumb: '/Vault/Browse_All',
  },
]

const SEED_DOCS: VaultDocument[] = [
  {
    id: 'd1',
    name: 'Border_Checkpoint_Memo.txt',
    level: 2,
    size: '420 KB',
    mimeType: 'text/plain',
    versions: 3,
    createdAt: '2026-12-18 16:45 UTC',
    hash: 'sha256:7c22b1...30f9',
    owner: 'M. Vance',
    sharedWithMe: false,
    body: 'Updated shift rotation and badge verification protocol for northern crossing checkpoints effective Q1 2027.',
    redactedSegments: [],
  },
  {
    id: 'd2',
    name: 'Field_Relay_Notes_Q4.txt',
    level: 4,
    size: '185 KB',
    mimeType: 'text/plain',
    versions: 2,
    createdAt: '2026-12-19 09:15 UTC',
    hash: 'sha256:2b90e4...11c3',
    owner: 'M. Vance',
    sharedWithMe: false,
    body: 'Encrypted relay handoff schedule for Sector 7 field terminals. Backup frequency rotated every 12 hours.',
    redactedSegments: [],
  },
  {
    id: 'd3',
    name: 'FOIA_Release_2026_Q4.pdf',
    level: 1,
    size: '3.2 MB',
    mimeType: 'application/pdf',
    versions: 1,
    createdAt: '2026-12-15 10:00 UTC',
    hash: 'sha256:3b01f4...12c7',
    owner: 'Public Affairs',
    sharedWithMe: true,
    body: 'Approved public release summary of declassified administrative records.',
    redactedSegments: [],
  },
  {
    id: 'd4',
    name: 'SOC2_Compliance_Audit.pdf',
    level: 3,
    size: '5.6 MB',
    mimeType: 'application/pdf',
    versions: 4,
    createdAt: '2026-12-16 15:20 UTC',
    hash: 'sha256:8e41a2...77d1',
    owner: 'Compliance Div',
    sharedWithMe: true,
    body: 'Annual internal compliance review covering access revocation SLAs and encryption at rest.',
    redactedSegments: [],
  },
  {
    id: 'd5',
    name: 'Signal_Intercept_409B.pdf',
    level: 4,
    size: '2.4 MB',
    mimeType: 'application/pdf',
    versions: 2,
    createdAt: '2026-12-19 14:22 UTC',
    hash: 'sha256:9f84c2...e10a',
    owner: 'Dir. K. Reyes',
    sharedWithMe: true,
    body: 'Surveillance relay logs from Sector 7 confirm encrypted burst transmissions at 03:14 UTC. Primary courier identified as [REDACTED_SOURCE] operating out of [REDACTED_LOC].',
    redactedSegments: ['[REDACTED_SOURCE]', '[REDACTED_LOC]'],
  },
  {
    id: 'd6',
    name: 'Cipher_Key_Rotation.csv',
    level: 3,
    size: '840 KB',
    mimeType: 'text/csv',
    versions: 5,
    createdAt: '2026-12-17 09:30 UTC',
    hash: 'sha256:1d55e8...99a4',
    owner: 'SecOps Auto',
    sharedWithMe: true,
    body: 'Quarterly asymmetric key rotation schedule for field laptops and satellite uplinks. Backup key escrow stored in [REDACTED_VAULT].',
    redactedSegments: ['[REDACTED_VAULT]'],
  },
  {
    id: 'd7',
    name: 'Nightwatch_Directive_01.pdf',
    level: 5,
    size: '4.8 MB',
    mimeType: 'application/pdf',
    versions: 1,
    createdAt: '2026-12-19 06:00 UTC',
    hash: 'sha256:0f99c3...55e0',
    owner: 'Directorate',
    sharedWithMe: true,
    body: 'Eyes-only operational directive for joint task force deployment in [REDACTED_REGION].',
    redactedSegments: ['[REDACTED_REGION]'],
  },
  {
    id: 'd8',
    name: 'Asset_Vetting_Dossier.docx',
    level: 5,
    size: '1.1 MB',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    versions: 2,
    createdAt: '2026-12-19 11:08 UTC',
    hash: 'sha256:4a19d0...88b2',
    owner: 'M. Vance',
    sharedWithMe: false,
    body: 'Full biometric and financial background check for informant codename [REDACTED_ALPHA].',
    redactedSegments: ['[REDACTED_ALPHA]'],
  },
]

const SEED_TRASH: TrashItem[] = [
  {
    id: 't1',
    name: 'Draft_Wiretap_Log_04.pdf',
    level: 4,
    size: '1.8 MB',
    mimeType: 'application/pdf',
    versions: 1,
    createdAt: '2026-12-18 11:00 UTC',
    deletedAt: '2h ago',
    owner: 'M. Vance',
    body: 'Superseded draft of wiretap log.',
  },
  {
    id: 't2',
    name: 'Vendor_NDA_Old.pdf',
    level: 2,
    size: '610 KB',
    mimeType: 'application/pdf',
    versions: 2,
    createdAt: '2026-12-10 09:12 UTC',
    deletedAt: '1d ago',
    owner: 'M. Vance',
    body: 'Expired vendor non-disclosure agreement.',
  },
  {
    id: 't3',
    name: 'Nightwatch_Annex_Draft.pdf',
    level: 5,
    size: '940 KB',
    mimeType: 'application/pdf',
    versions: 1,
    createdAt: '2026-12-17 04:30 UTC',
    deletedAt: '3d ago',
    owner: 'M. Vance',
    body: 'Draft annex sealed at TOP SECRET.',
  },
]

function levelBadgeClass(level: number): string {
  return `inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-sm border font-mono text-mono-sm ${classificationFor(level).classes}`
}

function LevelBadge({ level }: { level: number }) {
  return <span className={levelBadgeClass(level)}>{classificationFor(level).label}</span>
}

interface Point {
  x: number
  y: number
}

function getDefaultIconPositions(desktopHeight: number): Record<string, Point> {
  const bottomY = Math.max(296, desktopHeight - 88)
  return {
    my: { x: 16, y: 16 },
    shared: { x: 112, y: 16 },
    browse: { x: 16, y: 100 },
    classification: { x: 16, y: 196 },
    upload: { x: 112, y: 196 },
    account: { x: 112, y: bottomY },
  }
}

const DESKTOP_ICON_CLASS =
  'pointer-events-auto absolute flex w-[88px] cursor-pointer touch-none select-none flex-col items-center gap-1 rounded-sm border border-transparent px-1 py-1 text-center transition-colors duration-100 hover:bg-surface-container/90 hover:border-outline-variant active:cursor-grabbing'

function DesktopIconButton({
  id,
  icon: Icon,
  label,
  position,
  active,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
  badge,
  iconClassName,
}: {
  id: string
  icon: LucideIcon
  label: string
  position: Point
  active?: boolean
  onSelect: () => void
  onDragStart: (id: string, point: Point) => void
  onDragMove: (point: Point) => void
  onDragEnd: () => void
  badge?: number
  iconClassName?: string
}) {
  const dragState = useRef<{ start: Point; origin: Point; moved: boolean } | null>(null)

  return (
    <button
      type="button"
      data-desktop-icon={id}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        dragState.current = {
          start: { x: e.clientX, y: e.clientY },
          origin: position,
          moved: false,
        }
        onDragStart(id, position)
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const drag = dragState.current
        if (!drag) return
        const dx = e.clientX - drag.start.x
        const dy = e.clientY - drag.start.y
        if (!drag.moved && Math.hypot(dx, dy) >= 5) drag.moved = true
        if (drag.moved) onDragMove({ x: drag.origin.x + dx, y: drag.origin.y + dy })
      }}
      onPointerUp={(e) => {
        const drag = dragState.current
        dragState.current = null
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId)
        }
        onDragEnd()
        if (!drag?.moved) onSelect()
      }}
      onPointerCancel={() => {
        dragState.current = null
        onDragEnd()
      }}
      style={{ left: position.x, top: position.y }}
      className={cn(
        DESKTOP_ICON_CLASS,
        active
          ? 'border-primary bg-surface-container'
          : 'border-transparent hover:border-outline-variant',
      )}
    >
      <span
        className={cn(
          'pointer-events-none relative inline-flex h-9 w-9 items-center justify-center rounded-sm border',
          active
            ? 'border-primary bg-surface-container-high'
            : 'border-outline-variant bg-surface-container',
        )}
      >
        <Icon
          className={cn(
            'h-4 w-4',
            iconClassName ?? (active ? 'text-primary' : 'text-on-surface-variant'),
          )}
          aria-hidden="true"
        />
        {badge !== undefined && (
          <span className="absolute -right-1.5 -top-1.5 inline-flex items-center justify-center rounded-sm border border-surface-container-lowest bg-tertiary-container px-1.5 py-0.5 font-mono text-mono-sm tabular-nums text-on-tertiary-container">
            {badge}
          </span>
        )}
      </span>
      <span
        className={cn(
          'pointer-events-none text-body-sm leading-tight',
          active ? 'font-semibold text-on-surface' : 'text-on-surface-variant',
        )}
      >
        {label}
      </span>
    </button>
  )
}

function ExplorerDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
  footer: ReactNode
  wide?: boolean
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-scrim/70 animate-fade-in" />
        <DialogPrimitive.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm border border-outline-variant bg-surface-container p-0 text-on-surface data-[state=open]:animate-modal-in data-[state=closed]:animate-modal-out',
            wide ? 'max-w-lg' : 'max-w-md',
          )}
        >
          <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-low p-gutter-lg">
            <div>
              <DialogPrimitive.Title className="font-headline text-title-lg text-on-surface">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-body-sm text-on-surface-variant">
                {description}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="Close dialog"
              className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex flex-col gap-gutter-md overflow-y-auto p-gutter-lg">{children}</div>
          <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant bg-surface-container-low p-gutter-lg">
            {footer}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export function VaultDesktopSession() {
  const session = useSession()
  const signOut = useSignOut()
  return (
    <VaultDesktop
      operatorName={session.profile?.display_name ?? CURRENT_USER}
      clearance={session.profile?.clearance ?? 1}
      onSignOut={() => void signOut()}
    />
  )
}

export function VaultDesktop({
  operatorName = CURRENT_USER,
  clearance = 4,
  documentPathPrefix = '/vault',
  onSignOut,
}: {
  operatorName?: string
  clearance?: number
  documentPathPrefix?: string
  onSignOut?: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams()
  const documentId = params['*'] || null
  const rawStateDoc = (location.state as { doc?: VaultRow } | null)?.doc ?? null
  const stateDoc = rawStateDoc && rawStateDoc.id === documentId ? rawStateDoc : null
  const documentMode = documentId !== null
  const documentRowQuery = useQuery({
    queryKey: queryKeys.vaultRow(documentId ?? ''),
    queryFn: () => findVaultRow(documentId ?? ''),
    enabled: documentMode && !stateDoc,
  })
  const documentRow = documentRowQuery.data !== undefined ? documentRowQuery.data : stateDoc
  const documentTitle = documentRow?.title ?? 'Document'
  const [searchParams, setSearchParams] = useSearchParams()
  const browseState = parseVaultBrowseState(searchParams)
  const view = browseState.view
  const [search, setSearch] = useState('')
  const [docs, setDocs] = useState<VaultDocument[]>(SEED_DOCS)
  const [trash, setTrash] = useState<TrashItem[]>(SEED_TRASH)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [windowState, setWindowState] = useState<WindowState>('popup')
  const [lastOpenMode, setLastOpenMode] = useState<WindowState>('popup')
  const [popupPos, setPopupPos] = useState<Point>({ x: 224, y: 16 })
  const [iconPositions, setIconPositions] = useState<Record<string, Point>>({})
  const [modal, setModal] = useState<ModalKind>(null)
  const [pendingPurgeId, setPendingPurgeId] = useState<string | null>(null)
  const [createName, setCreateName] = useState('')
  const [createBody, setCreateBody] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [downloadedId, setDownloadedId] = useState<string | null>(null)

  const desktopRef = useRef<HTMLDivElement>(null)
  const [desktopSize, setDesktopSize] = useState({ w: 1280, h: 720 })
  const windowDrag = useRef<{ start: Point; origin: Point } | null>(null)
  const iconDragId = useRef<string | null>(null)
  const iconDragPos = useRef<Point | null>(null)

  useEffect(() => {
    const el = desktopRef.current
    if (!el) return
    const update = () => setDesktopSize({ w: el.clientWidth, h: el.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const defaultIconPositions = useMemo(
    () => getDefaultIconPositions(desktopSize.h),
    [desktopSize.h],
  )
  const iconPos = (id: string): Point =>
    iconPositions[id] ?? defaultIconPositions[id] ?? { x: 16, y: 16 }

  const winSize = useMemo(
    () => ({
      w: Math.min(1024, Math.max(360, desktopSize.w - 248), Math.max(280, desktopSize.w - 16)),
      h: Math.min(640, Math.max(280, desktopSize.h - 32), Math.max(200, desktopSize.h - 16)),
    }),
    [desktopSize],
  )

  const clampPopupPos = (p: Point): Point => ({
    x: Math.min(Math.max(0, desktopSize.w - winSize.w), Math.max(0, p.x)),
    y: Math.min(Math.max(0, desktopSize.h - winSize.h), Math.max(0, p.y)),
  })
  const popupPosClamped = clampPopupPos(popupPos)

  const query = search.trim().toLowerCase()
  const isBrowseView = view === 'browse'
  const browseOffset = (browseState.page - 1) * browseState.size
  const browseParams = {
    classification: browseState.classification ?? undefined,
    owner: browseState.owner || undefined,
    limit: browseState.size,
    offset: browseOffset,
  }
  const vaultQuery = useQuery({
    queryKey: queryKeys.vaultBrowse(browseParams),
    queryFn: () => vaultBrowse(browseParams),
    enabled: isBrowseView && !documentMode,
  })
  const foldersQuery = useQuery({
    queryKey: queryKeys.folders,
    queryFn: listFolders,
    enabled: isBrowseView && !documentMode,
  })

  const folderNames = useMemo(
    () => new Map((foldersQuery.data?.folders ?? []).map((f) => [f.id, f.name])),
    [foldersQuery.data],
  )

  const browseRows = useMemo(() => {
    const rows = vaultQuery.data?.documents ?? []
    if (!query) return rows
    return rows.filter((row) => row.title.toLowerCase().includes(query))
  }, [vaultQuery.data, query])

  const visibleDocs = useMemo(
    () =>
      docs.filter((d) => {
        if (d.level > clearance) return false
        if (query && !d.name.toLowerCase().includes(query)) return false
        if (view === 'my') return d.owner === CURRENT_USER
        if (view === 'shared') return d.sharedWithMe
        return true
      }),
    [docs, clearance, query, view],
  )

  const visibleTrash = useMemo(
    () =>
      trash.filter((t) => t.level <= clearance && (!query || t.name.toLowerCase().includes(query))),
    [trash, clearance, query],
  )

  const inTrashView = view === 'trash'
  const activeList = inTrashView ? visibleTrash : visibleDocs
  const activeItem = activeList.find((item) => item.id === selectedId) ?? null
  const selectedBrowseRow =
    isBrowseView && selectedId ? (browseRows.find((row) => row.id === selectedId) ?? null) : null

  const browseStateKey = `${view}|${browseState.classification}|${browseState.owner}|${browseState.page}|${browseState.size}`
  const [prevBrowseKey, setPrevBrowseKey] = useState(browseStateKey)
  if (prevBrowseKey !== browseStateKey) {
    setPrevBrowseKey(browseStateKey)
    setSelectedId(null)
  }

  const updateBrowseParams = useCallback(
    (patch: Partial<VaultBrowseState>) => {
      setSearchParams((prev) =>
        serializeVaultBrowseState({ ...parseVaultBrowseState(prev), ...patch }),
      )
    },
    [setSearchParams],
  )

  const [ownerDraft, setOwnerDraft] = useState(browseState.owner)
  const [prevOwnerParam, setPrevOwnerParam] = useState(browseState.owner)
  if (prevOwnerParam !== browseState.owner) {
    setPrevOwnerParam(browseState.owner)
    setOwnerDraft(browseState.owner)
  }
  useEffect(() => {
    const next = ownerDraft.trim()
    if (next === browseState.owner) return
    const timer = setTimeout(() => updateBrowseParams({ owner: next, page: 1 }), 300)
    return () => clearTimeout(timer)
  }, [ownerDraft, browseState.owner, updateBrowseParams])

  const selectView = (next: VaultView) => {
    updateBrowseParams({ view: next, page: 1 })
    setWindowState((state) => (state === 'closed' || state === 'minimized' ? lastOpenMode : state))
  }

  const visibleDocsFor = (viewId: 'my' | 'shared') =>
    docs.filter((d) => {
      if (d.level > clearance) return false
      if (query && !d.name.toLowerCase().includes(query)) return false
      if (viewId === 'my') return d.owner === CURRENT_USER
      return d.sharedWithMe
    })

  const selectDoc = (id: string) => {
    setSelectedId(id)
    setDownloadedId(null)
  }

  const minimizeWindow = () => {
    setWindowState((state) => {
      if (state === 'popup' || state === 'maximized') setLastOpenMode(state)
      return 'minimized'
    })
  }

  const toggleMaximizeWindow = () => {
    setWindowState((state) => {
      const next = state === 'maximized' ? 'popup' : 'maximized'
      setLastOpenMode(next)
      return next
    })
  }

  const closeWindow = () => setWindowState('closed')

  const restoreWindow = () => {
    setWindowState(lastOpenMode === 'closed' ? 'popup' : lastOpenMode)
    setSelectedId((id) => id ?? activeList[0]?.id ?? null)
  }

  const moveToTrash = (docId: string) => {
    const doc = docs.find((d) => d.id === docId && d.level <= clearance)
    if (!doc || view === 'trash') return
    setDocs((prev) => prev.filter((d) => d.id !== docId))
    setTrash((prev) => [
      {
        id: doc.id,
        name: doc.name,
        level: doc.level,
        size: doc.size,
        mimeType: doc.mimeType,
        versions: doc.versions,
        createdAt: doc.createdAt,
        deletedAt: 'Just now',
        owner: doc.owner,
        body: doc.body,
      },
      ...prev,
    ])
    const next = view === 'my' || view === 'shared' ? visibleDocsFor(view) : []
    setSelectedId(next.length ? next[0].id : null)
  }

  const restoreFromTrash = (trashId: string) => {
    const item = trash.find((t) => t.id === trashId && t.level <= clearance)
    if (!item) return
    setTrash((prev) => prev.filter((t) => t.id !== trashId))
    setDocs((prev) => [
      {
        id: item.id,
        name: item.name,
        level: item.level,
        size: item.size,
        mimeType: item.mimeType || 'application/octet-stream',
        versions: item.versions || 1,
        createdAt: item.createdAt || '2026-12-19 17:43 UTC',
        hash: 'sha256:restored...01',
        owner: item.owner,
        sharedWithMe: item.owner !== CURRENT_USER,
        body: item.body,
        redactedSegments: [],
      },
      ...prev,
    ])
    setSelectedId(visibleTrash.filter((t) => t.id !== trashId)[0]?.id ?? null)
  }

  const requestPurge = (trashId: string) => {
    if (!trash.some((t) => t.id === trashId && t.level <= clearance)) return
    setPendingPurgeId(trashId)
    setModal('purge')
  }

  const confirmPurge = () => {
    if (pendingPurgeId) {
      setTrash((prev) => prev.filter((t) => t.id !== pendingPurgeId))
      setPendingPurgeId(null)
      setSelectedId(visibleTrash.filter((t) => t.id !== pendingPurgeId)[0]?.id ?? null)
    }
    setModal(null)
  }

  const submitCreateDoc = (e: FormEvent) => {
    e.preventDefault()
    const body = createBody.trim()
    const newDoc: VaultDocument = {
      id: `d_${Date.now()}`,
      name: createName.trim(),
      level: clearance,
      size: `${Math.max(1, Math.round(body.length / 8))} KB`,
      mimeType: 'text/plain',
      versions: 1,
      createdAt: '2026-12-19 17:55 UTC',
      hash: 'sha256:new...88f1',
      owner: CURRENT_USER,
      sharedWithMe: false,
      body,
      redactedSegments: [],
    }
    setDocs((prev) => [newDoc, ...prev])
    updateBrowseParams({ view: 'my', page: 1 })
    setSelectedId(newDoc.id)
    setModal(null)
    setCreateName('')
    setCreateBody('')
  }

  const submitUploadDoc = (e: FormEvent) => {
    e.preventDefault()
    const newDoc: VaultDocument = {
      id: `d_${Date.now()}`,
      name: uploadFile ? uploadFile.name : 'Uploaded_Briefing_2026.pdf',
      level: clearance,
      size: uploadFile ? `${Math.max(1, Math.round(uploadFile.size / 1024))} KB` : '1.4 MB',
      mimeType: uploadFile?.type || 'application/pdf',
      versions: 1,
      createdAt: '2026-12-19 17:55 UTC',
      hash: 'sha256:upl...44c9',
      owner: CURRENT_USER,
      sharedWithMe: false,
      body: 'Encrypted document uploaded to AegisOS vault.',
      redactedSegments: [],
    }
    setDocs((prev) => [newDoc, ...prev])
    updateBrowseParams({ view: 'my', page: 1 })
    setSelectedId(newDoc.id)
    setModal(null)
    setUploadFile(null)
  }

  const downloadDoc = (docId: string) => {
    const doc = docs.find((d) => d.id === docId && d.level <= clearance)
    if (!doc || doc.level >= 4) return
    setDownloadedId(docId)
  }

  const viewMeta = VIEWS.find((v) => v.id === view)
  const windowVisible = windowState === 'popup' || windowState === 'maximized'

  const currentClearanceLabel = classificationFor(clearance).label

  const dockView = inTrashView
    ? { icon: Trash, label: 'Trash Bin', iconClass: 'text-tertiary' as const }
    : viewMeta
      ? { icon: viewMeta.icon, label: viewMeta.name, iconClass: 'text-primary' as const }
      : null

  const startWindowDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (windowState !== 'popup' || e.button !== 0) return
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    windowDrag.current = {
      start: { x: e.clientX, y: e.clientY },
      origin: popupPosClamped,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const moveWindowDrag = (e: PointerEvent<HTMLDivElement>) => {
    const drag = windowDrag.current
    if (!drag) return
    setPopupPos(
      clampPopupPos({
        x: drag.origin.x + (e.clientX - drag.start.x),
        y: drag.origin.y + (e.clientY - drag.start.y),
      }),
    )
  }

  const endWindowDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!windowDrag.current) return
    windowDrag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const startIconDrag = (id: string) => {
    iconDragId.current = id
    iconDragPos.current = null
  }

  const moveIconDrag = (point: Point) => {
    const id = iconDragId.current
    if (!id) return
    iconDragPos.current = point
    const el = desktopRef.current?.querySelector<HTMLElement>(`[data-desktop-icon="${id}"]`)
    const maxX = Math.max(8, desktopSize.w - (el?.offsetWidth ?? 88) - 8)
    const maxY = Math.max(8, desktopSize.h - (el?.offsetHeight ?? 88) - 8)
    setIconPositions((prev) => ({
      ...prev,
      [id]: {
        x: Math.min(maxX, Math.max(8, point.x)),
        y: Math.min(maxY, Math.max(8, point.y)),
      },
    }))
  }

  const resolveIconPosition = (
    id: string,
    point: Point,
    positions: Record<string, Point>,
  ): Point => {
    const desktop = desktopRef.current
    const els = Array.from(desktop?.querySelectorAll<HTMLElement>('[data-desktop-icon]') ?? [])
    const draggedEl = els.find((el) => el.dataset.desktopIcon === id)
    const w = draggedEl?.offsetWidth || 88
    const h = draggedEl?.offsetHeight || 72
    const maxX = Math.max(8, desktopSize.w - w - 8)
    const maxY = Math.max(8, desktopSize.h - h - 8)
    const others = els
      .filter((el) => el.dataset.desktopIcon !== id)
      .map((el) => {
        const oid = el.dataset.desktopIcon ?? ''
        const p = positions[oid] ?? defaultIconPositions[oid] ?? { x: 16, y: 16 }
        return {
          x: p.x,
          y: p.y,
          w: el.offsetWidth || 88,
          h: el.offsetHeight || 72,
        }
      })
    const clampPoint = (p: Point): Point => ({
      x: Math.min(maxX, Math.max(8, p.x)),
      y: Math.min(maxY, Math.max(8, p.y)),
    })
    const overlaps = (p: Point, o: { x: number; y: number; w: number; h: number }): boolean =>
      p.x < o.x + o.w && p.x + w > o.x && p.y < o.y + o.h && p.y + h > o.y
    const hits = (p: Point) => others.some((o) => overlaps(p, o))
    let candidate = clampPoint(point)
    for (let i = 0; i < 16 && hits(candidate); i += 1) {
      const blocker = others.find((o) => overlaps(candidate, o))
      if (!blocker) break
      const options = [
        { x: candidate.x, y: blocker.y + blocker.h + 4 },
        { x: candidate.x, y: blocker.y - h - 4 },
        { x: blocker.x + blocker.w + 4, y: candidate.y },
        { x: blocker.x - w - 4, y: candidate.y },
      ]
      const free = options.map(clampPoint).find((p) => !hits(p))
      if (!free) break
      candidate = free
    }
    return candidate
  }

  const endIconDrag = () => {
    const id = iconDragId.current
    const point = iconDragPos.current
    iconDragId.current = null
    iconDragPos.current = null
    if (!id || !point) return
    setIconPositions((prev) => ({
      ...prev,
      [id]: resolveIconPosition(id, point, prev),
    }))
  }

  const windowStyle: CSSProperties =
    windowState === 'maximized'
      ? { left: 0, top: 0, width: '100%', height: '100%' }
      : { left: popupPosClamped.x, top: popupPosClamped.y, width: winSize.w, height: winSize.h }

  const windowMaximized = windowState === 'maximized'

  const renderBrowseInspector = () => {
    const row = selectedBrowseRow
    if (!row) {
      return (
        <div className="flex flex-col gap-gutter-sm text-outline">
          <Info className="h-6 w-6" aria-hidden="true" />
          <p className="font-body text-body-sm">
            Select an accessible document to view its metadata and actions.
          </p>
        </div>
      )
    }
    const info = classificationFor(row.classification)
    const folderName = row.folder_id ? (folderNames.get(row.folder_id) ?? 'Unfiled') : 'Unfiled'
    return (
      <>
        <div className="flex flex-col gap-gutter-sm border-b border-outline-variant pb-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span
              className={cn(
                'inline-flex items-center rounded-sm border px-gutter-sm py-0.5 font-mono text-mono-sm',
                info.classes,
              )}
            >
              {info.label}
            </span>
            <span className="font-mono text-mono-sm text-outline">{accessLabel(row.access)}</span>
          </div>
          <h2 className="break-words font-headline text-title-lg text-on-surface">{row.title}</h2>
          {row.description && (
            <p className="font-body text-body-sm text-on-surface-variant">{row.description}</p>
          )}
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-sm uppercase text-outline">Document Metadata</span>
          <dl className="grid grid-cols-[100px_1fr] gap-x-gutter-sm gap-y-1.5 font-mono text-mono-sm">
            <dt className="text-outline">OWNER</dt>
            <dd className="truncate text-on-surface">
              {row.is_owner ? 'You' : row.owner_username}
            </dd>
            <dt className="text-outline">ACCESS</dt>
            <dd className="truncate text-on-surface">{accessLabel(row.access)}</dd>
            <dt className="text-outline">FOLDER</dt>
            <dd className="truncate text-on-surface">{folderName}</dd>
            <dt className="text-outline">CREATED</dt>
            <dd className="tabular-nums text-on-surface">{formatVaultTimestamp(row.created_at)}</dd>
            <dt className="text-outline">UPDATED</dt>
            <dd className="tabular-nums text-on-surface">{formatVaultTimestamp(row.updated_at)}</dd>
          </dl>
          <p className="mt-gutter-xs font-body text-body-sm text-outline">
            Access and download attempts are recorded in the global system audit log (Admin/Auditor
            only).
          </p>
        </div>
      </>
    )
  }

  const renderInspector = () => {
    if (isBrowseView) return renderBrowseInspector()
    if (!activeItem) {
      return (
        <div className="flex flex-col gap-gutter-sm text-outline">
          <Info className="h-6 w-6" aria-hidden="true" />
          <p className="font-body text-body-sm">
            Select an accessible document to view its metadata and actions.
          </p>
        </div>
      )
    }
    const item = activeItem as VaultDocument | TrashItem
    const versions = 'versions' in item ? item.versions : 1
    const hash = 'hash' in item ? item.hash : undefined
    return (
      <>
        <div className="flex flex-col gap-gutter-sm border-b border-outline-variant pb-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <LevelBadge level={item.level} />
            <span className="font-mono text-mono-sm text-outline">{item.size}</span>
          </div>
          <h2 className="break-words font-headline text-title-lg text-on-surface">{item.name}</h2>
          {hash && <span className="font-mono text-mono-sm text-outline">{hash}</span>}
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-sm uppercase text-outline">Document Metadata</span>
          <dl className="grid grid-cols-[100px_1fr] gap-x-gutter-sm gap-y-1.5 font-mono text-mono-sm">
            <dt className="text-outline">OWNER</dt>
            <dd className="truncate text-on-surface">{item.owner}</dd>
            <dt className="text-outline">MIME TYPE</dt>
            <dd className="truncate text-on-surface">
              {'mimeType' in item && item.mimeType ? item.mimeType : 'application/octet-stream'}
            </dd>
            <dt className="text-outline">VERSIONS</dt>
            <dd className="tabular-nums text-on-surface">
              v{versions} ({versions} {versions === 1 ? 'version' : 'versions'})
            </dd>
            <dt className="text-outline">CREATED</dt>
            <dd className="tabular-nums text-on-surface">{item.createdAt}</dd>
          </dl>
          <p className="mt-gutter-xs font-body text-body-sm text-outline">
            Access and download attempts are recorded in the global system audit log (Admin/Auditor
            only).
          </p>
        </div>
      </>
    )
  }

  const renderInspectorFooter = () => {
    if (isBrowseView) {
      const row = selectedBrowseRow
      if (!row) return null
      return (
        <button
          type="button"
          onClick={() => navigate(`${documentPathPrefix}/${row.id}`, { state: { doc: row } })}
          className="inline-flex w-full items-center justify-center gap-gutter-xs rounded-sm border border-primary/50 bg-primary-container px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary-container hover:bg-primary hover:text-on-primary"
        >
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          <span>Open</span>
        </button>
      )
    }
    if (!activeItem) return null
    if (inTrashView) {
      const item = activeItem as TrashItem
      return (
        <>
          <button
            type="button"
            onClick={() => restoreFromTrash(item.id)}
            className="flex-1 rounded-sm bg-surface-container-high px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface border border-outline-variant"
          >
            Restore
          </button>
          <button
            type="button"
            onClick={() => requestPurge(item.id)}
            className="flex-1 rounded-sm bg-tertiary-container px-gutter-md py-gutter-sm font-label text-label-lg text-on-tertiary-container border border-tertiary-container"
          >
            Purge Permanently
          </button>
        </>
      )
    }
    const doc = activeItem as VaultDocument
    const requiresStepUp = doc.level >= 4
    return (
      <div className="flex flex-col gap-gutter-sm">
        {requiresStepUp ? (
          <button
            type="button"
            disabled
            title="Requires fresh authentication (Pending TOTP step-up)"
            className="inline-flex w-full cursor-not-allowed items-center justify-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container px-gutter-md py-gutter-sm font-label text-label-lg text-outline opacity-60"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Download · Requires fresh authentication</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => downloadDoc(doc.id)}
            className="inline-flex w-full items-center justify-center gap-gutter-xs rounded-sm border border-primary/50 bg-primary-container px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary-container hover:bg-primary hover:text-on-primary"
          >
            {downloadedId === doc.id ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Downloaded</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download</span>
              </>
            )}
          </button>
        )}
        {doc.owner === CURRENT_USER && (
          <button
            type="button"
            onClick={() => moveToTrash(doc.id)}
            className="inline-flex w-full items-center justify-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-high px-gutter-md py-gutter-sm font-label text-label-lg text-tertiary hover:border-tertiary"
          >
            <Trash className="h-4 w-4" aria-hidden="true" />
            <span>Move to Trash</span>
          </button>
        )}
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-screen flex-col overflow-hidden bg-surface font-body text-on-surface">
        {/* Top OS Taskbar */}
        <header className="z-20 flex h-12 shrink-0 items-center justify-between gap-gutter-lg border-b border-outline-variant bg-surface-container-lowest/85 px-gutter-lg backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <ShieldLock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-headline text-title-md text-on-surface">AegisOS</span>
            </div>
            <span className="text-outline-variant">/</span>
            <span className="truncate font-mono text-mono-sm text-on-surface-variant">
              {documentMode ? `/Root/Documents/${documentTitle}` : '/Root/03_Counterintelligence'}
            </span>
          </div>

          <div className="w-80">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-gutter-md h-4 w-4 text-outline"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dossiers, case IDs, hashes..."
                className="w-full rounded-sm border border-outline-variant bg-surface-container py-gutter-xs pl-9 pr-gutter-md font-body text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-gutter-md">
            <ThemeToggle />
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                aria-label={strings['shell.logout']}
                title={strings['shell.logout']}
                className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <span className="font-mono text-mono-sm text-outline">
              CLEARANCE: LVL {clearance} · {classificationFor(clearance).label}
            </span>

            <div className="flex items-center gap-gutter-sm rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs">
              <span className="inline-block h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              <span className="font-mono text-mono-sm text-on-surface">
                {operatorName} · FBI-4092
              </span>
            </div>
          </div>
        </header>

        {/* OS Desktop Canvas */}
        <div
          ref={desktopRef}
          className="glow-desktop relative min-h-0 flex-1 overflow-hidden bg-surface-container-lowest"
        >
          {/* Draggable Desktop Icons Layer */}
          <div className="pointer-events-none absolute inset-0 z-10" aria-label="Desktop icons">
            {VIEWS.map((v) => {
              const isActive = view === v.id && !inTrashView
              return (
                <DesktopIconButton
                  key={v.id}
                  id={v.id}
                  icon={v.icon}
                  label={v.name}
                  position={iconPos(v.id)}
                  active={isActive}
                  onSelect={() => (documentMode ? navigate(documentPathPrefix) : selectView(v.id))}
                  onDragStart={startIconDrag}
                  onDragMove={moveIconDrag}
                  onDragEnd={endIconDrag}
                />
              )
            })}

            <DesktopIconButton
              id="classification"
              icon={BadgeCheck}
              label="Classification"
              position={iconPos('classification')}
              onSelect={() => (documentMode ? navigate(documentPathPrefix) : selectView('browse'))}
              onDragStart={startIconDrag}
              onDragMove={moveIconDrag}
              onDragEnd={endIconDrag}
            />
            <DesktopIconButton
              id="upload"
              icon={FileUp}
              label="Upload"
              position={iconPos('upload')}
              onSelect={() => (documentMode ? navigate(documentPathPrefix) : setModal('upload'))}
              onDragStart={startIconDrag}
              onDragMove={moveIconDrag}
              onDragEnd={endIconDrag}
            />
            <DesktopIconButton
              id="account"
              icon={ContactRound}
              label="My Account"
              position={iconPos('account')}
              onSelect={() => {
                if (documentMode) navigate(documentPathPrefix)
              }}
              onDragStart={startIconDrag}
              onDragMove={moveIconDrag}
              onDragEnd={endIconDrag}
            />
          </div>

          {/* Desktop Empty State */}
          {!windowVisible && (
            <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center p-gutter-lg">
              <div className="pointer-events-auto flex max-w-sm flex-col items-center justify-center gap-gutter-sm rounded-sm border border-dashed border-outline-variant/60 bg-surface-container/30 p-gutter-xl text-center">
                <Monitor className="h-9 w-9 text-primary/60" aria-hidden="true" />
                <h2 className="font-headline text-title-md text-on-surface">
                  AegisOS Workspace Ready
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Drag any desktop folder or click it to pop up an Explorer window.
                </p>
              </div>
            </div>
          )}

          {/* Pop-up OS Explorer Window */}
          {windowVisible && (
            <section
              aria-label="File Explorer Window"
              className={cn(
                'absolute z-30 flex min-w-0 flex-col overflow-hidden rounded-sm bg-surface-container/90 backdrop-blur-md',
                windowMaximized ? 'border border-outline-variant' : 'border border-primary/40',
              )}
              style={windowStyle}
            >
              {/* OS Window Title Bar (Drag Handle) */}
              <div
                onPointerDown={startWindowDrag}
                onPointerMove={moveWindowDrag}
                onPointerUp={endWindowDrag}
                onPointerCancel={endWindowDrag}
                className="flex h-10 shrink-0 cursor-grab touch-none select-none items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-low px-gutter-md active:cursor-grabbing"
              >
                <div className="flex min-w-0 items-center gap-gutter-sm">
                  {documentMode ? (
                    <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  ) : (
                    (() => {
                      const TitleIcon = inTrashView ? Trash : (viewMeta?.icon ?? FolderOpen)
                      return (
                        <TitleIcon
                          className={cn('h-4 w-4', inTrashView ? 'text-tertiary' : 'text-primary')}
                          aria-hidden="true"
                        />
                      )
                    })()
                  )}
                  <h1 className="truncate font-headline text-title-md text-on-surface">
                    {documentMode
                      ? documentTitle
                      : inTrashView
                        ? 'Trash Bin'
                        : (viewMeta?.name ?? 'My Documents')}
                  </h1>
                  <div>
                    {documentMode ? (
                      documentRow?.classification != null && (
                        <span className="rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-0.5 font-mono text-mono-sm text-outline">
                          {classificationFor(documentRow.classification).label}
                        </span>
                      )
                    ) : inTrashView ? (
                      <span className="font-mono text-mono-sm text-outline">
                        SOFT-DELETE · RETENTION
                      </span>
                    ) : (
                      viewMeta && (
                        <span className="rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-0.5 font-mono text-mono-sm text-outline">
                          {viewMeta.badge}
                        </span>
                      )
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={minimizeWindow}
                    title="Minimize window"
                    aria-label="Minimize window"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-outline transition-colors hover:bg-surface-container-high hover:text-on-surface"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleMaximizeWindow}
                    title={windowMaximized ? 'Restore window size' : 'Maximize window'}
                    aria-label={windowMaximized ? 'Restore window size' : 'Maximize window'}
                  >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-outline transition-colors hover:bg-surface-container-high hover:text-on-surface">
                      {windowMaximized ? (
                        <Copy className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={closeWindow}
                    title="Close window"
                    aria-label="Close window"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-outline transition-colors hover:bg-surface-container-high hover:text-tertiary"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Window Action Toolbar */}
              <div className="flex shrink-0 items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface px-gutter-lg py-gutter-md">
                {documentMode ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(documentPathPrefix)}
                      className="inline-flex items-center gap-gutter-xs font-label text-label-md text-on-surface-variant transition-colors hover:text-on-surface"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Back to documents</span>
                    </button>
                    <span className="font-mono text-mono-sm text-outline">
                      {documentRow
                        ? documentRow.is_owner
                          ? 'OWNER ACCESS · FULL CONTROL'
                          : 'READ ONLY'
                        : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-mono text-mono-sm text-on-surface-variant">
                      AES-256 ENCRYPTED VOLUME · 42.8 GB / 100 GB
                    </span>

                    {!inTrashView && (
                      <div className="flex shrink-0 items-center gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => setModal('create')}
                          className="inline-flex items-center justify-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-high px-gutter-md py-gutter-sm text-on-surface transition-colors duration-100 hover:bg-surface-container-highest"
                        >
                          <NotebookPen className="h-4 w-4" aria-hidden="true" />
                          <span className="font-label text-label-lg">Create Document</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModal('upload')}
                          className="inline-flex items-center justify-center gap-gutter-xs rounded-sm border border-primary/50 bg-primary-container px-gutter-md py-gutter-sm text-on-primary-container transition-colors duration-100 hover:bg-primary hover:text-on-primary"
                        >
                          <FileUp className="h-4 w-4" aria-hidden="true" />
                          <span className="font-label text-label-lg">Upload Document</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Window Body: document viewer or file explorer */}
              {documentMode ? (
                <main className="min-h-0 flex-1 overflow-y-auto bg-surface">
                  <VaultDocumentPage
                    documentId={documentId ?? undefined}
                    documentPathPrefix={documentPathPrefix}
                  />
                </main>
              ) : (
                <div className="grid min-h-0 flex-1 grid-cols-[1fr_340px]">
                  {/* Center Pane: Document List */}
                  <main className="flex min-w-0 flex-col gap-gutter-lg overflow-y-auto bg-surface p-gutter-lg">
                    {isBrowseView ? (
                      <div className="flex min-h-0 flex-1 flex-col gap-gutter-md">
                        <div className="flex flex-wrap items-center gap-gutter-md">
                          <label className="flex items-center gap-gutter-xs font-mono text-mono-sm text-outline">
                            CLASSIFICATION
                            <select
                              value={browseState.classification ?? ''}
                              onChange={(e) =>
                                updateBrowseParams({
                                  classification: e.target.value
                                    ? (Number(e.target.value) as ClassificationLevel)
                                    : null,
                                  page: 1,
                                })
                              }
                              className="rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs font-mono text-mono-sm text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              <option value="">Any</option>
                              {[1, 2, 3, 4, 5].map((level) => (
                                <option key={level} value={level}>
                                  LVL {level} · {classificationFor(level).label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="flex min-w-0 flex-1 items-center gap-gutter-xs font-mono text-mono-sm text-outline">
                            OWNER
                            <input
                              type="text"
                              value={ownerDraft}
                              onChange={(e) => setOwnerDraft(e.target.value)}
                              placeholder="exact username"
                              className="w-full rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs font-mono text-mono-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            />
                          </label>
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          {vaultQuery.isPending &&
                            [0, 1, 2, 3, 4].map((i) => (
                              <Skeleton key={i} className="h-12 w-full" />
                            ))}
                          {vaultQuery.isError && (
                            <ErrorBanner
                              description="The vault list could not be loaded."
                              action={
                                <button
                                  type="button"
                                  onClick={() => void vaultQuery.refetch()}
                                  className="shrink-0 rounded-sm border border-outline-variant bg-surface-container-high px-gutter-sm py-1 font-label text-label-md text-on-surface hover:bg-surface-container-highest"
                                >
                                  Retry
                                </button>
                              }
                            />
                          )}
                          {vaultQuery.data && browseRows.length === 0 && (
                            <div className="flex flex-col items-start gap-gutter-sm py-gutter-lg">
                              <p className="text-body-md text-outline">
                                {vaultQuery.data.total === 0 &&
                                browseState.classification === null &&
                                !browseState.owner
                                  ? 'Your vault is empty. Upload your first document.'
                                  : vaultQuery.data.documents.length > 0 && query
                                    ? 'No titles match your search.'
                                    : 'No documents match.'}
                              </p>
                              {(browseState.classification !== null || browseState.owner) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateBrowseParams({
                                      classification: null,
                                      owner: '',
                                      page: 1,
                                    })
                                  }
                                  className="rounded-sm border border-outline-variant bg-surface-container-high px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface hover:bg-surface-container-highest"
                                >
                                  Clear filters
                                </button>
                              )}
                            </div>
                          )}
                          {browseRows.map((row) => {
                            const selected = selectedId === row.id
                            const info = classificationFor(row.classification)
                            const folderName = row.folder_id
                              ? (folderNames.get(row.folder_id) ?? 'Unfiled')
                              : 'Unfiled'
                            const accessBadge = (
                              <span
                                className={cn(
                                  'inline-flex items-center rounded-sm border px-gutter-sm py-0.5 font-mono text-mono-sm',
                                  row.access === 'shared'
                                    ? 'border-primary/40 bg-primary-container text-on-primary-container'
                                    : 'border-outline-variant bg-surface-container-high text-on-surface-variant',
                                )}
                              >
                                {accessLabel(row.access)}
                              </span>
                            )
                            return (
                              <button
                                key={row.id}
                                type="button"
                                onClick={() => selectDoc(row.id)}
                                title={row.title}
                                className={cn(
                                  'group flex w-full items-center justify-between gap-gutter-md rounded-sm border px-gutter-md py-gutter-sm text-left transition-colors duration-100',
                                  selected
                                    ? 'border-primary bg-surface-container-high'
                                    : 'border-outline-variant bg-surface-container hover:border-primary',
                                )}
                              >
                                <div className="flex min-w-0 items-center gap-gutter-md">
                                  <FileText
                                    className="h-5 w-5 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-gutter-sm">
                                      <span className="truncate font-body text-body-md text-on-surface">
                                        {row.title}
                                      </span>
                                      <span
                                        className={cn(
                                          'inline-flex shrink-0 items-center rounded-sm border px-gutter-sm py-0.5 font-mono text-mono-sm',
                                          info.classes,
                                        )}
                                      >
                                        {info.label}
                                      </span>
                                    </div>
                                    <span className="block truncate font-mono text-mono-sm text-outline">
                                      {row.is_owner ? 'You' : row.owner_username} · {folderName} ·{' '}
                                      {formatVaultTimestamp(row.updated_at)}
                                    </span>
                                  </div>
                                </div>
                                {row.access === 'shared' ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="flex shrink-0 items-center gap-1">
                                        {accessBadge}
                                        <Info
                                          className="h-3 w-3 text-on-surface-variant"
                                          aria-hidden="true"
                                        />
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      Shared with you by {row.owner_username}; readable regardless
                                      of your clearance.
                                    </TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <span className="flex shrink-0 items-center gap-1">
                                    {accessBadge}
                                  </span>
                                )}
                              </button>
                            )
                          })}
                        </div>

                        {vaultQuery.data && (
                          <div className="mt-auto flex flex-wrap items-center justify-between gap-gutter-md border-t border-outline-variant pt-gutter-md">
                            <span className="font-mono text-mono-sm tabular-nums text-outline">
                              {vaultQuery.data.total === 0
                                ? 'Showing 0–0 of 0'
                                : `Showing ${vaultQuery.data.offset + 1}–${Math.min(
                                    vaultQuery.data.offset + vaultQuery.data.limit,
                                    vaultQuery.data.total,
                                  )} of ${vaultQuery.data.total}`}
                            </span>
                            <div className="flex items-center gap-gutter-sm">
                              <label className="flex items-center gap-gutter-xs font-mono text-mono-sm text-outline">
                                ROWS
                                <select
                                  value={browseState.size}
                                  onChange={(e) =>
                                    updateBrowseParams({
                                      size: Number(e.target.value) as VaultBrowseState['size'],
                                      page: 1,
                                    })
                                  }
                                  className="rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs font-mono text-mono-sm text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                  {VAULT_PAGE_SIZES.map((size) => (
                                    <option key={size} value={size}>
                                      {size}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <button
                                type="button"
                                disabled={browseState.page <= 1}
                                onClick={() => updateBrowseParams({ page: browseState.page - 1 })}
                                className="rounded-sm border border-outline-variant bg-surface-container-high px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface hover:bg-surface-container-highest disabled:opacity-50"
                              >
                                Prev
                              </button>
                              <button
                                type="button"
                                disabled={
                                  vaultQuery.data.offset + vaultQuery.data.limit >=
                                  vaultQuery.data.total
                                }
                                onClick={() => updateBrowseParams({ page: browseState.page + 1 })}
                                className="rounded-sm border border-outline-variant bg-surface-container-high px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface hover:bg-surface-container-highest disabled:opacity-50"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-gutter-xs">
                        {activeList.length === 0 && (
                          <p className="text-body-md text-outline">
                            {inTrashView
                              ? 'Trash Bin is empty for your clearance level.'
                              : 'No accessible documents in this view.'}
                          </p>
                        )}
                        {inTrashView
                          ? activeList.map((t) => {
                              const item = t as TrashItem
                              const selected = selectedId === item.id
                              return (
                                <div
                                  key={item.id}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => selectDoc(item.id)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault()
                                      selectDoc(item.id)
                                    }
                                  }}
                                  className={cn(
                                    'flex cursor-pointer items-center justify-between gap-gutter-md rounded-sm border px-gutter-md py-gutter-sm',
                                    selected
                                      ? 'border-tertiary bg-surface-container-high'
                                      : 'border-outline-variant bg-surface-container hover:border-tertiary',
                                  )}
                                >
                                  <div className="flex min-w-0 items-center gap-gutter-md">
                                    <FileText
                                      className="h-5 w-5 shrink-0 text-tertiary"
                                      aria-hidden="true"
                                    />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-gutter-sm">
                                        <h3 className="truncate font-title text-title-md text-on-surface">
                                          {item.name}
                                        </h3>
                                        <LevelBadge level={item.level} />
                                      </div>
                                      <p className="font-mono text-mono-sm text-outline">
                                        Deleted {item.deletedAt}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-gutter-sm">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        restoreFromTrash(item.id)
                                      }}
                                      className="inline-flex items-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-high px-gutter-sm py-gutter-xs text-on-surface hover:border-primary"
                                    >
                                      <Undo2 className="h-3 w-3" aria-hidden="true" />
                                      <span className="font-label text-label-md">Restore</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        requestPurge(item.id)
                                      }}
                                      className="inline-flex items-center gap-gutter-xs rounded-sm border border-tertiary-container bg-tertiary-container px-gutter-sm py-gutter-xs text-on-tertiary-container"
                                    >
                                      <Eraser className="h-3 w-3" aria-hidden="true" />
                                      <span className="font-label text-label-md">
                                        Purge Permanently
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              )
                            })
                          : activeList.map((d) => {
                              const doc = d as VaultDocument
                              const selected = selectedId === doc.id
                              return (
                                <button
                                  key={doc.id}
                                  type="button"
                                  onClick={() => selectDoc(doc.id)}
                                  title={doc.name}
                                  className={cn(
                                    'group flex w-full items-center justify-between gap-gutter-md rounded-sm border px-gutter-md py-gutter-sm text-left transition-colors duration-100',
                                    selected
                                      ? 'border-primary bg-surface-container-high'
                                      : 'border-outline-variant bg-surface-container hover:border-primary',
                                  )}
                                >
                                  <div className="flex min-w-0 items-center gap-gutter-md">
                                    <FileText
                                      className="h-5 w-5 shrink-0 text-primary"
                                      aria-hidden="true"
                                    />
                                    <div className="min-w-0">
                                      <span className="block truncate font-body text-body-md text-on-surface">
                                        {doc.name}
                                      </span>
                                      <span className="block font-mono text-mono-sm text-outline">
                                        {doc.owner} · {doc.size}
                                      </span>
                                    </div>
                                  </div>
                                  <LevelBadge level={doc.level} />
                                </button>
                              )
                            })}
                      </div>
                    )}
                  </main>

                  {/* Right Pane: Dossier & Redaction Inspector */}
                  <aside className="flex flex-col justify-between gap-gutter-lg overflow-y-auto border-l border-outline-variant bg-surface-container-low p-gutter-lg">
                    <div className="flex flex-col gap-gutter-lg">{renderInspector()}</div>
                    <div
                      className={cn(
                        'border-t border-outline-variant pt-gutter-md',
                        inTrashView && 'flex items-center justify-between gap-gutter-sm',
                      )}
                    >
                      {renderInspectorFooter()}
                    </div>
                  </aside>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Bottom OS Dock / Taskbar */}
        <footer className="flex h-11 shrink-0 items-center justify-between gap-gutter-md border-t border-outline-variant bg-surface-container-lowest px-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            {!documentMode && (
              <>
                <button
                  type="button"
                  onClick={() => setModal('create')}
                  className="inline-flex items-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs text-on-surface hover:border-primary"
                >
                  <NotebookPen className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="font-mono text-mono-sm">New Doc</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModal('upload')}
                  className="inline-flex items-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs text-on-surface hover:border-primary"
                >
                  <FileUp className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="font-mono text-mono-sm">Upload</span>
                </button>
              </>
            )}
            {windowState === 'minimized' && dockView && (
              <button
                type="button"
                onClick={restoreWindow}
                className="inline-flex items-center gap-gutter-xs rounded-sm border border-primary/50 bg-primary-container/40 px-gutter-sm py-gutter-xs text-on-surface hover:bg-primary-container"
              >
                <dockView.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="font-mono text-mono-sm">{dockView.label}</span>
              </button>
            )}
          </div>
          <span className="font-mono text-mono-sm tabular-nums text-outline">
            AUDIT: ON · 2026-12-19 17:51 UTC
          </span>
        </footer>

        {/* Create Document Modal */}
        <ExplorerDialog
          open={modal === 'create'}
          onOpenChange={(open) => setModal(open ? 'create' : null)}
          title="Create & Upload Document"
          description="Author text content and ingest it directly into your encrypted vault."
          wide
          footer={
            <>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-sm bg-surface-container-high px-gutter-lg py-gutter-sm text-on-surface border border-outline-variant"
              >
                <span className="font-label text-label-lg">Cancel</span>
              </button>
              <button
                type="submit"
                form="create-doc-form"
                className="rounded-sm bg-primary-container px-gutter-lg py-gutter-sm text-on-primary-container border border-primary/50"
              >
                <span className="font-label text-label-lg">Upload Document</span>
              </button>
            </>
          }
        >
          <form
            id="create-doc-form"
            onSubmit={submitCreateDoc}
            className="flex flex-col gap-gutter-md"
          >
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Document Filename</span>
              <input
                type="text"
                required
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="e.g. Intercept_Summary_09.txt"
                className="w-full rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface">
                  Assigned Classification
                </span>
                <LevelBadge level={clearance} />
              </div>
              <p className="font-body text-body-sm text-outline">
                Automatically set to your clearance ({currentClearanceLabel}).
              </p>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Document Content</span>
              <textarea
                rows={4}
                required
                value={createBody}
                onChange={(e) => setCreateBody(e.target.value)}
                placeholder="Enter operational briefing or intelligence notes..."
                className="w-full rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
          </form>
        </ExplorerDialog>

        {/* Upload Document Modal */}
        <ExplorerDialog
          open={modal === 'upload'}
          onOpenChange={(open) => setModal(open ? 'upload' : null)}
          title="Upload Document"
          description="Encrypt and ingest an external file into your vault."
          wide
          footer={
            <>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-sm bg-surface-container-high px-gutter-lg py-gutter-sm text-on-surface border border-outline-variant"
              >
                <span className="font-label text-label-lg">Cancel</span>
              </button>
              <button
                type="submit"
                form="upload-doc-form"
                className="rounded-sm bg-primary-container px-gutter-lg py-gutter-sm text-on-primary-container border border-primary/50"
              >
                <span className="font-label text-label-lg">Encrypt & Upload</span>
              </button>
            </>
          }
        >
          <form
            id="upload-doc-form"
            onSubmit={submitUploadDoc}
            className="flex flex-col gap-gutter-md"
          >
            <label className="flex cursor-pointer flex-col items-center justify-center gap-gutter-sm rounded-sm border border-dashed border-primary bg-surface-container-lowest p-gutter-xl hover:bg-surface-container-low">
              <Upload className="h-6 w-6 text-primary" aria-hidden="true" />
              <span className="font-body text-body-sm text-on-surface">
                {uploadFile
                  ? `${uploadFile.name} (${Math.max(1, Math.round(uploadFile.size / 1024))} KB)`
                  : 'Select file to encrypt & upload'}
              </span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <div className="flex flex-col gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface">
                  Assigned Classification
                </span>
                <LevelBadge level={clearance} />
              </div>
              <p className="font-body text-body-sm text-outline">
                Automatically set to your clearance ({currentClearanceLabel}).
              </p>
            </div>
          </form>
        </ExplorerDialog>

        {/* Purge Confirmation Alert Modal */}
        <DialogPrimitive.Root
          open={modal === 'purge'}
          onOpenChange={(open) => {
            if (!open) {
              setModal(null)
              setPendingPurgeId(null)
            }
          }}
        >
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-scrim/70 animate-fade-in" />
            <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-sm border border-tertiary-container bg-surface-container p-0 text-on-surface data-[state=open]:animate-modal-in data-[state=closed]:animate-modal-out">
              <div className="border-b border-outline-variant bg-surface-container-low p-gutter-lg">
                <DialogPrimitive.Title className="font-headline text-title-lg text-tertiary">
                  Purge Permanently?
                </DialogPrimitive.Title>
              </div>
              <div className="p-gutter-lg">
                <DialogPrimitive.Description className="font-body text-body-md text-on-surface-variant">
                  Purge permanently — cannot be undone, recorded in audit log.
                </DialogPrimitive.Description>
              </div>
              <div className="flex items-center justify-end gap-gutter-sm border-t border-outline-variant bg-surface-container-low p-gutter-lg">
                <button
                  type="button"
                  onClick={() => {
                    setModal(null)
                    setPendingPurgeId(null)
                  }}
                  className="rounded-sm bg-surface-container-high px-gutter-lg py-gutter-sm text-on-surface border border-outline-variant"
                >
                  <span className="font-label text-label-lg">Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={confirmPurge}
                  className="rounded-sm bg-tertiary-container px-gutter-lg py-gutter-sm text-on-tertiary-container border border-tertiary-container"
                >
                  <span className="font-label text-label-lg">Purge Permanently</span>
                </button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </div>
    </TooltipProvider>
  )
}
