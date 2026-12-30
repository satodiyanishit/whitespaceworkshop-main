import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { getDocumentSettings } from '@/lib/actions/document-settings'
import { DocumentSettingsView } from '@/components/modules/settings/document-settings-view'

/** Settings → Documents. Super Admin only (proxy.ts and every action). */
export default async function DocumentSettingsPage() {
  const settings = await getDocumentSettings()
  return (
    <div>
      <Link href="/dashboard/settings" className="mb-4 inline-flex items-center gap-1.5 text-sm text-i-8a8a87 transition hover:text-i-3e7a2e">
        <ArrowLeft className="h-4 w-4" />
        Settings
      </Link>
      <DocumentSettingsView settings={settings} />
    </div>
  )
}
