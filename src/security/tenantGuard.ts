export interface RegistroComTenant {
  companyId: string;
}

export function isolarPorEmpresa<T extends RegistroComTenant>(
  registros: T[],
  companyIdAutenticado: string
): T[] {
  if (!companyIdAutenticado) {
    throw new Error('Acesso negado: sessão sem empresa vinculada.');
  }
  return registros.filter((item) => item.companyId === companyIdAutenticado);
}
