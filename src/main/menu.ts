import { app, Menu, type MenuItemConstructorOptions } from 'electron'
import { t } from '../shared/i18n'

const APP_DISPLAY_NAME = 'OpenFaktura'

export function installApplicationMenu(): void {
  const isMac = process.platform === 'darwin'

  const macAppMenu: MenuItemConstructorOptions = {
    label: APP_DISPLAY_NAME,
    submenu: [
      { role: 'about', label: t('menu.about', { name: APP_DISPLAY_NAME }) },
      { type: 'separator' },
      { role: 'services', label: t('menu.services') },
      { type: 'separator' },
      { role: 'hide', label: t('menu.hide', { name: APP_DISPLAY_NAME }) },
      { role: 'hideOthers', label: t('menu.hideOthers') },
      { role: 'unhide', label: t('menu.unhide') },
      { type: 'separator' },
      { role: 'quit', label: t('menu.quit', { name: APP_DISPLAY_NAME }) }
    ]
  }

  const editMenu: MenuItemConstructorOptions = {
    label: t('menu.edit'),
    submenu: [
      { role: 'undo', label: t('menu.undo') },
      { role: 'redo', label: t('menu.redo') },
      { type: 'separator' },
      { role: 'cut', label: t('menu.cut') },
      { role: 'copy', label: t('menu.copy') },
      { role: 'paste', label: t('menu.paste') },
      ...(isMac
        ? ([
            { role: 'pasteAndMatchStyle', label: t('menu.pasteAndMatchStyle') },
            { role: 'delete', label: t('menu.delete') },
            { role: 'selectAll', label: t('menu.selectAll') }
          ] as MenuItemConstructorOptions[])
        : ([
            { role: 'delete', label: t('menu.delete') },
            { type: 'separator' },
            { role: 'selectAll', label: t('menu.selectAll') }
          ] as MenuItemConstructorOptions[]))
    ]
  }

  const windowMenu: MenuItemConstructorOptions = {
    label: t('menu.window'),
    submenu: isMac
      ? [
          { role: 'minimize', label: t('menu.minimize') },
          { role: 'zoom', label: t('menu.zoom') },
          { type: 'separator' },
          { role: 'front', label: t('menu.front') },
          { type: 'separator' },
          { role: 'close', label: t('menu.close') }
        ]
      : [
          { role: 'minimize', label: t('menu.minimize') },
          { role: 'close', label: t('menu.closeShort') }
        ]
  }

  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [macAppMenu] : []),
    editMenu,
    windowMenu
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))

  if (isMac) {
    app.setAboutPanelOptions({
      applicationName: APP_DISPLAY_NAME,
      applicationVersion: app.getVersion(),
      copyright: 'Copyright © 2026 OpenFaktura Contributors'
    })
  }
}
