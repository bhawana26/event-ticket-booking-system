import type { ReactNode } from 'react'
import { Brand } from './Brand'

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-svh bg-[#f3f0e8] p-3 sm:p-6 lg:p-8">
      <div className="mx-auto grid min-h-[calc(100svh-1.5rem)] max-w-[1180px] overflow-hidden rounded-[1.8rem] bg-[#fffdf8] shadow-[0_28px_90px_rgba(28,43,35,0.12)] sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.4rem] lg:grid-cols-[1.04fr_0.96fr]">
        <aside className="auth-grain relative hidden overflow-hidden bg-[#173b35] px-12 py-11 text-[#fffaf0] lg:flex lg:flex-col xl:px-16 xl:py-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-36 top-24 size-[28rem] rounded-full border border-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 top-40 size-[21rem] rounded-full border border-white/10"
          />
          <div className="relative z-10">
            <Brand inverse />
          </div>
          <div className="relative z-10 my-auto max-w-[31rem] py-16">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-[#d9a06d]">
              A good night starts here
            </p>
            <h1 className="font-serif text-5xl font-medium leading-[1.08] tracking-[-0.045em] xl:text-[3.6rem]">
              Make room for your next great story.
            </h1>
            <p className="mt-6 max-w-md text-base leading-7 text-[#d3dfd5]">
              One simple place to keep your plans close and your next night out
              within reach.
            </p>
          </div>
          <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-[#c6d2c8]">
            <span>Good things happen when you show up.</span>
            <span className="font-medium tracking-[0.16em]">EST. TONIGHT</span>
          </div>
        </aside>

        <section className="flex min-w-0 flex-col px-5 py-7 sm:px-10 sm:py-10 lg:px-12 xl:px-[4.5rem]">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>
          <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-2">
            {children}
          </div>
          <p className="pt-8 text-center text-xs text-[#87918a]">
            A little more anticipation. A lot less admin.
          </p>
        </section>
      </div>
    </main>
  )
}
