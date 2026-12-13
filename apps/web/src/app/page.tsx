export default function PainelPage() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="rounded-2xl border border-slate-800 bg-slate-900 px-12 py-10 text-center">
        <p className="text-3xl font-semibold text-slate-200">Nenhuma emergência ativa</p>
        <p className="mt-3 text-xl text-slate-400">Os alertas recebidos pela malha aparecem aqui em tempo real.</p>
      </div>
    </div>
  );
}
