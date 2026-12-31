import { app, Menu, type MenuItemConstructorOptions } from 'electron'

const APP_DISPLAY_NAME = 'OpenFaktura'

export function installApplicationMenu(): void {
  const isMac = process.platform === 'darwin'

  const macAppMenu: MenuItemConstructorOptions = {
    label: APP_DISPLAY_NAME,
    submenu: [
      { role: 'about', label: `Über ${APP_DISPLAY_NAME}` },
      { type: 'separator' },
      { role: 'services', label: 'Dienste' },
      { type: 'separator' },
      { role: 'hide', label: `${APP_DISPLAY_NAME} ausblenden` },
      { role: 'hideOthers', label: 'Andere ausblenden' },
      { role: 'unhide', label: 'Alle einblenden' },
      { type: 'separator' },
      { role: 'quit', label: `${APP_DISPLAY_NAME} beenden` }
    ]
  }

  const editMenu: MenuItemConstructorOptions = {
    label: 'Bearbeiten',
    submenu: [
      { role: 'undo', label: 'Widerrufen' },
      { role: 'redo', label: 'Wiederholen' },
      { type: 'separator' },
      { role: 'cut', label: 'Ausschneiden' },
      { role: 'copy', label: 'Kopieren' },
      { role: 'paste', label: 'Einfügen' },
      ...(isMac
        ? ([
            { role: 'pasteAndMatchStyle', label: 'Einsetzen und Stil anpassen' },
            { role: 'delete', label: 'Löschen' },
            { role: 'selectAll', label: 'Alles auswählen' }
          ] as MenuItemConstructorOptions[])
        : ([
            { role: 'delete', label: 'Löschen' },
            { type: 'separator' },
            { role: 'selectAll', label: 'Alles auswählen' }
          ] as MenuItemConstructorOptions[]))
    ]
  }

  const windowMenu: MenuItemConstructorOptions = {
    label: 'Fenster',
    submenu: isMac
      ? [
          { role: 'minimize', label: 'Minimieren' },
          { role: 'zoom', label: 'Zoomen' },
          { type: 'separator' },
          { role: 'front', label: 'Alle nach vorne bringen' },
          { type: 'separator' },
          { role: 'close', label: 'Fenster schliessen' }
        ]
      : [
          { role: 'minimize', label: 'Minimieren' },
          { role: 'close', label: 'Schliessen' }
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
