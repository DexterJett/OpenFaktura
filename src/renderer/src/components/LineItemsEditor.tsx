import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { formatMoney } from '@shared/domain/money'
import { calculateDocumentTotals, emptyLineItem, lineFromCatalogItem } from '@shared/domain/documents'
import {
  CATALOG_TYPE_LABELS,
  DEFAULT_UNITS,
  type AppSettings,
  type CatalogItem,
  type CurrencyCode,
  type DocumentLineItemInput,
  type VatMode
} from '@shared/types'
import { QuantityInput } from './QuantityInput'
import { Button, Field, Input, Select } from './ui'

export function LineItemsEditor({
  items,
  catalog,
  settings,
  vatMode,
  currency,
  disabled,
  onChange
}: {
  items: DocumentLineItemInput[]
  catalog: CatalogItem[]
  settings: AppSettings
  vatMode: VatMode
  currency: CurrencyCode
  disabled?: boolean
  onChange: (items: DocumentLineItemInput[]) => void
}) {
  const totals = calculateDocumentTotals(items, {
    vatMode,
    currency,
    roundFiveRappen: settings.bank.roundFiveRappen
  })
  const previousTotal = useRef(totals.payable)
  const [pulseTotal, setPulseTotal] = useState(false)

  useEffect(() => {
    if (previousTotal.current === totals.payable) {
      return
    }
    previousTotal.current = totals.payable
    setPulseTotal(true)
    const timer = window.setTimeout(() => setPulseTotal(false), 420)
    return () => window.clearTimeout(timer)
  }, [totals.payable])

  function updateItem(index: number, patch: Partial<DocumentLineItemInput>): void {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)))
  }

  function addCatalogItem(catalogId: string): void {
    const item = catalog.find((entry) => String(entry.id) === catalogId)
    if (!item) {
      return
    }
    onChange([...items, lineFromCatalogItem(item, vatMode)])
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Field label="Aus Katalog übernehmen">
            <Select
              disabled={disabled}
              defaultValue=""
              onChange={(event) => {
                addCatalogItem(event.target.value)
                event.target.value = ''
              }}
            >
              <option value="">Leistung oder Produkt wählen</option>
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {CATALOG_TYPE_LABELS[item.itemType]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          onClick={() => onChange([...items, emptyLineItem(vatMode === 'not_vat_liable' ? 0 : defaultRate(settings))])}
        >
          <Plus className="h-4 w-4" strokeWidth={1.8} />
          Freie Position
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted">Noch keine Positionen. Übernehmen Sie Katalogeinträge oder erfassen Sie freie Zeilen.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={`${item.catalogItemId ?? 'free'}-${index}`} className="line-item-enter rounded-xl border border-line bg-control/40 p-3">
              <div className="grid gap-2 md:grid-cols-12">
                <div className="md:col-span-2">
                  <Field label="Typ">
                    <Select
                      disabled={disabled}
                      value={item.itemType}
                      onChange={(event) =>
                        updateItem(index, { itemType: event.target.value as DocumentLineItemInput['itemType'] })
                      }
                    >
                      <option value="service">Leistung</option>
                      <option value="product">Produkt</option>
                      <option value="text">Freitext</option>
                    </Select>
                  </Field>
                </div>
                <div className="md:col-span-10">
                  <Field label="Bezeichnung">
                    <Input
                      disabled={disabled}
                      value={item.description}
                      onChange={(event) => updateItem(index, { description: event.target.value })}
                    />
                  </Field>
                </div>
                <div className="md:col-span-3">
                  <Field label="Menge">
                    <QuantityInput
                      disabled={disabled}
                      quantity={item.quantity}
                      unit={item.unit}
                      onChange={(quantity) => updateItem(index, { quantity })}
                    />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="Einheit">
                    <Select
                      disabled={disabled}
                      value={DEFAULT_UNITS.includes(item.unit as (typeof DEFAULT_UNITS)[number]) ? item.unit : '__custom'}
                      onChange={(event) => {
                        if (event.target.value === '__custom') {
                          updateItem(index, { unit: '' })
                          return
                        }
                        updateItem(index, { unit: event.target.value })
                      }}
                    >
                      {DEFAULT_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                      <option value="__custom">Eigene</option>
                    </Select>
                  </Field>
                </div>
                {!DEFAULT_UNITS.includes(item.unit as (typeof DEFAULT_UNITS)[number]) ? (
                  <div className="md:col-span-2">
                    <Field label="Eigene Einheit">
                      <Input
                        disabled={disabled}
                        value={item.unit}
                        onChange={(event) => updateItem(index, { unit: event.target.value })}
                      />
                    </Field>
                  </div>
                ) : null}
                <div className="md:col-span-2">
                  <Field label="Preis">
                    <Input
                      disabled={disabled}
                      type="number"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(event) => updateItem(index, { unitPrice: Number(event.target.value) })}
                    />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="MWST">
                    <Select
                      disabled={disabled || vatMode === 'not_vat_liable'}
                      value={String(item.vatRate)}
                      onChange={(event) => updateItem(index, { vatRate: Number(event.target.value) })}
                    >
                      {settings.vat.rates.map((rate) => (
                        <option key={rate.id} value={rate.rate}>
                          {rate.rate.toFixed(1)}%
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="flex items-end md:col-span-2">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
                  >
                    Entfernen
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={`rounded-xl bg-paper px-3 py-3 text-sm ${pulseTotal ? 'total-pulse' : ''}`}>
        {vatMode === 'not_vat_liable' ? (
          <p className="mb-2 text-muted">Nicht MWST-pflichtig. Es wird keine MWST berechnet.</p>
        ) : (
          totals.vatByRate.map((bucket) => (
            <div key={bucket.rate} className="flex justify-between text-muted">
              <span>MWST {bucket.rate.toFixed(1)}%</span>
              <span>{formatMoney(bucket.vat, currency)}</span>
            </div>
          ))
        )}
        <div className="mt-1 flex justify-between">
          <span>Netto</span>
          <span>{formatMoney(totals.net, currency)}</span>
        </div>
        <div className="flex justify-between font-semibold">
          <span>Total</span>
          <span>{formatMoney(totals.payable, currency)}</span>
        </div>
      </div>
    </div>
  )
}

function defaultRate(settings: AppSettings): number {
  return settings.vat.rates.find((rate) => rate.id === settings.vat.defaultVatRateId)?.rate ?? 8.1
}
