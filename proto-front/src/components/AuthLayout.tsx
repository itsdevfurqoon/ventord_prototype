import type { ReactNode } from 'react'
import { Logo } from './Logo'

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-2 text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden bg-brand-900 lg:block">
        <div className="absolute -left-20 -top-20 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="relative flex h-full flex-col justify-center px-16">
          <div className="max-w-md space-y-3">
            <div className="w-fit rounded-2xl rounded-bl-sm bg-white/10 px-4 py-3 text-sm text-white backdrop-blur">
              How much be the ankara gown?
            </div>
            <div className="ml-auto w-fit max-w-xs rounded-2xl rounded-br-sm bg-brand-500 px-4 py-3 text-sm text-white shadow-lg">
              The Ankara gown na ₦18,500 and we still get 6 in stock. You wan order?
            </div>
          </div>
          <p className="mt-10 max-w-md text-2xl font-semibold leading-snug text-white">
            Real prices. Real stock. Every reply checked against your shop.
          </p>
        </div>
      </aside>
    </div>
  )
}
