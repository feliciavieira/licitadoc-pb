export type StatusSemaforo = 'REGULAR' | 'ATENCAO' | 'IRREGULAR';

export interface DocumentoRegularidade {
  id: string;
  companyId: string;
  nome: string;
  dataEmissao: string;   // YYYY-MM-DD
  dataExpiracao: string; // YYYY-MM-DD
  renovavel: boolean;
}

export interface ResultadoDocumento extends DocumentoRegularidade {
  diasRestantes: number;
  status: StatusSemaforo;
}

/**
 * Converte uma data YYYY-MM-DD para o início do dia no fuso oficial de Brasília (UTC-3),
 * atendendo ao RNF02 e evitando deslocamento de dia por UTC.
 */
function parseDataBrasilia(dataISO: string): Date {
  return new Date(`${dataISO}T00:00:00-03:00`);
}

export function calcularDiasRestantesUTC3(
  dataExpiracaoISO: string,
  referenciaAtual: Date = new Date()
): number {
  const exp = parseDataBrasilia(dataExpiracaoISO);
  // Normaliza a data de referência para meia-noite em UTC-3
  const refStrBrasilia = referenciaAtual.toLocaleDateString('en-CA', {
    timeZone: 'America/Sao_Paulo',
  });
  const ref = parseDataBrasilia(refStrBrasilia);

  const diffMs = exp.getTime() - ref.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function classificarDocumento(
  doc: DocumentoRegularidade,
  referenciaAtual: Date = new Date()
): ResultadoDocumento {
  const diasRestantes = calcularDiasRestantesUTC3(doc.dataExpiracao, referenciaAtual);

  let status: StatusSemaforo = 'REGULAR';
  if (diasRestantes < 0) {
    status = 'IRREGULAR';
  } else if (diasRestantes <= 15) {
    status = 'ATENCAO';
  }

  return { ...doc, diasRestantes, status };
}

export function calcularStatusGeralEmpresa(
  documentos: ResultadoDocumento[]
): StatusSemaforo {
  if (documentos.some((d) => d.status === 'IRREGULAR')) return 'IRREGULAR';
  if (documentos.some((d) => d.status === 'ATENCAO')) return 'ATENCAO';
  return 'REGULAR';
}

export function filtrarDocumentosPorStatus(
  documentos: ResultadoDocumento[],
  filtro: 'TODOS' | 'VENCIDOS' | 'EM_ATENCAO' | 'REGULARES'
): ResultadoDocumento[] {
  switch (filtro) {
    case 'VENCIDOS':
      return documentos.filter((d) => d.status === 'IRREGULAR');
    case 'EM_ATENCAO':
      return documentos.filter((d) => d.status === 'ATENCAO');
    case 'REGULARES':
      return documentos.filter((d) => d.status === 'REGULAR');
    default:
      return documentos;
  }
}
