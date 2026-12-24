import type { OpenFakturaApi } from '../shared/api'

declare global {
  interface Window {
    openfaktura: OpenFakturaApi
  }
}

export {}
