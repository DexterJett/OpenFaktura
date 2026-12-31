import { useEffect, useMemo, useState } from 'react'
import { FileDown, TriangleAlert } from 'lucide-react'
import { formatDate } from '@shared/domain/dates'
import { dunningLevelLabel } from '@shared/domain/dunning'
import { formatMoney } from '@shared/domain/money'
import {
  type AppSettings,
  type DunningCandidate,
  type DunningNotice,
  type QrBillReadiness
} from '@shared/types'
import { StatusBadge } from '../components/StatusBadge'
import { Banner, Button, Card, EmptyState, Field, Input, ListRow, PageHeader, Textarea } from '../components/ui'
import { useToast } from '../components/ToastProvider'
import { errorMessage } from '../lib/errors'
import { useI18n } from '../i18n/I18nProvider'

export function DunningPage({ settings }: { settings: AppSettings }) {
  const { t, locale } = useI18n()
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
      toast.success(t('dunning.created', { level: dunningLevelLabel(created.level), number: created.invoiceNumber }))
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
        toast.success(t('common.pdfSaved', { path: result.filePath ?? '' }))
      }
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title={t('dunning.title')}
        subtitle={t('dunning.subtitle')}
      />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {qrStatus?.enabled && !qrStatus.ready ? <Banner tone="info">{qrStatus.message}</Banner> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <h2 className="mb-3 text-sm font-semibold">{t('dunning.overdueInvoices')}</h2>
          <div className="space-y-2">
            {candidates.length === 0 ? (
              <EmptyState
                icon={<TriangleAlert className="h-5 w-5" strokeWidth={1.8} />}
                title={t('dunning.emptyTitle')}
                text={t('dunning.emptyText')}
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
                    <StatusBadge status="overdue" label={t('labels.invoiceStatus.overdue')} />
                    <p className="text-sm text-muted">
                      {t('dunning.daysOverdue', { count: candidate.daysOverdue })} · {dunningLevelLabel(candidate.currentLevel)} ·{' '}
                      {formatMoney(candidate.openAmount, candidate.currency)}
                      {candidate.lastNoticeDate ? ` · ${t('dunning.lastNotice', { date: formatDate(candidate.lastNoticeDate, locale) })}` : ''}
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
              title={t('dunning.noneSelectedTitle')}
              text={t('dunning.noneSelectedText')}
            />
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-sm text-muted">
                  {t('dunning.dueOn', { number: selected.invoiceNumber, date: formatDate(selected.dueDate, locale), days: selected.daysOverdue })}
                </p>
                <p className="mt-1 text-lg font-semibold">
                  {selected.billingName || selected.customerName} · {formatMoney(selected.openAmount, selected.currency)}
                </p>
              </div>
              {selected.nextLevel ? (
                <div className="space-y-3">
                  <p className="text-sm">
                    {t('dunning.nextLevel')} <span className="font-medium">{t(`labels.dunningLevel.${selected.nextLevel}`)}</span>
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label={t('dunning.fee')}>
                      <Input
                        type="number"
                        step="0.05"
                        value={feeAmount}
                        onChange={(event) => setFeeAmount(Number(event.target.value))}
                      />
                    </Field>
                    <Field label={t('dunning.newDueDate')}>
                      <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                    </Field>
                  </div>
                  <Field label={t('dunning.noticeHint')}>
                    <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
                  </Field>
                  <Button onClick={() => void issueNotice()}>
                    {t('dunning.createLevel', { level: t(`labels.dunningLevel.${selected.nextLevel}`) })}
                  </Button>
                </div>
              ) : (
                <Banner tone="info">{t('dunning.maxLevelReached')}</Banner>
              )}
              <div>
                <h2 className="mb-3 text-sm font-semibold">{t('dunning.previousNotices')}</h2>
                {history.length === 0 ? (
                  <p className="text-sm text-muted">{t('dunning.noNotices')}</p>
                ) : (
                  <div className="space-y-2">
                    {history.map((entry) => (
                      <div key={entry.id} className="rounded-xl border border-line px-3 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-medium">{dunningLevelLabel(entry.level)}</p>
                          <span className="text-xs text-muted">{formatDate(entry.noticeDate, locale)}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted">
                          {t('dunning.historyLine', { due: formatDate(entry.dueDate, locale), fee: formatMoney(entry.feeAmount, selected.currency), total: formatMoney(entry.totalDue, selected.currency) })}
                        </p>
                        <div className="mt-2">
                          <Button type="button" variant="secondary" onClick={() => void exportPdf(entry.id)}>
                            <FileDown className="h-4 w-4" strokeWidth={1.8} />
                            {t('common.exportPdf')}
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
          {t('dunning.qrHint')}
        </p>
      ) : null}
    </div>
  )
}
