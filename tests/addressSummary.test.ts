import { describe, expect, it } from 'vitest'
import {
  EMPTY_ADDRESS_HINT,
  buildAddressSummary,
  formatBillingSummary,
  formatSiteSummary,
  isDocumentAddressPopulated,
  shouldCollapseAddressAfterCustomerSelect,
  shouldStartAddressExpanded
} from '../src/shared/ui/addressSummary'

const filledInvoiceAddress = {
  billingName: 'WY Weinbar',
  billingStreet: 'Landstrasse 26',
  billingZip: '9494',
  billingCity: 'Schaan',
  siteStreet: 'Im alten Riet 12',
  siteZip: '9494',
  siteCity: 'Schaan',
  siteNotes: ''
}

describe('address summary', () => {
  it('formats a filled billing address as a single line', () => {
    expect(formatBillingSummary(filledInvoiceAddress)).toBe('WY Weinbar, Landstrasse 26, 9494 Schaan')
  })

  it('formats the site address without a name', () => {
    expect(formatSiteSummary(filledInvoiceAddress)).toBe('Im alten Riet 12, 9494 Schaan')
  })

  it('combines billing and optional object address', () => {
    expect(buildAddressSummary(filledInvoiceAddress).text).toBe(
      'WY Weinbar, Landstrasse 26, 9494 Schaan · Objekt: Im alten Riet 12, 9494 Schaan'
    )
  })

  it('shows only the billing line when no object address is set', () => {
    expect(
      buildAddressSummary({
        ...filledInvoiceAddress,
        siteStreet: '',
        siteZip: '',
        siteCity: ''
      }).text
    ).toBe('WY Weinbar, Landstrasse 26, 9494 Schaan')
  })

  it('shows the empty hint when nothing is filled', () => {
    const summary = buildAddressSummary({
      billingName: '  ',
      billingStreet: '',
      billingZip: '',
      billingCity: '',
      siteStreet: '',
      siteZip: '',
      siteCity: '',
      siteNotes: ''
    })
    expect(summary.empty).toBe(true)
    expect(summary.text).toBe(EMPTY_ADDRESS_HINT)
  })

  it('uses the site address as the main line when billing is hidden', () => {
    expect(buildAddressSummary(filledInvoiceAddress, { includeBilling: false }).text).toBe(
      'Im alten Riet 12, 9494 Schaan'
    )
  })

  it('falls back to object notes when the site street is empty', () => {
    expect(
      buildAddressSummary(
        {
          siteStreet: '',
          siteZip: '',
          siteCity: '',
          siteNotes: 'Schlüssel beim Hauswart'
        },
        { includeBilling: false }
      ).text
    ).toBe('Schlüssel beim Hauswart')
  })
})

describe('collapsible address default state', () => {
  it('starts expanded for a blank document', () => {
    expect(shouldStartAddressExpanded({})).toBe(true)
    expect(isDocumentAddressPopulated({})).toBe(false)
  })

  it('ignores a default country-only invoice and stays expanded', () => {
    expect(
      shouldStartAddressExpanded({
        billingName: '',
        billingStreet: '',
        billingZip: '',
        billingCity: ''
      })
    ).toBe(true)
  })

  it('starts collapsed when an existing document already has an address', () => {
    expect(shouldStartAddressExpanded(filledInvoiceAddress)).toBe(false)
  })

  it('starts collapsed for a site-only document with an object address', () => {
    expect(
      shouldStartAddressExpanded(
        {
          siteStreet: 'Im alten Riet 12',
          siteZip: '9494',
          siteCity: 'Schaan'
        },
        { includeBilling: false }
      )
    ).toBe(false)
  })

  it('collapses after selecting a customer that fills the address', () => {
    expect(shouldCollapseAddressAfterCustomerSelect(4, filledInvoiceAddress)).toBe(true)
  })

  it('stays expanded after selecting a customer without address data', () => {
    expect(shouldCollapseAddressAfterCustomerSelect(4, { billingName: '', siteStreet: '' })).toBe(false)
    expect(shouldCollapseAddressAfterCustomerSelect(0, filledInvoiceAddress)).toBe(false)
  })
})
