import { describe, it, expect } from 'vitest';
import {
  classificarDocumento,
  calcularStatusGeralEmpresa,
  filtrarDocumentosPorStatus,
} from '../src/domain/semaforoDocumental';
import {
  calcularResumoFinanceiroAta,
  registrarPedidoComTrava,
  atualizarStatusPedidoInline,
} from '../src/domain/gestaoAtasEmpenhos';
import { isolarPorEmpresa } from '../src/security/tenantGuard';

describe('Validação do Incremento 1 - LicitaDoc', () => {
  // SPEC-03
  it('deve classificar documento em 10 dias como ATENCAO e consolidar semáforo da empresa', () => {
    const hoje = new Date('2026-12-01T14:00:00-03:00');
    const docAtencao = classificarDocumento(
      {
        id: 'doc-1',
        companyId: 'emp-a',
        nome: 'CRF FGTS',
        dataEmissao: '2026-11-11',
        dataExpiracao: '2026-12-11',
        renovavel: true,
      },
      hoje
    );

    expect(docAtencao.diasRestantes).toBe(10);
    expect(docAtencao.status).toBe('ATENCAO');

    const docVencido = classificarDocumento(
      {
        id: 'doc-2',
        companyId: 'emp-a',
        nome: 'CND Municipal',
        dataEmissao: '2026-09-01',
        dataExpiracao: '2026-11-30',
        renovavel: true,
      },
      hoje
    );

    expect(docVencido.status).toBe('IRREGULAR');
    expect(calcularStatusGeralEmpresa([docAtencao, docVencido])).toBe('IRREGULAR');
    expect(filtrarDocumentosPorStatus([docAtencao, docVencido], 'VENCIDOS')).toHaveLength(1);
  });

  // SPEC-05
  it('deve abater saldo com precisão e bloquear empenho acima do teto da Ata', () => {
    const ata = {
      id: 'ata-1',
      companyId: 'emp-a',
      numeroProcesso: 'PE 042/2026',
      orgaoPublico: 'Prefeitura de Niterói',
      objetoResumido: 'Material de expediente',
      valorGlobalCentavos: 5000000, // R$ 50.000,00
      dataInicio: '2026-01-01',
      dataExpiracao: '2026-12-31',
      permiteProrrogacao: true,
    };

    const pedidos1 = registrarPedidoComTrava(ata, [], {
      id: 'ped-1',
      ataId: 'ata-1',
      numeroEmpenho: '2026NE001',
      dataEmissao: '2026-12-01',
      valorCentavos: 1500000, // R$ 15.000,00
      status: 'PENDENTE',
    });

    const resumo = calcularResumoFinanceiroAta(ata, pedidos1);
    expect(resumo.saldoRemanescenteCentavos).toBe(3500000); // R$ 35.000,00
    expect(resumo.percentualConsumido).toBe(30);

    // Tentativa de estourar o saldo em R$ 0,01 (R$ 35.000,01)
    expect(() =>
      registrarPedidoComTrava(ata, pedidos1, {
        id: 'ped-2',
        ataId: 'ata-1',
        numeroEmpenho: '2026NE002',
        dataEmissao: '2026-12-01',
        valorCentavos: 3500001,
        status: 'PENDENTE',
      })
    ).toThrow(/Bloqueio de Teto Financeiro/);

    // Atualização rapida de status inline
    const pedidosAtualizados = atualizarStatusPedidoInline(
      pedidos1,
      'ped-1',
      'FATURADO_PAGO'
    );
    expect(pedidosAtualizados[0].status).toBe('FATURADO_PAGO');
  });

  // SPEC-01
  it('deve isolar registros por companyId (Multi-tenant)', () => {
    const registros = [
      { id: '1', companyId: 'emp-a' },
      { id: '2', companyId: 'emp-b' },
    ];
    const visiveis = isolarPorEmpresa(registros, 'emp-a');
    expect(visiveis).toHaveLength(1);
    expect(visiveis[0].companyId).toBe('emp-a');
  });
});
