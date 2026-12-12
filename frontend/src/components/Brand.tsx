interface BrandProps {
  inverse?: boolean
}

export function Brand({ inverse = false }: BrandProps) {
  return (
    <div className="flex items-center gap-3" aria-label="Encore">
      <span className="grid size-11 place-items-center rounded-2xl bg-[#c55c3d] text-[#fffaf0] shadow-[0_8px_20px_rgba(115,45,28,0.2)]">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="size-6"
        >
          <path
            d="M4 7.25A2.25 2.25 0 0 0 6.25 5h11.5A2.25 2.25 0 0 0 20 7.25v2.1a2.65 2.65 0 0 0 0 5.3v2.1A2.25 2.25 0 0 0 17.75 19H6.25A2.25 2.25 0 0 0 4 16.75v-2.1a2.65 2.65 0 0 0 0-5.3v-2.1Z"
            fill="currentColor"
          />
          <path
            d="M12 8v1.1m0 2v1.1m0 2v1.1"
            stroke="#923d2b"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="leading-none">
        <span
          className={`block text-[1.35rem] font-semibold tracking-[-0.06em] ${
            inverse ? 'text-[#fffaf0]' : 'text-[#173b35]'
          }`}
        >
          encore
        </span>
        <span
          className={`mt-1 block text-[0.62rem] font-semibold uppercase tracking-[0.2em] ${
            inverse ? 'text-[#c6d2c8]' : 'text-[#78877d]'
          }`}
        >
          events, made easy
        </span>
      </span>
    </div>
  )
}
