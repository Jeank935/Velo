import { z } from 'zod';

// Filtros comunes del dashboard. Provincia y cantón usan los códigos DPA del INEC.
export const esquemaFiltros = z.object({
  provincia: z.string().regex(/^\d{2}$/, 'Código DPA de 2 dígitos').optional(),
  canton: z.string().regex(/^\d{4}$/, 'Código DPA de 4 dígitos').optional(),
  producto: z.string().min(1).optional(),
  periodo: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Formato AAAA-MM').optional(),
});

export type Filtros = z.infer<typeof esquemaFiltros>;

export const esquemaPagina = z.object({
  limite: z.coerce.number().int().min(1).max(200).default(50),
  despues: z.string().min(1).optional(), // cursor: id del último elemento recibido
});

/** 'AAAA-MM' → primer día del mes, como se guarda en cupo_mensual.periodo. */
export function periodoAFecha(periodo: string | undefined): string | null {
  return periodo ? `${periodo}-01` : null;
}
