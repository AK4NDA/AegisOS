import { Download, MoreHorizontal, Share2 } from 'lucide-react'
import { useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ClassificationStamp,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorBanner,
  FormField,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  ToastProvider,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useToast,
} from '../components/ui'
import { strings } from '../strings'
import { cn } from '../lib/utils'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-gutter-md">
      <h2 className="border-b border-outline-variant pb-gutter-sm font-headline text-headline-md">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Swatch({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex items-center gap-gutter-sm">
      <span
        className="h-6 w-6 rounded-sm border border-outline-variant"
        style={{ background: value }}
      />
      <span className="font-mono text-mono-sm text-on-surface-variant">{name}</span>
    </div>
  )
}

const SURFACE_TOKENS = [
  ['surface-container-lowest', '#0B0F0D'],
  ['surface-container-low', '#141A17'],
  ['surface-container', '#18201C'],
  ['surface-container-high', '#1F2924'],
  ['surface-container-highest', '#27332D'],
] as const

const STATUS_TOKENS = [
  ['primary', '#6BA888'],
  ['success', '#10B981'],
  ['warning', '#F59E0B'],
  ['error / tertiary-container', '#D52022'],
] as const

function ToastDemo() {
  const { toast } = useToast()
  return (
    <div className="flex flex-wrap gap-gutter-sm">
      <Button
        size="sm"
        tone="secondary"
        onClick={() => toast({ title: 'Session verified', tone: 'success' })}
      >
        Success toast
      </Button>
      <Button
        size="sm"
        tone="secondary"
        onClick={() =>
          toast({
            title: 'Download blocked',
            description: 'Step up authentication required for SECRET documents.',
            tone: 'warning',
          })
        }
      >
        Warning toast
      </Button>
      <Button
        size="sm"
        tone="secondary"
        onClick={() => toast({ title: 'Integrity check failed', tone: 'error' })}
      >
        Error toast
      </Button>
    </div>
  )
}

