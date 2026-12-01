// =========================================================================
// LicitaDoc - Camada de Interface, Segurança e Persistência Local
// Rastreável às especificações SPEC-01 a SPEC-07 (TP3 / TP4)
// =========================================================================

let empresaAtual = null;
let filtroDocAtual = 'TODOS';
let ataSelecionadaId = null;
let cadastroPendente2FA = null;
let codigo2FAGerado = null;

// --- 1. FUNÇÕES DE SEGURANÇA (RNF03 / SPEC-01) ---

function sanitizarTexto(texto) {
  const div = document.createElement('div');
  div.textContent = texto || '';
  return div.innerHTML;
}

async function gerarHashSenha(senha) {
  if (window.crypto && window.crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(senha + '_licitadoc_salt');
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return btoa(senha + '_licitadoc_salt');
}

async function garantirContaDemo() {
  const contas = JSON.parse(localStorage.getItem('licitadoc_contas')) || [];
  const senhaHash = await gerarHashSenha('123456');
  const indexDemo = contas.findIndex((c) => c.email === 'jefferson@horizonte.com.br');

  const dadosDemo = {
    id: 'emp-demo',
    razaoSocial: 'Construtora Horizonte Ltda',
    cnpj: '12.345.678/0001-90',
    ie: '87.654.32-1',
    email: 'jefferson@horizonte.com.br',
    telefone: '(21) 99888-7766',
    site: 'https://www.construtorahorizonte.com.br',
    senhaHash
  };

  if (indexDemo >= 0) {
    contas[indexDemo] = dadosDemo;
  } else {
    contas.push(dadosDemo);
  }
  localStorage.setItem('licitadoc_contas', JSON.stringify(contas));
}
garantirContaDemo();

// --- 2. AUTENTICAÇÃO, CADASTRO E 2FA ---

function alternarAuthTab(aba) {
  document.getElementById('form-2fa').classList.add('hidden');
  document.getElementById('auth-tabs-bar').classList.remove('hidden');

  if (aba === 'entrar') {
    document.getElementById('tab-entrar').classList.add('active');
    document.getElementById('tab-cadastrar').classList.remove('active');
    document.getElementById('form-login').classList.remove('hidden');
    document.getElementById('form-cadastro').classList.add('hidden');
  } else {
    document.getElementById('tab-cadastrar').classList.add('active');
    document.getElementById('tab-entrar').classList.remove('active');
    document.getElementById('form-cadastro').classList.remove('hidden');
    document.getElementById('form-login').classList.add('hidden');
  }
}

function preencherDemo() {
  document.getElementById('login-email').value = 'jefferson@horizonte.com.br';
  document.getElementById('login-senha').value = '123456';
}

function mascaraCNPJ(campo) {
  let v = campo.value.replace(/\D/g, '');
  v = v.replace(/^(\d{2})(\d)/, '$1.$2');
  v = v.replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3');
  v = v.replace(/\.(\d{3})(\d)/, '.$1/$2');
  v = v.replace(/(\d{4})(\d)/, '$1-$2');
  campo.value = v;
}

async function realizarLogin() {
  await garantirContaDemo();
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const senha = document.getElementById('login-senha').value;

  if (!email || !senha) {
    return alert('Informe e-mail e senha para entrar.');
  }

  const senhaHash = await gerarHashSenha(senha);
  const contas = JSON.parse(localStorage.getItem('licitadoc_contas')) || [];
  const conta = contas.find((c) => c.email === email && c.senhaHash === senhaHash);

  if (!conta) {
    return alert('E-mail ou senha inválidos. Use a conta demo ou crie uma nova empresa.');
  }
  entrarNoSistema(conta);
}

async function iniciarCadastro2FA() {
  const razaoSocial = document.getElementById('cad-razao').value.trim();
  const cnpj = document.getElementById('cad-cnpj').value.trim();
  const ie = document.getElementById('cad-ie').value.trim();
  const email = document.getElementById('cad-email').value.trim().toLowerCase();
  const telefone = document.getElementById('cad-telefone').value.trim();
  const site = document.getElementById('cad-site').value.trim();
  const senha = document.getElementById('cad-senha').value;

  if (!razaoSocial || !cnpj || !ie || !email || !telefone || !senha) {
    return alert('Preencha todos os campos obrigatórios (*) da empresa.');
  }
  if (senha.length < 6) {
    return alert('A senha deve ter pelo menos 6 caracteres.');
  }

  const contas = JSON.parse(localStorage.getItem('licitadoc_contas')) || [];
  if (contas.some((c) => c.email === email)) {
    return alert('Já existe uma conta cadastrada com este e-mail.');
  }

  const senhaHash = await gerarHashSenha(senha);
  cadastroPendente2FA = {
    id: 'emp-' + Date.now(),
    razaoSocial,
    cnpj,
    ie,
    email,
    telefone,
    site,
    senhaHash
  };

  codigo2FAGerado = String(Math.floor(100000 + Math.random() * 900000));
  document.getElementById('twofa-email-destino').innerText = email;
  document.getElementById('twofa-codigo-gerado').innerText = codigo2FAGerado;
  document.getElementById('twofa-input-codigo').value = '';

  document.getElementById('auth-tabs-bar').classList.add('hidden');
  document.getElementById('form-cadastro').classList.add('hidden');
  document.getElementById('form-2fa').classList.remove('hidden');
}

function voltarCadastro() {
  document.getElementById('form-2fa').classList.add('hidden');
  document.getElementById('auth-tabs-bar').classList.remove('hidden');
  document.getElementById('form-cadastro').classList.remove('hidden');
}

function confirmar2FA() {
  const digitado = document.getElementById('twofa-input-codigo').value.trim();
  if (digitado !== codigo2FAGerado) {
    return alert('Código de verificação incorreto. Confira o código de 6 dígitos.');
  }

  const contas = JSON.parse(localStorage.getItem('licitadoc_contas')) || [];
  contas.push(cadastroPendente2FA);
  localStorage.setItem('licitadoc_contas', JSON.stringify(contas));

  const novaConta = cadastroPendente2FA;
  cadastroPendente2FA = null;
  codigo2FAGerado = null;
  entrarNoSistema(novaConta);
}

function entrarNoSistema(conta) {
  empresaAtual = conta.id;
  document.getElementById('header-empresa').innerText = `${conta.razaoSocial} • CNPJ ${conta.cnpj}`;
  document.getElementById('tela-login').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  renderizarTudo();
}

function sair() {
  empresaAtual = null;
  ataSelecionadaId = null;
  document.getElementById('detalhe-ata').classList.add('hidden');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('tela-login').classList.remove('hidden');
  alternarAuthTab('entrar');
}

// --- 3. PERSISTÊNCIA ISOLADA POR EMPRESA (TENANT GUARD - SPEC-01) ---

function carregarDados() {
  if (!empresaAtual) throw new Error('Sessão inválida.');
  const chave = 'licitadoc_data_' + empresaAtual;
  let dados = JSON.parse(localStorage.getItem(chave));

  if (!dados) {
    const hoje = new Date();
    const addDias = (d) => {
      const dt = new Date(hoje);
      dt.setDate(dt.getDate() + d);
      return dt.toISOString().split('T')[0];
    };

    dados = {
      documentos: [
        { id: 'd1', nome: 'CRF / FGTS', emissao: addDias(-25), expiracao: addDias(5), renovavel: true, historico: [] },
        { id: 'd2', nome: 'CND Receita Federal', emissao: addDias(-60), expiracao: addDias(120), renovavel: true, historico: [] },
        { id: 'd3', nome: 'CND Municipal', emissao: addDias(-35), expiracao: addDias(-2), renovavel: true, historico: [] }
      ],
      atas: [
        {
          id: 'a1',
          numero: 'ARP 014/2026',
          orgao: 'Prefeitura de Niterói',
          objeto: 'Fornecimento de equipamentos e insumos',
          valorGlobalCentavos: 8000000,
          inicio: addDias(-120),
          fim: addDias(24),
          permiteProrrogacao: true
        },
        {
          id: 'a2',
          numero: 'CT 089/2026',
          orgao: 'Secretaria Estadual de Educação',
          objeto: 'Manutenção predial preventiva',
          valorGlobalCentavos: 12000000,
          inicio: addDias(-90),
          fim: addDias(180),
          permiteProrrogacao: true
        }
      ],
      pedidos: [
        { id: 'p1', ataId: 'a1', numero: '2026NE0018', data: addDias(-30), valorCentavos: 2500000, status: 'FATURADO_PAGO' },
        { id: 'p2', ataId: 'a1', numero: '2026NE0042', data: addDias(-10), valorCentavos: 1500000, status: 'ENTREGUE' },
        { id: 'p3', ataId: 'a2', numero: '2026NE0105', data: addDias(-5), valorCentavos: 4000000, status: 'PENDENTE' }
      ]
    };
    localStorage.setItem(chave, JSON.stringify(dados));
  }
  return dados;
}

function salvarDados(dados) {
  localStorage.setItem('licitadoc_data_' + empresaAtual, JSON.stringify(dados));
}

// --- 4. REGRAS DE NEGÓCIO (UTC-3 E CENTAVOS - RNF02) ---

function calcularDias(dataISO) {
  const exp = new Date(dataISO + 'T00:00:00-03:00');
  const agoraStr = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const hoje = new Date(agoraStr + 'T00:00:00-03:00');
  return Math.round((exp - hoje) / (1000 * 60 * 60 * 24));
}

function statusDoc(dias) {
  if (dias < 0) return 'IRREGULAR';
  if (dias <= 15) return 'ATENCAO';
  return 'REGULAR';
}

function formatarBRL(centavos) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// --- 5. NAVEGAÇÃO E AÇÕES DO USUÁRIO ---

function mudarAba(aba) {
  ['dashboard', 'documentos', 'atas'].forEach((id) => {
    document.getElementById('aba-' + id).classList.add('hidden');
  });
  document.querySelectorAll('nav.main-nav button').forEach((b) => b.classList.remove('active'));
  document.getElementById('aba-' + aba).classList.remove('hidden');

  if (aba === 'dashboard') document.getElementById('nav-dash').classList.add('active');
  if (aba === 'documentos') document.getElementById('nav-docs').classList.add('active');
  if (aba === 'atas') document.getElementById('nav-atas').classList.add('active');

  renderizarTudo();
}

function cadastrarDocumento() {
  const nome = document.getElementById('doc-nome').value.trim();
  const emissao = document.getElementById('doc-emissao').value;
  const expiracao = document.getElementById('doc-expiracao').value;
  const renovavel = document.getElementById('doc-renovavel').checked;

  if (!nome || !emissao || !expiracao) return alert('Preencha todos os campos da certidão.');
  if (expiracao < emissao) return alert('A data de expiração não pode ser anterior à emissão.');

  const dados = carregarDados();
  dados.documentos.push({
    id: 'd' + Date.now(),
    nome,
    emissao,
    expiracao,
    renovavel,
    historico: []
  });
  salvarDados(dados);
  document.getElementById('doc-nome').value = '';
  renderizarTudo();
}

function renovarDocumento(id) {
  const dados = carregarDados();
  const doc = dados.documentos.find((d) => d.id === id);
  const novaEmissao = prompt('Nova data de emissão (AAAA-MM-DD):', new Date().toISOString().split('T')[0]);
  if (!novaEmissao) return;

  const novaExpiracao = prompt('Nova data de expiração (AAAA-MM-DD):');
  if (!novaExpiracao || novaExpiracao < novaEmissao) return alert('Data inválida.');

  doc.historico.push({ emissao: doc.emissao, expiracao: doc.expiracao });
  doc.emissao = novaEmissao;
  doc.expiracao = novaExpiracao;
  salvarDados(dados);
  renderizarTudo();
}

function setFiltroDoc(f, btnEl) {
  filtroDocAtual = f;
  document.querySelectorAll('#filtros-docs button').forEach((b) => b.classList.remove('active-filter'));
  if (btnEl) btnEl.classList.add('active-filter');
  renderizarDocumentos();
}

function cadastrarAta() {
  const numero = document.getElementById('ata-num').value.trim();
  const orgao = document.getElementById('ata-orgao').value.trim();
  const objeto = document.getElementById('ata-objeto').value.trim();
  const valor = parseFloat(document.getElementById('ata-valor').value);
  const inicio = document.getElementById('ata-inicio').value;
  const fim = document.getElementById('ata-fim').value;
  const permiteProrrogacao = document.getElementById('ata-renovavel').checked;

  if (!numero || !orgao || isNaN(valor) || valor <= 0 || !inicio || !fim) {
    return alert('Preencha corretamente os dados da Ata.');
  }

  const dados = carregarDados();
  dados.atas.push({
    id: 'a' + Date.now(),
    numero,
    orgao,
    objeto,
    valorGlobalCentavos: Math.round(valor * 100),
    inicio,
    fim,
    permiteProrrogacao
  });
  salvarDados(dados);

  document.getElementById('ata-num').value = '';
  document.getElementById('ata-orgao').value = '';
  document.getElementById('ata-objeto').value = '';
  document.getElementById('ata-valor').value = '';
  renderizarTudo();
}

function excluirAta(id) {
  const dados = carregarDados();
  const ata = dados.atas.find((a) => a.id === id);
  if (!ata) return;

  const qtdPedidos = dados.pedidos.filter((p) => p.ataId === id).length;
  const msg = qtdPedidos > 0
    ? `Deseja realmente excluir "${ata.numero} (${ata.orgao})"? Isso também apagará ${qtdPedidos} empenho(s) vinculado(s).`
    : `Deseja realmente excluir "${ata.numero} (${ata.orgao})"?`;

  if (!confirm(msg)) return;

  dados.atas = dados.atas.filter((a) => a.id !== id);
  dados.pedidos = dados.pedidos.filter((p) => p.ataId !== id);

  if (ataSelecionadaId === id) {
    ataSelecionadaId = null;
    document.getElementById('detalhe-ata').classList.add('hidden');
  }

  salvarDados(dados);
  renderizarTudo();
}

function irParaPedidosAta(id) {
  mudarAba('atas');
  abrirDetalheAta(id);
}

function abrirDetalheAta(id) {
  ataSelecionadaId = id;
  const painel = document.getElementById('detalhe-ata');
  painel.classList.remove('hidden');
  renderizarDetalheAta();
  painel.scrollIntoView({ behavior: 'smooth' });
}

function prorrogarAta(id) {
  const dados = carregarDados();
  const ata = dados.atas.find((a) => a.id === id);
  const novaData = prompt('Nova data final de vigência da Ata (AAAA-MM-DD):', ata.fim);
  if (!novaData || novaData <= ata.fim) return alert('A nova data deve ser maior que a vigência atual.');

  ata.fim = novaData;
  salvarDados(dados);
  renderizarTudo();
}

function lancarEmpenho() {
  const numero = document.getElementById('emp-num').value.trim();
  const data = document.getElementById('emp-data').value || new Date().toISOString().split('T')[0];
  const valor = parseFloat(document.getElementById('emp-valor').value);

  if (!numero || isNaN(valor) || valor <= 0) return alert('Informe número e valor válido.');

  const valorCentavos = Math.round(valor * 100);
  const dados = carregarDados();
  const ata = dados.atas.find((a) => a.id === ataSelecionadaId);
  const empenhado = dados.pedidos.filter((p) => p.ataId === ata.id).reduce((s, p) => s + p.valorCentavos, 0);
  const saldo = ata.valorGlobalCentavos - empenhado;

  if (valorCentavos > saldo) {
    return alert('BLOQUEADO: O pedido ultrapassa o saldo remanescente da Ata (' + formatarBRL(saldo) + ').');
  }

  dados.pedidos.push({
    id: 'p' + Date.now(),
    ataId: ata.id,
    numero,
    data,
    valorCentavos,
    status: 'PENDENTE'
  });
  salvarDados(dados);
  document.getElementById('emp-num').value = '';
  document.getElementById('emp-valor').value = '';
  renderizarTudo();
}

function alterarStatusPedido(pedidoId, novoStatus) {
  const dados = carregarDados();
  const ped = dados.pedidos.find((p) => p.id === pedidoId);
  if (ped) ped.status = novoStatus;
  salvarDados(dados);
  renderizarTudo();
}

// --- 6. RENDERIZAÇÃO DAS TELAS ---

function renderizarDocumentos() {
  const dados = carregarDados();
  const tbody = document.getElementById('tabela-docs');
  tbody.innerHTML = '';

  dados.documentos.forEach((doc) => {
    const dias = calcularDias(doc.expiracao);
    const st = statusDoc(dias);
    if (filtroDocAtual === 'VENCIDOS' && st !== 'IRREGULAR') return;
    if (filtroDocAtual === 'EM_ATENCAO' && st !== 'ATENCAO') return;
    if (filtroDocAtual === 'REGULARES' && st !== 'REGULAR') return;

    const histTxt = doc.historico.length ? ` <span style="color:#6b7280; font-size:12px;">(${doc.historico.length}x renovado)</span>` : '';
    tbody.innerHTML += `
      <tr>
        <td><strong>${sanitizarTexto(doc.nome)}</strong>${histTxt}</td>
        <td>${sanitizarTexto(doc.emissao)}</td>
        <td>${sanitizarTexto(doc.expiracao)}</td>
        <td><span class="badge ${st}">${st}</span></td>
        <td><strong>${dias < 0 ? Math.abs(dias) + 'd vencido' : dias + ' dias'}</strong></td>
        <td><button class="btn-dark btn-sm" onclick="renovarDocumento('${doc.id}')">Renovar</button></td>
      </tr>`;
  });
}

function renderizarAtas() {
  const dados = carregarDados();
  const tbody = document.getElementById('tabela-atas');
  tbody.innerHTML = '';

  if (!dados.atas.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="color:#6b7280;">Nenhuma ata ou contrato cadastrado.</td></tr>';
    return;
  }

  dados.atas.forEach((ata) => {
    const pedidosDaAta = dados.pedidos.filter((p) => p.ataId === ata.id);
    const qtdEmpenhos = pedidosDaAta.length;
    const numerosResumo = qtdEmpenhos > 0
      ? pedidosDaAta.map((p) => sanitizarTexto(p.numero)).join(', ')
      : 'Nenhum pedido lançado';

    const empenhado = pedidosDaAta.reduce((s, p) => s + p.valorCentavos, 0);
    const saldo = ata.valorGlobalCentavos - empenhado;
    const pct = Math.min(100, Math.round((empenhado / ata.valorGlobalCentavos) * 100));
    const tagRenov = ata.permiteProrrogacao ? '<span class="badge REGULAR" style="margin-left:6px;">Renovável</span>' : '';

    tbody.innerHTML += `
      <tr>
        <td>
          <strong>${sanitizarTexto(ata.numero)}</strong> • ${sanitizarTexto(ata.orgao)} ${tagRenov}<br/>
          <small style="color:#6b7280;">${sanitizarTexto(ata.objeto)}</small>
        </td>
        <td>
          <span class="badge DARK-PILL">${qtdEmpenhos} ${qtdEmpenhos === 1 ? 'empenho' : 'empenhos'}</span><br/>
          <small style="color:#6b7280; display:block; margin-top:4px;">${numerosResumo}</small>
        </td>
        <td>Até <strong>${sanitizarTexto(ata.fim)}</strong></td>
        <td><div class="progress"><div class="progress-bar" style="width:${pct}%"></div></div> <strong>${pct}%</strong></td>
        <td><strong style="color:#111827;">${formatarBRL(saldo)}</strong><br/><small style="color:#6b7280;">de ${formatarBRL(ata.valorGlobalCentavos)}</small></td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn-amber btn-sm" onclick="abrirDetalheAta('${ata.id}')">Pedidos (${qtdEmpenhos})</button>
            ${ata.permiteProrrogacao ? `<button class="btn-outline btn-sm" onclick="prorrogarAta('${ata.id}')">Prorrogar</button>` : ''}
            <button class="btn-danger-outline" onclick="excluirAta('${ata.id}')">Excluir</button>
          </div>
        </td>
      </tr>`;
  });

  if (ataSelecionadaId) renderizarDetalheAta();
}

function renderizarDetalheAta() {
  const dados = carregarDados();
  const ata = dados.atas.find((a) => a.id === ataSelecionadaId);
  if (!ata) return;

  const pedidos = dados.pedidos.filter((p) => p.ataId === ata.id);
  const empenhado = pedidos.reduce((s, p) => s + p.valorCentavos, 0);
  const saldo = ata.valorGlobalCentavos - empenhado;

  document.getElementById('detalhe-titulo').innerText = `Pedidos da Ata ${ata.numero} • ${ata.orgao} (${pedidos.length} empenho(s))`;
  document.getElementById('detalhe-resumo').innerText =
    `Global: ${formatarBRL(ata.valorGlobalCentavos)} | Empenhado: ${formatarBRL(empenhado)} | Saldo: ${formatarBRL(saldo)}`;

  const tbody = document.getElementById('tabela-empenhos');
  tbody.innerHTML = pedidos.length ? '' : '<tr><td colspan="4" style="color:#6b7280;">Nenhum empenho registrado nesta Ata ainda.</td></tr>';

  pedidos.forEach((p) => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${sanitizarTexto(p.numero)}</strong></td>
        <td>${sanitizarTexto(p.data)}</td>
        <td><strong>${formatarBRL(p.valorCentavos)}</strong></td>
        <td>
          <select onchange="alterarStatusPedido('${p.id}', this.value)">
            <option value="PENDENTE" ${p.status === 'PENDENTE' ? 'selected' : ''}>Pendente</option>
            <option value="ENTREGUE" ${p.status === 'ENTREGUE' ? 'selected' : ''}>Entregue</option>
            <option value="FATURADO_PAGO" ${p.status === 'FATURADO_PAGO' ? 'selected' : ''}>Faturado / Pago</option>
          </select>
        </td>
      </tr>`;
  });
}

function renderizarDashboard() {
  const dados = carregarDados();
  let stGeral = 'REGULAR';
  const alertasCertidoes = [];

  dados.documentos.forEach((doc) => {
    const dias = calcularDias(doc.expiracao);
    const st = statusDoc(dias);
    if (st === 'IRREGULAR') stGeral = 'IRREGULAR';
    else if (st === 'ATENCAO' && stGeral !== 'IRREGULAR') stGeral = 'ATENCAO';

    if (dias <= 15) {
      alertasCertidoes.push({
        nome: sanitizarTexto(doc.nome),
        venc: sanitizarTexto(doc.expiracao),
        prazo: dias < 0 ? `<span class="badge IRREGULAR">Vencido há ${Math.abs(dias)}d</span>` : `<span class="badge ATENCAO">Vence em ${dias}d</span>`,
        acao: `<button class="btn-amber btn-sm" onclick="renovarDocumento('${doc.id}')">Renovar agora</button>`
      });
    }
  });

  const tbodyCert = document.getElementById('lista-alertas-certidoes');
  tbodyCert.innerHTML = alertasCertidoes.length
    ? ''
    : '<tr><td colspan="4" style="color:#166534; font-weight:600;">Todas as certidões estão regulares e fora da janela crítica.</td></tr>';

  alertasCertidoes.forEach((a) => {
    tbodyCert.innerHTML += `<tr><td><strong>${a.nome}</strong></td><td>${a.venc}</td><td>${a.prazo}</td><td>${a.acao}</td></tr>`;
  });

  let totalContratado = 0;
  let totalEmpenhado = 0;

  const atasComStats = dados.atas.map((ata) => {
    totalContratado += ata.valorGlobalCentavos;
    const pedidosDaAta = dados.pedidos.filter((p) => p.ataId === ata.id);
    const empValor = pedidosDaAta.reduce((s, p) => s + p.valorCentavos, 0);
    totalEmpenhado += empValor;
    const saldo = ata.valorGlobalCentavos - empValor;
    const pct = Math.min(100, Math.round((empValor / ata.valorGlobalCentavos) * 100));

    return {
      ...ata,
      qtdPedidos: pedidosDaAta.length,
      empValor,
      saldo,
      pct
    };
  });

  const top6Atas = atasComStats
    .sort((a, b) => (b.qtdPedidos - a.qtdPedidos) || (b.empValor - a.empValor))
    .slice(0, 6);

  const tbodyTopAtas = document.getElementById('lista-top-atas');
  tbodyTopAtas.innerHTML = top6Atas.length
    ? ''
    : '<tr><td colspan="7" style="color:#6b7280;">Nenhuma ata ou contrato cadastrado ainda.</td></tr>';

  top6Atas.forEach((ata, index) => {
    tbodyTopAtas.innerHTML += `
      <tr>
        <td><span class="rank-circle">${index + 1}</span></td>
        <td><strong>${sanitizarTexto(ata.numero)}</strong><br/><small style="color:#6b7280;">${sanitizarTexto(ata.objeto)}</small></td>
        <td>${sanitizarTexto(ata.orgao)}</td>
        <td><span class="badge DARK-PILL">${ata.qtdPedidos} ${ata.qtdPedidos === 1 ? 'pedido' : 'pedidos'}</span></td>
        <td><div class="progress"><div class="progress-bar" style="width:${ata.pct}%"></div></div> <strong>${ata.pct}%</strong></td>
        <td><strong>${formatarBRL(ata.saldo)}</strong></td>
        <td><button class="btn-dark btn-sm" onclick="irParaPedidosAta('${ata.id}')">Ver Empenhos</button></td>
      </tr>`;
  });

  document.getElementById('kpi-semaforo').innerHTML = `<span class="badge ${stGeral}" style="font-size:16px; padding:8px 18px;">${stGeral}</span>`;
  document.getElementById('kpi-contratado').innerText = formatarBRL(totalContratado);
  document.getElementById('kpi-saldo').innerText = formatarBRL(totalContratado - totalEmpenhado);
}

function renderizarTudo() {
  renderizarDashboard();
  renderizarDocumentos();
  renderizarAtas();
}

// --- 7. CONTROLE DE TEMA (MODO CLARO / MODO ESCURO) ---

function aplicarTemaSalvo() {
  const tema = localStorage.getItem('licitadoc_tema') || 'light';
  document.documentElement.setAttribute('data-theme', tema);
  const btn = document.getElementById('btn-toggle-tema');
  if (btn) {
    btn.innerText = tema === 'dark' ? 'Modo Claro' : 'Modo Escuro';
  }
}

function alternarTema() {
  const atual = document.documentElement.getAttribute('data-theme') || 'light';
  const proximo = atual === 'dark' ? 'light' : 'dark';
  localStorage.setItem('licitadoc_tema', proximo);
  aplicarTemaSalvo();
}

aplicarTemaSalvo();