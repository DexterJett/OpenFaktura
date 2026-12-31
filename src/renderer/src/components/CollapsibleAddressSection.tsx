import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, MapPin } from 'lucide-react'
import {
  buildAddressSummary,
  shouldCollapseAddressAfterCustomerSelect,
  shouldStartAddressExpanded,
  type DocumentAddressFields
} from '@shared/ui/addressSummary'
import { useI18n } from '../i18n/I18nProvider'

export function CollapsibleAddressSection({
  resetKey,
  customerId,
  address,
  includeBilling = true,
  children
}: {
  resetKey: string | number
  customerId: number
  address: DocumentAddressFields
  includeBilling?: boolean
  children: ReactNode
}) {
  const { t } = useI18n()
  const panelId = useId()
  const summary = buildAddressSummary(address, { includeBilling })
  const [expanded, setExpanded] = useState(() => shouldStartAddressExpanded(address, { includeBilling }))
  const addressRef = useRef(address)
  const previousRef = useRef({ resetKey, customerId, ready: false })
  addressRef.current = address

  useEffect(() => {
    const previous = previousRef.current
    const resetChanged = !previous.ready || previous.resetKey !== resetKey
    const customerChanged = previous.ready && previous.customerId !== customerId
    previousRef.current = { resetKey, customerId, ready: true }

    if (resetChanged) {
      setExpanded(shouldStartAddressExpanded(addressRef.current, { includeBilling }))
      return
    }

    if (!customerChanged) {
      return
    }

    if (shouldCollapseAddressAfterCustomerSelect(customerId, addressRef.current, { includeBilling })) {
      setExpanded(false)
      return
    }

    if (customerId === 0) {
      setExpanded(shouldStartAddressExpanded(addressRef.current, { includeBilling }))
    }
  }, [resetKey, customerId, includeBilling])

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-paper/60">
      <button
        type="button"
        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition duration-150 hover:bg-control/80"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((current) => !current)}
      >
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
          <MapPin className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">{t('common.address')}</span>
          <span className={`mt-0.5 block truncate text-sm ${summary.empty ? 'text-muted' : 'text-ink'}`}>
            {summary.text}
          </span>
        </span>
        <ChevronDown
          className={`address-chevron h-4 w-4 shrink-0 text-muted ${expanded ? 'rotate-180' : ''}`}
          strokeWidth={1.8}
        />
      </button>
      <div id={panelId} className="address-collapse" data-open={expanded ? 'true' : 'false'} inert={!expanded}>
        <div className="address-collapse-inner">
          <div className="space-y-5 border-t border-line px-3.5 py-4">{children}</div>
        </div>
      </div>
    </section>
  )
}
