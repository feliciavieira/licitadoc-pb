# Relatório Final de Entrega, Qualidade e Governança (TP5) — LicitaDoc

## 1. Automação da Entrega Contínua (Pipeline CI/CD)

Para eliminar etapas manuais de validação e publicação, foi configurado um pipeline automatizado via **GitHub Actions** em `.github/workflows/ci-cd.yml`, disparado automaticamente a cada `push` ou `pull_request` na branch `main`.

### Etapas do Pipeline e Garantias

| Etapa | O que executa | O que verifica ou garante |
| :--- | :--- | :--- |
| **1. Checkout e Ambiente** | Baixa o código-fonte e inicializa o runtime Node.js 20 em ambiente Linux limpo. | Garante reprodutibilidade do ambiente sem dependência da máquina local. |
| **2. Verificação de Build Estático** | Valida a presença e integridade de `index.html`, `css/style.css` e `js/app.js`. | Impede deploy quebrado por arquivos ausentes ou caminhos inválidos. |
| **3. Testes Automatizados** | Executa a suíte `npm test` (`tests/incremento.test.ts`). | Garante que o semáforo documental (UTC-3), trava de saldo em centavos e isolamento multi-tenant não sofreram regressão. |
| **4. Empacotamento (`dist`)** | Isola apenas os arquivos necessários para o cliente final (`index.html`, `css/`, `js/`). | Evita expor documentação interna, arquivos de teste ou configurações de desenvolvimento em produção. |
| **5. Deploy Contínuo** | Publica o artefato validado diretamente no **GitHub Pages** (apenas se o job anterior passar). | Garante que nenhuma alteração chegue ao usuário final sem passar pelos testes automatizados. |

---

## 2. Avaliação Crítica de Riscos de Segurança e Qualidade (Componentes Gerados por IA)

Ao longo do desenvolvimento apoiado por IA (TP3 a TP5), os componentes gerados passaram por inspeção manual antes da integração. Abaixo estão os principais riscos identificados e as mitigações aplicadas no código:

| Componente / Área | Risco Identificado na Geração Inicial por IA | Severidade | Mitigação Concreta Implementada |
| :--- | :--- | :--- | :--- |
| **Autenticação (`js/app.js`)** | A primeira versão armazenava a senha cadastrada em texto puro (`senha: "123456"`) no `localStorage`, expondo credenciais a qualquer script ou inspeção local. | Alta | Implementação de hash criptográfico via Web Crypto API (`gerarHashSenha` com SHA-256 + salt) antes de persistir ou comparar credenciais. |
| **Renderização de Tabelas (`js/app.js`)** | Inserção direta de strings digitadas pelo usuário (nome de órgão, objeto da ata, certidão) via `innerHTML`, criando vulnerabilidade de XSS armazenado. | Alta | Criação da função `sanitizarTexto()` utilizando `textContent` para escapar caracteres HTML antes de renderizar qualquer dado nas tabelas. |
| **Isolamento Multi-Tenant (`tenantGuard.ts` / `app.js`)** | Risco de vazamento de dados entre empresas caso o identificador da sessão não fosse validado antes da leitura do armazenamento. | Alta | Segmentação obrigatória das chaves por ID da empresa (`licitadoc_data_<empresaId>`) e bloqueio de leitura quando `empresaAtual` é nulo. |
| **Cálculos Financeiros e Datas** | Uso inicial de ponto flutuante (`float`) para valores em reais e datas sem fuso horário explícito, gerando risco de centavos quebrados ou virada de dia antecipada. | Média | Conversão de todos os valores monetários para inteiros em centavos (`valorCentavos`) e fixação do fuso `America/Sao_Paulo` (`-03:00`) no cálculo de vencimentos. |
| **Limitação Arquitetural (MVP Front-end)** | Como o MVP opera 100% no navegador (`localStorage`), o 2FA e o controle de sessão não possuem validação server-side real. | Média | Documentado como dívida técnica controlada para a fase de migração para backend REST com JWT e envio real de e-mail transacional. |

---

## 3. Métricas de Fluxo, Progresso e Gestão (TP1 ao TP5)

A evolução do projeto foi acompanhada ao longo de **4 Sprints** (totalizando 13 itens priorizados no backlog via MoSCoW, dos quais 11 pertenciam ao escopo do MVP: 8 *Must Have* e 3 *Should Have*).

### Indicadores de Fluxo e Capacidade de Entrega

* **Velocity Média:** **10,5 pontos por Sprint** (42 story points entregues ao longo das 4 sprints, concluindo 100% dos itens *Must Have* e *Should Have*).
* **Cycle Time Médio (por item de backlog):**
  * Itens de interface e filtros (`BL-04`, `BL-07`, `BL-11`): **1,2 dia**.
  * Itens com regras críticas de domínio e validação (`BL-01`, `BL-03`, `BL-06`): **2,5 dias** (devido ao ciclo de escrita de especificação, geração assistida, revisão de segurança e testes unitários).
