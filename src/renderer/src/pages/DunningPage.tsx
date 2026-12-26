import { useEffect, useMemo, useState } from 'react'
import { FileDown, TriangleAlert } from 'lucide-react'
import { formatDateDe } from '@shared/domain/dates'
import { dunningLevelLabel } from '@shared/domain/dunning'
import { formatMoney } from '@shared/domain/money'
import {
  DUNNING_LEVEL_LABELS,
  type AppSettings,
  type DunningCandidate,
  type DunningNotice,
  type QrBillReadiness
} from '@shared/types'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'

export function DunningPage({ settings }: { settings: AppSettings }) {
  const [candidates, setCandidates] = useState<DunningCandidate[]>([])
  const [history, setHistory] = useState<DunningNotice[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [feeAmount, setFeeAmount] = useState(0)
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')
  const [qrStatus, setQrStatus] = useState<QrBillReadiness | null>(null)
  const [error, setError] = useState('')
  const toast = useToast()

  const selected = useMemo(
    () => candidates.find((candidate) => candidate.invoiceId === selectedId) ?? null,
    [candidates, selectedId]
  )

  async function load(): Promise<void> {
    const [rows, qr] = await Promise.all([
      window.openfaktura.dunning.candidates(),
      window.openfaktura.invoices.qrBillStatus()
    ])
    setCandidates(rows)
    setQrStatus(qr)
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(errorMessage(err)))
  }, [])

  async function selectCandidate(candidate: DunningCandidate): Promise<void> {
    setSelectedId(candidate.invoiceId)
    setNotes('')
    setError('')
    try {
      const [preview, notices] = await Promise.all([
        candidate.nextLevel ? window.openfaktura.dunning.preview(candidate.invoiceId) : Promise.resolve(null),
        window.openfaktura.dunning.history(candidate.invoiceId)
      ])
      setHistory(notices)
      if (preview) {
        setFeeAmount(preview.feeAmount)
        setDueDate(preview.dueDate)
      } else {
        setFeeAmount(0)
        setDueDate('')
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function issueNotice(): Promise<void> {
    if (!selected) {
      return
    }
    try {
      const created = await window.openfaktura.dunning.create({
        invoiceId: selected.invoiceId,
        feeAmount,
        dueDate,
        notes
      })
      toast.success(`${dunningLevelLabel(created.level)} zu ${created.invoiceNumber} wurde erstellt.`)
      await load()
      const refreshed = (await window.openfaktura.dunning.candidates()).find(
        (candidate) => candidate.invoiceId === selected.invoiceId
      )
      if (refreshed) {
        await selectCandidate(refreshed)
      } else {
        setSelectedId(null)
        setHistory(await window.openfaktura.dunning.history(selected.invoiceId))
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function exportPdf(noticeId: number): Promise<void> {
    try {
      const result = await window.openfaktura.dunning.exportPdf(noticeId)
      if (!result.canceled) {
        toast.success(`PDF gespeichert: ${result.filePath}`)
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Mahnwesen"
        subtitle="Überfällige Rechnungen prüfen, die nächste Mahnstufe auslösen und als PDF speichern."
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {qrStatus?.enabled && !qrStatus.ready ? <Banner tone="info">{qrStatus.message}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <h2 className="mb-3 text-sm font-semibold">Überfällige Rechnungen</h2>
          <div className="space-y-2">
            {candidates.length === 0 ? (
              <EmptyState
                icon={<TriangleAlert className="h-5 w-5" strokeWidth={1.8} />}
                title="Keine überfälligen Rechnungen"
                text="Sobald eine offene Rechnung das Fälligkeitsdatum überschreitet, erscheint sie hier."
              />
            ) : (
              candidates.map((candidate) => (
                <ListRow
                  key={candidate.invoiceId}
                  selected={selected?.invoiceId === candidate.invoiceId}
                  onClick={() => void selectCandidate(candidate)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{candidate.billingName || candidate.customerName}</p>
                    <span className="text-xs text-muted">{candidate.invoiceNumber}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge status="overdue" label="Überfällig" />
                    <p className="text-sm text-muted">
                      {candidate.daysOverdue} Tage · {dunningLevelLabel(candidate.currentLevel)} ·{' '}
                      {formatMoney(candidate.openAmount, candidate.currency)}
                      {candidate.lastNoticeDate ? ` · letzte Mahnung ${formatDateDe(candidate.lastNoticeDate)}` : ''}
                    </p>
                  </div>
                </ListRow>
              ))
            )}
          </div>
        </Card>
        <Card>
          {!selected ? (
            <EmptyState
              icon={<TriangleAlert className="h-5 w-5" strokeWidth={1.8} />}
              title="Keine Rechnung ausgewählt"
              text="Wählen Sie links eine überfällige Rechnung, um die nächste Mahnstufe auszulösen."
            />
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-sm text-muted">
                  {selected.invoiceNumber} · fällig am {formatDateDe(selected.dueDate)} · {selected.daysOverdue} Tage
                  überfällig
                </p>
                <p className="mt-1 text-lg font-semibold">
                  {selected.billingName || selected.customerName} · {formatMoney(selected.openAmount, selected.currency)}
                </p>
              </div>
              {selected.nextLevel ? (
                <div className="space-y-3">
                  <p className="text-sm">
                    Nächste Stufe: <span className="font-medium">{DUNNING_LEVEL_LABELS[selected.nextLevel]}</span>
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Mahngebühr">
                      <Input
                        type="number"
                        step="0.05"
                        value={feeAmount}
                        onChange={(event) => setFeeAmount(Number(event.target.value))}
                      />
                    </Field>
                    <Field label="Neue Zahlungsfrist">
                      <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                    </Field>
                  </div>
                  <Field label="Hinweis auf der Mahnung">
                    <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
                  </Field>
                  <Button onClick={() => void issueNotice()}>
                    {DUNNING_LEVEL_LABELS[selected.nextLevel]} erstellen
                  </Button>
                </div>
              ) : (
                <Banner tone="info">Die höchste Mahnstufe ist für diese Rechnung bereits erreicht.</Banner>
              )}
              <div>
                <h2 className="mb-3 text-sm font-semibold">Bisherige Mahnungen</h2>
                {history.length === 0 ? (
                  <p className="text-sm text-muted">Für diese Rechnung wurde noch keine Mahnung erstellt.</p>
                ) : (
                  <div className="space-y-2">
                    {history.map((entry) => (
                      <div key={entry.id} className="rounded-xl border border-line px-3 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-medium">{dunningLevelLabel(entry.level)}</p>
                          <span className="text-xs text-muted">{formatDateDe(entry.noticeDate)}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted">
                          Frist {formatDateDe(entry.dueDate)} · Gebühr {formatMoney(entry.feeAmount, selected.currency)} ·
                          Total {formatMoney(entry.totalDue, selected.currency)}
                        </p>
                        <div className="mt-2">
                          <Button type="button" variant="secondary" onClick={() => void exportPdf(entry.id)}>
                            <FileDown className="h-4 w-4" strokeWidth={1.8} />
                            PDF exportieren
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
      {settings.features.qr_bill ? (
        <p className="mt-4 text-xs text-muted">
          Ist die QR-Rechnung aktiv und sind die Gläubigerdaten vollständig, enthält das Mahn-PDF den SIX-Zahlteil.
        </p>
      ) : null}
    </div>
  )
}