export function Gallery() {
  const [light, setLight] = useState(false)
  const [checked, setChecked] = useState(false)

  return (
    <ToastProvider>
      <TooltipProvider delayDuration={200}>
        <div className="min-h-screen bg-background text-on-surface">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-outline-variant bg-surface-container-lowest/85 px-page-margin py-gutter-md backdrop-blur-md">
            <div className="flex items-center gap-gutter-md">
              <span className="font-headline text-title-lg text-primary">AEGISOS</span>
              <span className="font-mono text-mono-sm text-outline">// design system</span>
            </div>
            <Button
              size="sm"
              tone="secondary"
              onClick={() => {
                const next = !light
                setLight(next)
                document.documentElement.classList.toggle('light', next)
              }}
            >
              {light ? 'Dark theme' : 'Light theme'}
            </Button>
          </header>

          <main className="mx-auto flex max-w-5xl flex-col gap-section px-page-margin py-section">
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-display-lg-mobile text-on-surface">
                {strings['gallery.title']}
              </h1>
              <p className="text-body-md text-on-surface-variant">{strings['gallery.subtitle']}</p>
            </div>

            <Section title="Classification">
              <div className="flex flex-wrap items-center gap-gutter-md">
                {[1, 2, 3, 4, 5].map((level) => (
                  <ClassificationStamp key={level} level={level} />
                ))}
                <ClassificationStamp level={99} />
              </div>
              <div className="flex flex-wrap gap-gutter-sm">
                <Badge tone="neutral">Neutral</Badge>
                <Badge tone="success">Verified</Badge>
                <Badge tone="warning">Warning</Badge>
                <Badge tone="error">Denied</Badge>
                <Badge size="sm" tone="success">
                  Small
                </Badge>
              </div>
            </Section>

            <Section title="Color tokens">
              <div className="grid grid-cols-2 gap-gutter-md sm:grid-cols-3">
                {SURFACE_TOKENS.map(([name]) => (
                  <Swatch key={name} name={name} value={`var(--color-${name})`} />
                ))}
                {STATUS_TOKENS.map(([name, hex]) => (
                  <Swatch key={name} name={name} value={hex} />
                ))}
              </div>
              <div className="flex flex-wrap gap-gutter-md">
                {[1, 2, 3, 4, 5].map((level) => (
                  <div key={level} className="flex items-center gap-2">
                    <span
                      className="h-4 w-4 rounded-sm border border-outline-variant"
                      style={{ background: `var(--level-${level})` }}
                    />
                    <span className="font-mono text-mono-sm text-on-surface-variant">
                      level-{level}
                    </span>
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Typography">
              <div className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container p-gutter-lg">
                <p className="font-display text-display-lg text-on-surface">Display Large 36</p>
                <p className="font-headline text-headline-lg text-on-surface">Headline Large 24</p>
                <p className="font-headline text-headline-md text-on-surface">Headline Medium 20</p>
                <p className="font-title text-title-lg text-on-surface">Title Large 16</p>
                <p className="font-label text-title-md text-on-surface">Title Medium 14</p>
                <p className="font-body text-body-md text-on-surface">
                  Body Medium 14. The quick brown fox jumps over the lazy dog.
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Body Small 12. Secondary copy and metadata.
                </p>
                <p className="font-label text-label-lg text-on-surface">Label Large 13</p>
                <p className="font-mono text-mono-md text-on-surface">
                  2026-12-29 14:22 UTC · 2.4 MB · a1b2c3d4
                </p>
                <p className="font-mono text-mono-sm text-outline">mono-sm metadata</p>
              </div>
            </Section>

            <Section title="Spacing and radius">
              <div className="flex flex-col gap-2">
                {(
                  [
                    'gutter-xs',
                    'gutter-sm',
                    'gutter-md',
                    'gutter-lg',
                    'gutter-xl',
                    'section',
                  ] as const
                ).map((token) => (
                  <div key={token} className="flex items-center gap-gutter-md">
                    <span className="w-24 font-mono text-mono-sm text-on-surface-variant">
                      {token}
                    </span>
                    <div className="h-3 bg-primary" style={{ width: `var(--spacing-${token})` }} />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-gutter-md">
                {(['sm', 'md', 'lg', 'full'] as const).map((r) => (
                  <div
                    key={r}
                    className="flex h-10 w-10 items-center justify-center border border-outline-variant bg-surface-container font-mono text-mono-sm text-on-surface-variant"
                    style={{ borderRadius: `var(--radius-${r})` }}
                  >
                    {r}
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Buttons">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <Button>Primary</Button>
                <Button tone="secondary">Secondary</Button>
                <Button tone="ghost">Ghost</Button>
                <Button tone="destructive">Destructive</Button>
                <Button size="sm">Small</Button>
                <Button size="lg">Large</Button>
                <Button disabled>Disabled</Button>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <IconButton aria-label="Download" tone="primary">
                  <Download className="h-4 w-4" aria-hidden="true" />
                </IconButton>
                <IconButton aria-label="Share" tone="secondary">
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                </IconButton>
                <IconButton aria-label="More actions" tone="ghost">
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </div>
            </Section>

            <Section title="Form controls">
              <Card className="max-w-md p-gutter-lg">
                <form className="flex flex-col gap-gutter-md" onSubmit={(e) => e.preventDefault()}>
                  <FormField
                    label="Document title"
                    htmlFor="doc-title"
                    required
                    hint="Shown to every cleared reader."
                  >
                    <Input id="doc-title" placeholder="Quarterly assessment" />
                  </FormField>
                  <FormField label="Classification" htmlFor="doc-class">
                    <Select>
                      <SelectTrigger id="doc-class">
                        <SelectValue placeholder="Select level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">UNCLASSIFIED</SelectItem>
                        <SelectItem value="2">RESTRICTED</SelectItem>
                        <SelectItem value="3">CONFIDENTIAL</SelectItem>
                        <SelectItem value="4">SECRET</SelectItem>
                        <SelectItem value="5">TOP SECRET</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField label="Summary" htmlFor="doc-summary">
                    <Textarea id="doc-summary" placeholder="Short operational summary" rows={3} />
                  </FormField>
                  <FormField label="Handle errors" htmlFor="doc-errors">
                    <div className="flex items-center gap-gutter-sm">
                      <Checkbox
                        id="doc-errors"
                        checked={checked}
                        onCheckedChange={(v) => setChecked(v === true)}
                      />
                      <label htmlFor="doc-errors" className="text-body-md text-on-surface">
                        Enable integrity warnings
                      </label>
                    </div>
                  </FormField>
                  <FormField
                    label="Invalid field"
                    htmlFor="doc-invalid"
                    error="A value is required."
                  >
                    <Input id="doc-invalid" aria-invalid="true" />
                  </FormField>
                  <div className="flex justify-end gap-gutter-sm">
                    <Button tone="ghost">Cancel</Button>
                    <Button type="submit">Create Document</Button>
                  </div>
                </form>
              </Card>
            </Section>

            <Section title="Feedback">
              <ErrorBanner />
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
              </div>
              <EmptyState
                title={strings['empty.title']}
                description={strings['empty.description']}
                action={<Button size="sm">Upload Document</Button>}
              />
              <ToastDemo />
            </Section>

            <Section title="Overlays">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <Modal>
                  <ModalTrigger asChild>
                    <Button tone="secondary">Open modal</Button>
                  </ModalTrigger>
                  <ModalContent title="Purge document" description="This action cannot be undone.">
                    <ModalBody>
                      <p className="text-body-md text-on-surface-variant">
                        Purging removes the file and every version permanently. The audit log keeps
                        a record of the action.
                      </p>
                    </ModalBody>
                    <ModalFooter>
                      <Button tone="ghost">Cancel</Button>
                      <Button tone="destructive">Purge Permanently</Button>
                    </ModalFooter>
                  </ModalContent>
                </Modal>
                <Drawer>
                  <DrawerTrigger asChild>
                    <Button tone="secondary">Open drawer</Button>
                  </DrawerTrigger>
                  <DrawerContent
                    title="Dossier inspector"
                    description="Document metadata and actions."
                  >
                    <DrawerBody>
                      <ClassificationStamp level={4} />
                      <p className="text-body-md text-on-surface-variant">
                        Inspector content slides in from the right edge.
                      </p>
                    </DrawerBody>
                  </DrawerContent>
                </Drawer>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button tone="secondary">Open menu</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuLabel>Document</DropdownMenuLabel>
                    <DropdownMenuItem>Download</DropdownMenuItem>
                    <DropdownMenuItem>Share</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-error">Purge</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button tone="secondary">Hover for tooltip</Button>
                  </TooltipTrigger>
                  <TooltipContent>Step up required for SECRET and above</TooltipContent>
                </Tooltip>
              </div>
            </Section>

            <Section title="Tabs and table">
              <Tabs defaultValue="recent">
                <TabsList>
                  <TabsTrigger value="recent">Recent</TabsTrigger>
                  <TabsTrigger value="shared">Shared with me</TabsTrigger>
                  <TabsTrigger value="trash">Trash</TabsTrigger>
                </TabsList>
                <TabsContent value="recent">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Classification</TableHead>
                        <TableHead>Modified</TableHead>
                        <TableHead>Size</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-medium">quarterly-assessment.pdf</TableCell>
                        <TableCell>
                          <ClassificationStamp level={3} size="sm" />
                        </TableCell>
                        <TableCell className="font-mono text-mono-sm">
                          2026-12-29 14:22 UTC
                        </TableCell>
                        <TableCell className="font-mono text-mono-sm">2.4 MB</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">field-notes.md</TableCell>
                        <TableCell>
                          <ClassificationStamp level={1} size="sm" />
                        </TableCell>
                        <TableCell className="font-mono text-mono-sm">
                          2026-12-28 09:10 UTC
                        </TableCell>
                        <TableCell className="font-mono text-mono-sm">840 KB</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">personnel-review.docx</TableCell>
                        <TableCell>
                          <ClassificationStamp level={5} size="sm" />
                        </TableCell>
                        <TableCell className="font-mono text-mono-sm">
                          2026-12-27 18:45 UTC
                        </TableCell>
                        <TableCell className="font-mono text-mono-sm">1.1 MB</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TabsContent>
                <TabsContent value="shared">
                  <EmptyState
                    title="Nothing shared with you"
                    description="Documents shared to your clearance will appear here."
                  />
                </TabsContent>
                <TabsContent value="trash">
                  <EmptyState
                    title="Trash is empty"
                    description="Deleted documents are purged permanently; there is no restore window."
                  />
                </TabsContent>
              </Tabs>
            </Section>

            <Section title="Card">
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                <Card className="p-gutter-lg">
                  <div className={cn('flex flex-col gap-gutter-sm')}>
                    <div className="flex items-center justify-between">
                      <h3 className="font-headline text-title-lg">Document card</h3>
                      <ClassificationStamp level={2} size="sm" />
                    </div>
                    <p className="text-body-md text-on-surface-variant">
                      Cards group related content on surface-container with a hairline border.
                    </p>
                    <div className="flex gap-gutter-sm pt-gutter-xs">
                      <Button size="sm">Open</Button>
                      <Button size="sm" tone="ghost">
                        Details
                      </Button>
                    </div>
                  </div>
                </Card>
                <Card className="border-primary/40 p-gutter-lg">
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between">
                      <h3 className="font-headline text-title-lg">Selected card</h3>
                      <Badge tone="success">Active</Badge>
                    </div>
                    <p className="text-body-md text-on-surface-variant">
                      The primary border marks the active selection state.
                    </p>
                  </div>
                </Card>
              </div>
            </Section>
          </main>
        </div>
      </TooltipProvider>
    </ToastProvider>
  )
}
