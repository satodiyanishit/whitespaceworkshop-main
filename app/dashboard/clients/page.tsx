import { auth } from '@/lib/auth'
import { listClients } from '@/lib/validations/clients'
import { ClientList } from '@/components/modules/clients/client-list'

export default async function ClientsPage() {
  const [session, clients] = await Promise.all([auth(), listClients()])

  return (
    <div>
      <div className="mb-5">
        <p className="text-[13.5px] text-i-7a7a77">
          Every quotation, project and payment is filed under a client.
        </p>
      </div>

      <ClientList
        canDelete={session?.user?.role !== 'EMPLOYEE'}
        clients={clients.map((c) => ({
          id: c.id,
          name: c.name,
          companyName: c.companyName,
          email: c.email,
          phone: c.phone,
          address: c.address,
          notes: c.notes,
          projectCount: c._count.projects,
          createdAt: c.createdAt,
        }))}
      />
    </div>
  )
}
