import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannels } from '../shared/ipc'
import type { OpenFakturaApi } from '../shared/api'
import type {
  AppSettings,
  CatalogItemInput,
  CatalogItemType,
  CustomerInput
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
  dashboard: {
    stats: () => ipcRenderer.invoke(IpcChannels.dashboardStats)
  },
  backup: {
    export: () => ipcRenderer.invoke(IpcChannels.backupExport),
    import: () => ipcRenderer.invoke(IpcChannels.backupImport)
  }
}

contextBridge.exposeInMainWorld('openfaktura', api)
