import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const css = readFileSync(resolve(root, 'src/renderer/src/index.css'), 'utf8')
const buttonSource = readFileSync(resolve(root, 'src/renderer/src/components/ui.tsx'), 'utf8')
const settingsSource = readFileSync(resolve(root, 'src/renderer/src/pages/SettingsPage.tsx'), 'utf8')
const shellSource = readFileSync(resolve(root, 'src/renderer/src/layout/AppShell.tsx'), 'utf8')

function extractBlock(source: string, startToken: string): string {
  const start = source.indexOf(startToken)
  expect(start).toBeGreaterThanOrEqual(0)
  const open = source.indexOf('{', start)
  let depth = 0
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') {
      depth += 1
    } else if (source[index] === '}') {
      depth -= 1
      if (depth === 0) {
        return source.slice(start, index + 1)
      }
    }
  }
  throw new Error(`Block ${startToken} wurde nicht geschlossen.`)
}

describe('filled button contrast', () => {
  it('keeps the form-control color reset in the base layer so text-white can win', () => {
    const baseLayer = extractBlock(css, '@layer base')
    expect(baseLayer).toContain('color: inherit')
    expect(css.replace(baseLayer, '')).not.toMatch(/button[\s\S]*color:\s*inherit/)
  })

  it('uses deep fill colors with white text for primary, danger and active tabs', () => {
    expect(buttonSource).toContain("primary: 'bg-accent-fill text-white hover:bg-accent-fill-hover'")
    expect(buttonSource).toContain("danger: 'bg-warn-fill text-white hover:opacity-90'")
    expect(settingsSource).toContain("tab === item.id ? 'bg-accent-fill text-white'")
    expect(shellSource).toContain("isActive ? 'bg-accent-fill text-white shadow-sm'")
  })

  it('keeps filled accent and danger colors deep enough for white text in dark mode', () => {
    const darkTheme = extractBlock(css, 'html.dark')
    expect(css).toContain('--color-accent-fill: #2f6f6a')
    expect(darkTheme).toContain('--color-accent-fill: #2f6f6a')
    expect(darkTheme).toContain('--color-warn-fill: #9a4d2e')
  })
})
