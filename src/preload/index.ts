import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannels } from '../shared/ipc'
import type { OpenFakturaApi } from '../shared/api'
import type {
  AppSettings,
  CatalogItemInput,
  CatalogItemType,
  CustomerInput,
  InvoiceInput,
  InvoiceListQuery,
  OrderInput,
  OrderListQuery
} from '../shared/types'

const api: OpenFakturaApi = {
  settings: {
    get: () => ipcRenderer.invoke(IpcChannels.settingsGet),
    update: (settings: AppSettings) => ipcRenderer.invoke(IpcChannels.settingsUpdate, settings)
  },
  customers: {
    list: (query?: string) => ipcRenderer.invoke(IpcChannels.customersList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.customersGet, id),
    create: (input: CustomerInput) => ipcRenderer.invoke(IpcChannels.customersCreate, input),
    update: (id: number, input: CustomerInput) =>
      ipcRenderer.invoke(IpcChannels.customersUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.customersDelete, id)
  },
  catalog: {
    list: (query?: string, itemType?: CatalogItemType | '') =>
      ipcRenderer.invoke(IpcChannels.catalogList, query, itemType),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.catalogGet, id),
    create: (input: CatalogItemInput) => ipcRenderer.invoke(IpcChannels.catalogCreate, input),
    update: (id: number, input: CatalogItemInput) =>
      ipcRenderer.invoke(IpcChannels.catalogUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.catalogDelete, id)
  },
  orders: {
    list: (query?: OrderListQuery) => ipcRenderer.invoke(IpcChannels.ordersList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.ordersGet, id),
    create: (input: OrderInput) => ipcRenderer.invoke(IpcChannels.ordersCreate, input),
    update: (id: number, input: OrderInput) => ipcRenderer.invoke(IpcChannels.ordersUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.ordersDelete, id),
    convertToInvoice: (id: number) => ipcRenderer.invoke(IpcChannels.ordersConvertToInvoice, id),
    createPartialInvoice: (id: number) => ipcRenderer.invoke(IpcChannels.ordersCreatePartialInvoice, id)
  },
  invoices: {
    list: (query?: InvoiceListQuery) => ipcRenderer.invoke(IpcChannels.invoicesList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesGet, id),
    create: (input: InvoiceInput) => ipcRenderer.invoke(IpcChannels.invoicesCreate, input),
    update: (id: number, input: InvoiceInput) =>
      ipcRenderer.invoke(IpcChannels.invoicesUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesDelete, id),
    markOpen: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesMarkOpen, id),
    markPaid: (id: number, paidDate?: string) =>
      ipcRenderer.invoke(IpcChannels.invoicesMarkPaid, id, paidDate),
    cancel: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesCancel, id),
    createCreditNote: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesCreateCreditNote, id),
    exportPdf: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesExportPdf, id),
    qrBillStatus: () => ipcRenderer.invoke(IpcChannels.invoicesQrBillStatus)
  },
  dashboard: {
    stats: () => ipcRenderer.invoke(IpcChannels.dashboardStats)
  },
  backup: {
    export: () => ipcRenderer.invoke(IpcChannels.backupExport),
    import: () => ipcRenderer.invoke(IpcChannels.backupImport)
  }
}

contextBridge.exposeInMainWorld('openfaktura', api)
