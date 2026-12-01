export type StatusPedido = 'PENDENTE' | 'ENTREGUE' | 'FATURADO_PAGO';

export interface PedidoEmpenho {
  id: string;
  ataId: string;
  numeroEmpenho: string;
  dataEmissao: string;
  valorCentavos: number; // rmazenado em centavos inteiros 
  status: StatusPedido;
}

export interface AtaRegistroPrecos {
  id: string;
  companyId: string;
  numeroProcesso: string;
  orgaoPublico: string;
  objetoResumido: string;
  valorGlobalCentavos: number;
  dataInicio: string;
  dataExpiracao: string;
  permiteProrrogacao: boolean;
}

export function calcularResumoFinanceiroAta(
  ata: AtaRegistroPrecos,
  pedidos: PedidoEmpenho[]
) {
  const pedidosDaAta = pedidos.filter((p) => p.ataId === ata.id);
  const totalEmpenhadoCentavos = pedidosDaAta.reduce(
    (acc, p) => acc + p.valorCentavos,
    0
  );
  const saldoRemanescenteCentavos =
    ata.valorGlobalCentavos - totalEmpenhadoCentavos;
  const percentualConsumido =
    ata.valorGlobalCentavos > 0
      ? Number(((totalEmpenhadoCentavos / ata.valorGlobalCentavos) * 100).toFixed(2))
      : 0;

  return {
    valorGlobalCentavos: ata.valorGlobalCentavos,
    totalEmpenhadoCentavos,
    saldoRemanescenteCentavos,
    percentualConsumido,
  };
}

/**
 * Regra de proteção
 * Impede lançamento de empenho que ultrapasse o teto financeiro da Ata.
 */
export function registrarPedidoComTrava(
  ata: AtaRegistroPrecos,
  pedidosExistentes: PedidoEmpenho[],
  novoPedido: PedidoEmpenho
): PedidoEmpenho[] {
  if (novoPedido.valorCentavos <= 0) {
    throw new Error('O valor do empenho deve ser maior que R$ 0,00.');
  }

  const { saldoRemanescenteCentavos } = calcularResumoFinanceiroAta(
    ata,
    pedidosExistentes
  );

  if (novoPedido.valorCentavos > saldoRemanescenteCentavos) {
    const saldoBRL = (saldoRemanescenteCentavos / 100).toFixed(2);
    throw new Error(
      `Bloqueio de Teto Financeiro: o pedido excede o saldo remanescente da Ata (R$ ${saldoBRL}).`
    );
  }

  return [...pedidosExistentes, novoPedido];
}

/**
 * Atualização status na linha da tabela
 */
export function atualizarStatusPedidoInline(
  pedidos: PedidoEmpenho[],
  pedidoId: string,
  novoStatus: StatusPedido
): PedidoEmpenho[] {
  return pedidos.map((p) =>
    p.id === pedidoId ? { ...p, status: novoStatus } : p
  );
}
