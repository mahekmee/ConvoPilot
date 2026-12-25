import {
  BENCHMARK_METHOD,
  BENCHMARK_VERIFIED,
  CAPABILITIES,
  COMPETITOR_EDGES,
  DIFFERENTIATORS,
  PRODUCTS,
  STATE_LABEL,
  type BenchmarkProduct,
  type BenchmarkState,
  type CapabilityCell,
} from "@/lib/services/benchmark";

const VERIFIED_LABEL = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
  new Date(`${BENCHMARK_VERIFIED}T00:00:00Z`),
);

const STATE_ORDER: readonly BenchmarkState[] = ["yes", "partial", "no", "not-yet"];

const STATE_CLASS: Record<BenchmarkState, string> = {
  yes: "bg-success-50 text-success",
  partial: "bg-warning-50 text-warning",
  no: "bg-ink-100 text-ink-500",
  "not-yet": "bg-marker-100 text-route",
};

const STATE_HINT: Record<BenchmarkState, string> = {
  yes: "Documented and available",
  partial: "Limited, opt-in or only part of the workflow",
  no: "Not offered or not documented in the reviewed sources",
  "not-yet": "On ConvoPilot's public roadmap",
};

/** The read-only Benchmark content. Static public data — no database read, no outbound request. */
export function BenchmarkView() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard value="0" label="send actions built in" note="No email, chat or webhook tool exists; proposals wait for your OK" emphasis />
        <SummaryCard value={String(PRODUCTS.length)} label="products compared" note={`${PRODUCTS.length - 1} competitors plus ConvoPilot`} />
        <SummaryCard value={String(DIFFERENTIATORS.length)} label="defensible differences" note="Desk, evidence, approval gate, own key" />
        <SummaryCard value="Apache-2.0" label="license" note="Permissive open source; self-hostable" emphasis />
      </div>

      <section aria-labelledby="differences-heading" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="differences-heading" className="font-display text-2xl font-medium">
            What we solve that they don’t
          </h2>
          <p className="text-xs text-ink-500">Snapshot checked {VERIFIED_LABEL}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {DIFFERENTIATORS.map((item, index) => (
            <article key={item.title} className="cp-glass rounded-3xl p-5">
              <span className="font-mono text-xs text-route">0{index + 1}</span>
              <h3 className="mt-1 font-display text-2xl leading-tight">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-700">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="matrix-heading" className="cp-glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="matrix-heading" className="font-display text-2xl font-medium">
              How the tools compare
            </h2>
            <p className="mt-1 text-sm text-ink-700">
              Each cell says whether the capability is publicly documented and what it actually does. Scroll sideways to see every column.
            </p>
          </div>
          <ul className="flex flex-wrap gap-1.5" aria-label="Legend">
            {STATE_ORDER.map((state) => (
              <li key={state} title={STATE_HINT[state]}>
                <StatePill state={state} />
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1280px] border-separate border-spacing-0 text-left align-top text-sm">
            <caption className="sr-only">
              Comparison of ConvoPilot and {PRODUCTS.length - 1} alternatives across open source, own AI key, approval gate, run and cost ledger,
              evidence links, promises, inbox sync and external agents, verified {VERIFIED_LABEL}.
            </caption>
            <thead>
              <tr>
                <th scope="col" className="w-[240px] min-w-[240px] border-b border-ink-200 pb-3 pr-4 align-bottom">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-ink-700">Product</span>
                  <span className="mt-0.5 block text-[11px] font-normal text-ink-500">Who it is for</span>
                </th>
                {CAPABILITIES.map((capability) => (
                  <th key={capability.id} scope="col" className="min-w-[128px] border-b border-ink-200 px-3 pb-3 align-bottom">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-ink-700">{capability.label}</span>
                    <span className="mt-0.5 block text-[11px] font-normal text-ink-500">{capability.hint}</span>
                  </th>
                ))}
                <th scope="col" className="min-w-[170px] border-b border-ink-200 pb-3 pl-3 align-bottom">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-ink-700">Starts at</span>
                  <span className="mt-0.5 block text-[11px] font-normal text-ink-500">Public list price</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {PRODUCTS.map((product) => (
                <ProductRow key={product.id} product={product} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="edges-heading" className="space-y-3">
        <div>
          <h2 id="edges-heading" className="font-display text-2xl font-medium">
            Where competitors are ahead
          </h2>
          <p className="mt-1 text-sm text-ink-700">An honest benchmark cuts both ways. These are the gaps between today’s product and our roadmap.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {COMPETITOR_EDGES.map((edge) => (
            <article key={edge.title} className="rounded-2xl border border-ink-200 bg-white/60 p-5">
              <h3 className="font-semibold">{edge.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-700">{edge.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="method-heading" className="cp-glass rounded-3xl p-5 sm:p-6">
        <h2 id="method-heading" className="font-display text-2xl font-medium">
          Method and sources
        </h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-ink-700">{BENCHMARK_METHOD}</p>
        <ul className="mt-4 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((product) => (
            <li key={product.id} className="text-ink-700">
              <span className="font-medium">{product.name}:</span>{" "}
              {product.sources.map((source, index) => (
                <span key={source.url}>
                  {index > 0 && " · "}
                  <a href={source.url} target="_blank" rel="noreferrer" className="text-route underline-offset-2 hover:underline">
                    {source.label}
                  </a>
                </span>
              ))}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-ink-500">
          Spotted something stale or wrong?{" "}
          <a
            href="https://github.com/mahekmee/ConvoPilot/issues"
            target="_blank"
            rel="noreferrer"
            className="text-route underline-offset-2 hover:underline"
          >
            Open an issue
          </a>{" "}
          — this page is a dated snapshot.
        </p>
      </section>
    </div>
  );
}

function SummaryCard({ value, label, note, emphasis = false }: { value: string; label: string; note: string; emphasis?: boolean }) {
  return (
    <section className={`cp-glass rounded-3xl p-5 ${emphasis ? "ring-2 ring-[#C9B6FF]" : ""}`}>
      <p className={`font-display leading-tight ${value.length > 4 ? "whitespace-nowrap text-[1.35rem] sm:text-4xl" : "text-3xl sm:text-4xl"}`}>
        <span className={emphasis ? "cp-aurora-text" : ""}>{value}</span>
      </p>
      <p className="mt-1 text-sm font-medium text-ink-700">{label}</p>
      <p className="mt-1 text-xs leading-snug text-ink-500">{note}</p>
    </section>
  );
}

function StatePill({ state }: { state: BenchmarkState }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${STATE_CLASS[state]}`}
      title={STATE_HINT[state]}
    >
      {STATE_LABEL[state]}
    </span>
  );
}

function CapabilityCellView({ cell }: { cell: CapabilityCell }) {
  return (
    <td className="border-b border-ink-200 px-3 py-3 align-top">
      <StatePill state={cell.state} />
      {cell.note && <p className="mt-1.5 text-[11px] leading-snug text-ink-500">{cell.note}</p>}
    </td>
  );
}

function ProductRow({ product }: { product: BenchmarkProduct }) {
  const ours = product.kind === "convopilot";
  const primary = product.sources[0];
  return (
    <tr className={ours ? "bg-marker-100" : undefined}>
      <th scope="row" className="w-[240px] min-w-[240px] border-b border-ink-200 py-3 pr-4 text-left align-top font-normal">
        <a href={primary.url} target="_blank" rel="noreferrer" className="font-semibold text-ink underline-offset-2 hover:text-route hover:underline">
          {product.name} <span aria-hidden="true">↗</span>
        </a>
        <span className={`mt-1 block w-fit rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${ours ? "bg-route text-white" : "bg-ink-100 text-ink-700"}`}>
          {product.kindLabel}
        </span>
        <p className="mt-1.5 text-xs leading-snug text-ink-700">{product.tagline}</p>
        <p className="mt-1 text-[11px] leading-snug text-ink-500">Best for: {product.bestFor}</p>
      </th>
      {CAPABILITIES.map((capability) => (
        <CapabilityCellView key={capability.id} cell={product.cells[capability.id]} />
      ))}
      <td className="border-b border-ink-200 py-3 pl-3 align-top text-xs leading-snug text-ink-700">{product.price}</td>
    </tr>
  );
}
