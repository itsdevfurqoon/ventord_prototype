export default function ComingSoon({ title }: { title: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-lg font-semibold text-slate-800">Coming soon</p>
        <p className="mt-1 text-slate-500">This page hasn’t been built yet.</p>
      </div>
    </div>
  )
}