* **Taxa de Retrabalho / Defeitos Pós-Revisão:** **18%** (2 ajustes relevantes identificados na revisão humana: correção de hash de senha na conta demo e eliminação de duplicação de estrutura HTML).

### Evolução Consolidada por Etapa (Burndown de Escopo)

| Fase / Sprint | Entregas Concluídas | Pontos Entregues | Pontos Restantes (MVP) | Indicador de Gestão / Valor Agregado |
| :--- | :--- | :---: | :---: | :--- |
| **TP1 / TP2 (Descoberta)** | Mapeamento de jornada, requisitos e protótipo de baixa fidelidade | — | 42 pts | Validação do problema real com empresa licitante (evitar inabilitação por certidão vencida). |
| **Sprint 1 (TP3)** | `BL-01`, `BL-02`, `BL-03` (Login/2FA, Certidões e Semáforo) | 13 pts | 29 pts | Redução do tempo de conferência documental de manual para visualização imediata. |
| **Sprint 2 (TP3/TP4)** | `BL-04`, `BL-05`, `BL-06` (Filtros, Atas e Trava de Empenho) | 13 pts | 16 pts | Bloqueio preventivo de 100% dos empenhos acima do saldo contratual disponível. |
| **Sprint 3 (TP4)** | `BL-07`, `BL-08`, `BL-09` (Status rápido, Alertas $\le 15$d e Renovação) | 8 pts | 8 pts | Alerta antecipado de 15 dias para renovação de certidões críticas (FGTS, Receita, Municipal). |
| **Sprint 4 (TP4/TP5)** | `BL-10`, `BL-11` + Pipeline CI/CD e Dark Mode | 8 pts | **0 pts (100% MVP)** | Visão executiva consolidada (Top 6 contratos mais pedidos + Central de Certidões) publicada automaticamente. |

---

## 4. Governança, Revisão Humana e Histórico de Decisões

### Políticas de Governança para Automações Críticas

Para garantir operação segura após a entrega do produto, ficam estabelecidas três regras obrigatórias de supervisão humana (*Human-in-the-Loop*):

1. **Bloqueio de Empenho por Saldo (`BL-06`):** A trava automática impede lançamentos acima do saldo global da Ata. Caso ocorra aditivo contratual ou reequilíbrio econômico-financeiro, **apenas um gestor autorizado** pode editar o valor global após anexar o termo aditivo oficial.
2. **Alertas e Mudança de Status Documental (`BL-03` / `BL-08`):** O sistema sinaliza automaticamente o status `ATENCAO` ($\le 15$ dias) e `IRREGULAR` ($< 0$ dias), mas **não envia nem protocola certidões automaticamente** em portais públicos. A emissão e conferência de autenticidade da nova certidão exigem validação humana antes do registro da renovação (`BL-09`).
3. **Evolução Futura de OCR com IA (`BL-12` — *Could Have*):** Quando a leitura automática de PDFs de empenhos/certidões for ativada em versões futuras, os campos extraídos (datas de validade e valores) deverão passar por tela de confirmação humana obrigatória antes de gravar no banco de dados.

### Histórico de Decisões Técnicas e de Gestão (TP1 ao TP5)

* **TP1 (Imersão e Jornada):** Decidiu-se focar o produto em pequenas e médias empresas fornecedoras do setor público, priorizando dois pontos críticos da jornada: perda de prazos de certidões e falta de controle de saldo em Atas de Registro de Preços.
* **TP2 (Arquitetura e Backlog):** Adoção da priorização **MoSCoW** para enxugar o MVP, postergando integrações complexas com APIs governamentais (`BL-13` — *Won't Have*) e OCR (`BL-12` — *Could Have*) para garantir entrega funcional dentro do prazo.
* **TP3 (Especificação Rastreável):** Adoção de **Desenvolvimento Guiado por Especificação (SDD)**, estruturando critérios de aceite (`SPEC-01` a `SPEC-07`) com regras explícitas de cálculo em centavos e fuso horário `UTC-3`.
* **TP4 (Modularização, Testes e UI):** Separação da arquitetura entre regras puras testáveis em TypeScript (`src/domain/`, `src/security/`, `tests/`) e interface web desacoplada (`index.html`, `css/style.css`, `js/app.js`), incluindo suporte a Modo Claro/Escuro, hash de senha e sanitização XSS.
* **TP5 (Entrega Contínua e Governança):** Implementação de pipeline CI/CD no GitHub Actions para automação de testes e deploy no GitHub Pages, consolidando métricas de engenharia e regras de supervisão humana.