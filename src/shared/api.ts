import type {
  AppSettings,
  BackupResult,
  CatalogItem,
  CatalogItemInput,
  CatalogItemType,
  Customer,
  CustomerInput,
  DashboardStats
} from './types'

export interface OpenFakturaApi {
  settings: {
    get: () => Promise<AppSettings>
    update: (settings: AppSettings) => Promise<AppSettings>
  }
  customers: {
    list: (query?: string) => Promise<Customer[]>
    get: (id: number) => Promise<Customer | null>
    create: (input: CustomerInput) => Promise<Customer>
    update: (id: number, input: CustomerInput) => Promise<Customer>
    delete: (id: number) => Promise<boolean>
  }
  catalog: {
    list: (query?: string, itemType?: CatalogItemType | '') => Promise<CatalogItem[]>
    get: (id: number) => Promise<CatalogItem | null>
    create: (input: CatalogItemInput) => Promise<CatalogItem>
    update: (id: number, input: CatalogItemInput) => Promise<CatalogItem>
    delete: (id: number) => Promise<boolean>
  }
  dashboard: {
    stats: () => Promise<DashboardStats>
  }
  backup: {
    export: () => Promise<BackupResult>
    import: () => Promise<BackupResult>
  }
}
