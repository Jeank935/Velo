import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useAuthStore } from '@/stores/useAuthStore';

export default function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <main className="grid min-h-screen place-items-center bg-[#102644] p-6">
      <form
        className="grid w-full max-w-md gap-5 rounded-xl bg-white p-9 text-[#19263E]"
        onSubmit={async (event) => {
          event.preventDefault();
          const token = new FormData(event.currentTarget).get('token');
          setBusy(true);
          setError('');
          try {
            await login(String(token));
          } catch (e) {
            setError(
              isAxiosError(e) && [401, 403].includes(e.response?.status ?? 0)
                ? 'Token inválido, vencido o sin acceso.'
                : 'No se pudo consultar ApiAnalitica. Comprueba la conexión.',
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <strong className="tracking-wider text-[#13628a]">LOJA GAS</strong>
        <h1 className="text-2xl font-bold">Analítica territorial</h1>
        <label className="grid gap-2">
          Token de acceso
          <input
            type="password"
            name="token"
            autoComplete="off"
            required
            className="rounded-lg border border-slate-400 p-3"
          />
        </label>
        <p className="text-sm">
          Usa el JWT emitido para tu cuenta. La sesión finaliza al recargar esta página.
        </p>
        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
        <button disabled={busy} className="rounded-lg bg-[#153765] p-3 font-bold text-white">
          {busy ? 'Verificando…' : 'Ingresar'}
        </button>
      </form>
    </main>
  );
}
