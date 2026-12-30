import { auth } from '@/lib/auth'
import { listServices } from '@/lib/actions/services'
import { ServiceList } from '@/components/modules/services/service-list'

export default async function ServicesPage() {
  const session = await auth()
  const canManage = session?.user?.role !== 'EMPLOYEE'
  // Default rates are pricing, which only the Super Admin's documents use.
  const showRates = session?.user?.role === 'SUPER_ADMIN'
  const services = await listServices()

  return (
    <div>
      <div className="mb-5">
        <p className="text-[13.5px] text-i-7a7a77">
          Work you offer repeatedly — name it once here and reuse it on tasks and
          quotations instead of starting a new project each time.
        </p>
      </div>

      <ServiceList
        canManage={canManage}
        showRates={showRates}
        services={services.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          isActive: s.isActive,
          createdAt: s.createdAt,
          taskCount: s._count.tasks,
          quotationCount: s._count.quotationItems + s._count.invoiceItems,
          unit: s.unit,
          category: s.category,
          defaultRate: showRates && s.defaultRate ? Number(s.defaultRate) : null,
        }))}
      />
    </div>
  )
}
