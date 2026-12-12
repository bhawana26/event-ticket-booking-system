export function ProtectedHome() {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_0.62fr] lg:items-end">
      <section>
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#d9ded6] bg-[#fffdf8] px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.17em] text-[#537163]">
          <span className="size-1.5 rounded-full bg-[#70966e]" />
          Your space, secured
        </p>
        <h1 className="max-w-3xl font-serif text-5xl font-medium leading-[1.06] tracking-[-0.055em] text-[#173b35] sm:text-6xl lg:text-7xl">
          You're right where the good things begin.
        </h1>
        <p className="mt-6 max-w-xl text-base leading-7 text-[#68766d] sm:text-lg">
          Your Encore account is ready. When you're ready to make a plan, your
          next great night is just around the corner.
        </p>
      </section>
      <aside className="relative overflow-hidden rounded-[1.8rem] bg-[#173b35] p-7 text-[#fffaf0] sm:p-9">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-20 size-56 rounded-full border border-white/10"
        />
        <p className="relative text-xs font-bold uppercase tracking-[0.19em] text-[#d9a06d]">
          Member access
        </p>
        <h2 className="relative mt-5 font-serif text-3xl leading-tight tracking-[-0.035em]">
          The best plans start with showing up.
        </h2>
        <p className="relative mt-4 text-sm leading-6 text-[#d3dfd5]">
          You're signed in with a secure session. Your details stay yours.
        </p>
        <p className="relative mt-7 inline-flex rounded-full border border-white/30 px-4 py-2.5 text-sm font-semibold text-white">
          Account ready
        </p>
      </aside>
    </div>
  )
}
