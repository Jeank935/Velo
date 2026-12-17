import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { LojagasLogo } from '@/components/brand/LojagasLogo';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/ModalDialog';
import type { RoleId } from '@/shared/contracts';
import { canViewOperationalDetail } from '@/shared/lopdp/privacy';
import { ROLES } from '@/shared/rbac/roles';
import { useAuthStore } from '@/stores/useAuthStore';
import { useFilterStore } from '@/stores/useFilterStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';
import { useUiStore } from '@/stores/useUiStore';

const REMEMBERED_USER_KEY = 'lojagas_remembered_user';

export default function LoginPage() {
  const navigate = useNavigate();
  const loginWithCredentials = useAuthStore((s) => s.loginWithCredentials);
  const loginWithSso = useAuthStore((s) => s.loginWithSso);
  const loginAsDemoRole = useAuthStore((s) => s.loginAsDemoRole);
  const isAuthenticating = useAuthStore((s) => s.isAuthenticating);
  const authError = useAuthStore((s) => s.authError);
  const clearError = useAuthStore((s) => s.clearError);

  const [identifier, setIdentifier] = useState(() => {
    try {
      return localStorage.getItem(REMEMBERED_USER_KEY) || 'analista@lojagas.com.ec';
    } catch {
      return 'analista@lojagas.com.ec';
    }
  });
  const [password, setPassword] = useState('Lojagas2026!');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [localError, setLocalError] = useState('');

  const syncFilterAndNavigate = () => {
    const activeRole = useAuthStore.getState().session?.role ?? 'invitado';
    const nextTerritory = useRbacPolicyStore.getState().getEffectiveTerritory(activeRole);
    useFilterStore
      .getState()
      .syncWithTerritory(nextTerritory, canViewOperationalDetail(activeRole));
    useUiStore.getState().closeWarehouseDrawer();
    navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearError();
    if (!identifier.trim() || !password) {
      setLocalError('Completa tu usuario corporativo y contraseña para continuar.');
      return;
    }
    const ok = await loginWithCredentials(identifier, password);
    if (ok) {
      try {
        if (remember) {
          localStorage.setItem(REMEMBERED_USER_KEY, identifier.trim());
        } else {
          localStorage.removeItem(REMEMBERED_USER_KEY);
        }
      } catch {
        // ignore storage errors
      }
      syncFilterAndNavigate();
    }
  };

  const handleSso = async () => {
    setLocalError('');
    clearError();
    const ok = await loginWithSso('gerente');
    if (ok) syncFilterAndNavigate();
  };

  const handleQuickRole = async (role: RoleId) => {
    setLocalError('');
    clearError();
    const ok = await loginAsDemoRole(role);
    if (ok) syncFilterAndNavigate();
  };

  const displayError = localError || authError;

  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.06fr_0.94fr]">
      {/* Columna izquierda visual corporativa (basada en Inicio_Sesion_LOJAGAS_Propuesta.html) */}
      <section
        aria-label="Presentación de la plataforma"
        className="relative flex flex-col justify-between overflow-hidden bg-[#1E3264] px-7 py-8 text-white sm:px-14 sm:py-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-44 top-[12%] h-[620px] w-[620px] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-[22%] h-[440px] w-[440px] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[5%] top-[28%] h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(0,157,192,0.28),transparent_68%)]"
        />

        <div className="relative z-10">
          <LojagasLogo variant="white" className="max-h-[64px] w-[170px] object-contain object-left" />
        </div>

        <div className="relative z-10 my-8 max-w-[590px]">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#A9EAF4]">
            <span className="h-2 w-2 rounded-full bg-[#F4A713] shadow-[0_0_0_5px_rgba(244,167,19,0.16)]" />
            <span>Plataforma corporativa · API Gateway</span>
          </div>

          <h1 className="mt-5 text-[clamp(2rem,3.6vw,3.35rem)] font-extrabold leading-[1.06] tracking-[-0.04em]">
            Decisiones más claras.
            <br />
            <span className="text-[#54D0E5]">Territorios inteligentes.</span>
          </h1>

          <p className="mt-4 max-w-[480px] text-sm leading-relaxed text-[#D4DEF1] sm:text-base">
            Accede a la analítica geográfica comercial y operativa de LOJAGAS. Explora bodegas en Loja y Zamora Chinchipe, cupos de GLP y calidad de datos Odoo.
          </p>

          <svg
            className="mt-6 hidden w-full max-w-[520px] sm:block"
            viewBox="0 0 580 230"
            role="img"
            aria-label="Ilustración abstracta de territorio conectado con clientes, cobertura y oportunidad"
          >
            <defs>
              <linearGradient id="login-area" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#009DC0" stopOpacity="0.38" />
                <stop offset="1" stopColor="#009DC0" stopOpacity="0.04" />
              </linearGradient>
            </defs>
            <path
              d="M35 128 L75 90 126 96 150 57 206 69 237 38 286 58 322 30 366 47 397 22 448 52 486 45 540 86 523 128 543 162 490 181 453 210 397 198 352 220 305 200 260 215 218 184 169 199 130 170 80 179Z"
              fill="url(#login-area)"
              stroke="#3CC4DC"
              strokeOpacity="0.65"
              strokeWidth="1.5"
            />
            <g fill="none" stroke="#6BBED3" strokeOpacity="0.48" strokeWidth="1.1">
              <path d="M75 90 130 170 206 69 218 184 286 58 305 200 366 47 352 220 448 52 453 210 523 128" />
              <path d="M35 128 169 199 260 215 397 198 490 181 540 86" />
            </g>
            <g fill="#F4A713" stroke="#FFFFFF" strokeWidth="2">
              <circle cx="206" cy="69" r="6" />
              <circle cx="322" cy="30" r="6" />
              <circle cx="397" cy="198" r="6" />
              <circle cx="130" cy="170" r="6" />
            </g>
            <g fill="#42D1E5" stroke="#FFFFFF" strokeWidth="2">
              <circle cx="286" cy="58" r="5" />
              <circle cx="448" cy="52" r="5" />
              <circle cx="305" cy="200" r="5" />
              <circle cx="453" cy="210" r="5" />
            </g>
            <g fill="#FFFFFF" fontSize="11" fontWeight="700" opacity="0.92">
              <text x="216" y="64">Bodegas</text>
              <text x="332" y="26">Cobertura</text>
              <text x="407" y="194">Oportunidad</text>
            </g>
          </svg>
        </div>

        <div className="relative z-10 flex flex-wrap justify-between gap-3 text-xs text-[#B7C5E1]">
          <span>Analítica Geográfica Comercial y Operativa</span>
          <span>LOJAGAS · Uso corporativo · LOPDP</span>
        </div>
      </section>

      {/* Columna derecha formulario + acceso rápido RBAC */}
      <section
        aria-label="Formulario de inicio de sesión"
        className="flex items-center justify-center bg-gradient-to-br from-[#F8FAFD] to-[#EEF3F9] px-5 py-8 sm:px-10"
      >
        <div className="w-full max-w-[460px] rounded-[22px] border border-[#E5EBF3] bg-white p-6 shadow-[0_18px_55px_rgba(30,50,100,0.09)] sm:p-9">
          <div className="mb-5 lg:hidden">
            <LojagasLogo variant="color" className="w-[140px] object-contain" />
          </div>

          <h2 className="m-0 text-2xl font-extrabold tracking-[-0.03em] text-[#1E3264]">
            ¡Bienvenido!
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#53647A] sm:text-sm">
            Inicia sesión mediante <code>identity-auth-service</code> (LDAP / SSO) o elige un perfil de demostración RBAC.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-5 grid gap-4">
            <label className="grid gap-1.5 text-xs font-bold text-[#273650]">
              <span>Usuario o correo corporativo</span>
              <input
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Ej. analista@lojagas.com.ec"
                required
                className="min-h-[46px] w-full rounded-[10px] border border-[#67768A] bg-white px-3.5 text-sm text-[#19263E]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-bold text-[#273650]">
              <span>Contraseña</span>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  required
                  className="min-h-[46px] w-full rounded-[10px] border border-[#67768A] bg-white pl-3.5 pr-24 text-sm text-[#19263E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-pressed={showPass}
                  className="absolute right-1.5 top-1/2 inline-flex min-h-[36px] -translate-y-1/2 items-center gap-1 rounded-md px-2.5 text-xs font-bold text-[#1E3264] hover:bg-[#EDF8FA]"
                >
                  {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showPass ? 'Ocultar' : 'Mostrar'}</span>
                </button>
              </div>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#53647A]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 accent-[#009DC0]"
                />
                <span>Recordar usuario</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="min-h-[32px] border-0 bg-transparent font-bold text-[#006C82] hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            {displayError && (
              <div
                role="alert"
                className="rounded-xl border border-[#F3C5C9] bg-[#FDEEEF] px-3.5 py-2.5 text-xs font-medium text-[#9E2B37]"
              >
                {displayError}
              </div>
            )}

            <Button type="submit" variant="primary" disabled={isAuthenticating} className="w-full">
              <span>{isAuthenticating ? 'Validando identidad...' : 'Iniciar sesión'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <Button type="button" variant="soft" disabled={isAuthenticating} onClick={handleSso} className="w-full">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Iniciar con SSO Corporativo (SAML2)</span>
            </Button>
          </form>

          {/* Acceso rápido por perfil RBAC */}
          <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-[#53647A]">
            <span className="h-px flex-1 bg-[#E1E8F0]" />
            <span>Acceso rápido demo (6 perfiles RBAC)</span>
            <span className="h-px flex-1 bg-[#E1E8F0]" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {Object.values(ROLES).map((role) => (
              <button
                key={role.id}
                type="button"
                disabled={isAuthenticating}
                onClick={() => handleQuickRole(role.id)}
                className="flex min-h-[48px] items-center gap-2 rounded-[10px] border border-[#DCE5F2] bg-[#F8FBFD] px-2.5 py-2 text-left text-xs transition hover:border-[#009DC0] hover:bg-[#E9F8FC]"
              >
                <UserCheck className="h-4 w-4 shrink-0 text-[#006C82]" aria-hidden="true" />
                <span className="min-w-0">
                  <strong className="block truncate text-[#1E3264]">{role.name}</strong>
                  <small className="block truncate text-[11px] text-[#53647A]">
                    {role.defaultTerritory !== 'all' ? `Solo ${role.defaultTerritory}` : role.shortLabel} ·{' '}
                    {role.permissionLevel}
                  </small>
                </span>
              </button>
            ))}
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E2EEF4] bg-[#F3F8FB] p-3 text-xs leading-relaxed text-[#53647A]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#006C82]" aria-hidden="true" />
            <span>
              Sesión tokenizada en <code>sessionStorage</code> con filtrado territorial y enmascaramiento LOPDP aplicado en el API Gateway.
            </span>
          </div>
        </div>
      </section>

      <ModalDialog
        open={forgotOpen}
        title="Recuperación de acceso corporativo"
        onClose={() => setForgotOpen(false)}
      >
        <div className="grid gap-3 text-xs leading-relaxed text-[#53647A]">
          <div className="flex items-start gap-2 rounded-xl border border-[#C2EBF4] bg-[#E7F8FB] p-3 text-[#24455E]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#006C82]" />
            <span>
              La autenticación se integra con Active Directory / LDAP corporativo mediante <code>identity-auth-service</code>. Contacta a Mesa de Ayuda TI (<code>soporte@lojagas.com</code>) para restablecer tu clave.
            </span>
          </div>
          <p className="m-0">
            <strong>Credenciales de prueba del prototipo:</strong> cualquiera de los correos del rol (por ejemplo <code>analista@lojagas.com.ec</code>, <code>gerencia@lojagas.com.ec</code>, <code>admin@lojagas.com.ec</code>) con contraseña <code>Lojagas2026!</code>.
          </p>
          <div className="flex justify-end">
            <Button variant="primary" onClick={() => setForgotOpen(false)}>
              Cerrar
            </Button>
          </div>
        </div>
      </ModalDialog>
    </main>
  );
}
