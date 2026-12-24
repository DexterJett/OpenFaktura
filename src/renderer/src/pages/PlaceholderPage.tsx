import { Card, PageHeader } from '../components/ui'

export function PlaceholderPage({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <PageHeader title={title} subtitle={text} />
      <Card>
        <p className="text-sm text-muted">
          Dieses Modul ist vorbereitet und wird in einem folgenden Schritt mit Belegen, PDF-Ausgabe und
          Statusführung ergänzt. Die Navigation bleibt bereits jetzt an die Moduleinstellungen gebunden.
        </p>
      </Card>
    </div>
  )
}
