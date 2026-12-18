import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { LoginForm } from './login-form'

export default async function LoginPage() {
  const session = await auth()
  if (session?.user) {
    redirect('/dashboard')
  }

  return (
    <div className="flex min-h-screen">
      <div className="flex w-full flex-col justify-center px-8 sm:px-16 lg:w-1/2">
        <div className="mx-auto w-full max-w-sm">
          <span className="mb-6 flex h-9 w-9 items-center justify-center rounded-[9px] bg-s-1f1f1e text-sm font-semibold tracking-tight text-white">
            W
          </span>
          <h1 className="mb-1 text-2xl font-medium tracking-tight text-i-1f1f1e">
            White Space Workshop
          </h1>
          <p className="mb-8 text-sm text-i-8a8a87">Sign in to your workspace</p>
          <LoginForm />

          <p className="mt-6 text-sm text-i-8a8a87">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="font-medium text-i-3e7a2e hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
      <div className="hidden p-5 lg:block lg:w-1/2">
        <div className="flex h-full flex-col justify-end wsw-gold rounded-[20px] p-10 shadow-[0_10px_40px_rgba(180,130,40,.18)]">
          <p className="max-w-sm text-[28px] font-medium leading-tight tracking-tight text-i-1f1f1e">
            Quotations, projects and tasks for the whole studio, in one place.
          </p>
          <p className="mt-3 text-sm text-i-1f1f1e/70">Architecture · Interior · Branding</p>
        </div>
      </div>
    </div>
  )
}