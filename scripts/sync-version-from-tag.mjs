import { readFileSync, writeFileSync } from 'node:fs'

const tag = process.env.GITHUB_REF_NAME ?? process.argv[2] ?? ''
if (!tag.startsWith('v')) {
  console.error(`Tag "${tag}" beginnt nicht mit "v". Erwartet wird z. B. v0.1.0.`)
  process.exit(1)
}

const version = tag.slice(1)
if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
  console.error(`Tag "${tag}" enthält keine gültige Versionsnummer.`)
  process.exit(1)
}

const pkgPath = 'package.json'
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
if (pkg.version !== version) {
  console.log(`Setze package.json Version von ${pkg.version} auf ${version} (Tag ${tag}).`)
  pkg.version = version
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)
} else {
  console.log(`package.json Version entspricht bereits ${version}.`)
}
