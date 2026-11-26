
<script setup>
import { ref, computed } from 'vue'
import { useFinanceStore } from '../stores/finance'

const finance = useFinanceStore()

// FILTROS
const hoje = new Date()
const mesAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`

const filtroPeriodo = ref('mes')
const filtroMes = ref(mesAtual)
const filtroAno = ref(String(hoje.getFullYear()))
const filtroAnoMultimes = ref(String(hoje.getFullYear()))
const mesesSelecionados = ref([mesAtual])
const dataInicial = ref('')
const dataFinal = ref('')
const filtroCartao = ref('todos')
const filtroCategoria = ref('todos')
const filtroConta = ref('todos')

const periodos = [
  { value: 'mes', label: 'Mês' },
  { value: 'ano', label: 'Ano' },
  { value: 'multimes', label: 'Vários meses' },
  { value: 'personalizado', label: 'Personalizado' }
]

function formatarData(data) {
  if (!data) return '-'

  const dataObj = new Date(`${data}T00:00:00`)
  return dataObj.toLocaleDateString('pt-BR')
}

const cartoesDisponiveis = computed(() => finance.cards || [])

const nomesFormasPagamento = {
  cash: 'Dinheiro',
  pix: 'PIX',
  debit: 'Débito',
  card: 'Cartão de crédito',
  credit: 'Crédito',
  transfer: 'Transferência',
  boleto: 'Boleto'
}

const categoriasDisponiveis = computed(() => {
  const categorias = [
    ...(finance.transactions || []).map(item => item.category),
    ...(finance.futureBills || []).map(item => item.category)
  ]

  const normalizadas = new Map()

  categorias.filter(Boolean).forEach(categoria => {
    const nome = categoria.trim()
    const chave = nome.toLocaleLowerCase('pt-BR')

    if (!normalizadas.has(chave)) {
      normalizadas.set(
        chave,
        nome.charAt(0).toLocaleUpperCase('pt-BR') + nome.slice(1)
      )
    }
  })

  return [...normalizadas.values()].sort((a, b) =>
    a.localeCompare(b, 'pt-BR')
  )
})

const formasPagamentoDisponiveis = computed(() => {
  const formas = [
    ...(finance.transactions || []).map(item => item.paymentMethod),
    ...(finance.futureBills || []).map(item => item.paymentMethod)
  ]

  return [...new Set(formas.filter(Boolean))]
    .map(forma => ({
      value: forma,
      label: nomesFormasPagamento[forma] || forma
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
})

// UTILITÁRIOS
const hojeString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const hojeISO = hojeString()

function formatarValor(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  })
}

function normalizar(texto) {
  return String(texto || '').trim().toLocaleLowerCase('pt-BR')
}

function valorPagoTransacao(item) {
  if (item.cardId) return 0

  if (item.settlements?.length) {
    return item.settlements.reduce(
      (total, pagamento) => total + Number(pagamento.amount || 0),
      0
    )
  }

  if (item.status === 'paid') {
    return Number(item.amount || 0)
  }

  return Number(item.amountPaid || 0)
}

function valorRestanteTransacao(item) {
  if (item.cardId) return 0

  return Math.max(
    0,
    Number(item.amount || 0) - valorPagoTransacao(item)
  )
}

function statusTransacao(item) {
  if (item.cardId) {
    return finance.getTransactionStatus(item)
  }

  const pago = valorPagoTransacao(item)
  const restante = valorRestanteTransacao(item)

  if (restante <= 0.001) return 'paid'
  if (pago > 0) return 'partially_paid'

  const vencimento = item.dueDate || item.date

  if (vencimento && vencimento < hojeISO) return 'overdue'

  return 'pending'
}

function statusReceita(item) {
  const pago = valorPagoTransacao(item)
  const restante = valorRestanteTransacao(item)

  if (restante <= 0.001) return 'paid'
  if (pago > 0) return 'partially_paid'

  const vencimento = item.dueDate || item.date

  if (vencimento && vencimento < hojeISO) return 'overdue'

  return 'pending'
}

function obterLimites() {
  if (filtroPeriodo.value === 'mes') {
    const mes = filtroMes.value || mesAtual
    return {
      inicio: `${mes}-01`,
      fim: `${mes}-31`
    }
  }

  if (filtroPeriodo.value === 'ano') {
    const ano = filtroAno.value || String(hoje.getFullYear())
    return {
      inicio: `${ano}-01-01`,
      fim: `${ano}-12-31`
    }
  }

  return {
    inicio: dataInicial.value || '1900-01-01',
    fim: dataFinal.value || '2999-12-31'
  }
}

const limites = computed(() => obterLimites())

function dentroPeriodo(data) {
  if (!data) return false

  if (filtroPeriodo.value === 'multimes') {
    const mes = String(data).slice(0, 7)
    return mesesSelecionados.value.includes(mes)
  }

  return data >= limites.value.inicio &&
    data <= limites.value.fim
}

const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function alternarMesSelecionado(mes) {
  if (mesesSelecionados.value.includes(mes)) {
    mesesSelecionados.value = mesesSelecionados.value.filter(item => item !== mes)
  } else {
    mesesSelecionados.value = [...mesesSelecionados.value, mes].sort()
  }
}

function periodoTransacao(item) {
  if (item.cardId) {
    return item.invoiceMonth
      ? `${item.invoiceMonth}-01`
      : item.date
  }

  return item.date
}

function filtroComum(item) {
  if (filtroCategoria.value !== 'todos' &&
    normalizar(item.category) !== normalizar(filtroCategoria.value)) {
    return false
  }

  if (filtroConta.value !== 'todos' &&
    item.paymentMethod !== filtroConta.value) {
    return false
  }

  if (filtroCartao.value !== 'todos') {
    if (item.cardId !== filtroCartao.value) return false
  }

  return true
}

// LANÇAMENTOS DO PERÍODO
const transacoesPeriodo = computed(() =>
  (finance.transactions || []).filter(item =>
    !item.cancelled &&
    dentroPeriodo(periodoTransacao(item)) &&
    filtroComum(item)
  )
)

const receitasPeriodo = computed(() =>
  transacoesPeriodo.value.filter(item => item.type === 'income')
)

const despesasPeriodo = computed(() =>
  transacoesPeriodo.value.filter(item => item.type === 'expense')
)

// FATURAS
const faturasPeriodo = computed(() =>
  (finance.invoices || []).filter(invoice => {
    const data = `${invoice.month}-01`

    if (!dentroPeriodo(data)) return false

    if (filtroCartao.value !== 'todos' &&
      invoice.cardId !== filtroCartao.value) {
      return false
    }

    if (filtroCategoria.value !== 'todos') {
      const possuiCategoria = invoice.items.some(item =>
        normalizar(item.category) === normalizar(filtroCategoria.value)
      )

      if (!possuiCategoria) return false
    }

    if (filtroConta.value !== 'todos') {
      const possuiForma = invoice.items.some(item =>
        item.paymentMethod === filtroConta.value
      )

      if (!possuiForma) return false
    }

    return true
  })
)

// CONTAS FUTURAS
const ocorrenciasFuturas = computed(() => {
  const todas = finance.getFutureBillOccurrences(
    '1900-01-01',
    '2999-12-31'
  )

  return todas.filter(item =>
    dentroPeriodo(item.date) &&
    filtroComum(item)
  )
})

// RESUMO DE RECEITAS
const totalRecebido = computed(() =>
  receitasPeriodo.value.reduce((total, item) =>
    total + valorPagoTransacao(item), 0
  )
)

const totalAReceber = computed(() =>
  receitasPeriodo.value.reduce((total, item) =>
    total + valorRestanteTransacao(item), 0
  )
)

const receitasAtrasadas = computed(() =>
  receitasPeriodo.value
    .filter(item => statusReceita(item) === 'overdue')
    .reduce((total, item) =>
      total + valorRestanteTransacao(item), 0
    )
)

// DESPESAS NÃO CARTÃO
const despesasSemCartao = computed(() =>
  despesasPeriodo.value.filter(item => !item.cardId)
)

const totalDespesasPagas = computed(() =>
  despesasSemCartao.value.reduce((total, item) =>
    total + valorPagoTransacao(item), 0
  )
)

const totalDespesasPendentes = computed(() =>
  despesasSemCartao.value.reduce((total, item) =>
    total + valorRestanteTransacao(item), 0
  )
)

const despesasAtrasadas = computed(() =>
  despesasSemCartao.value
    .filter(item => statusTransacao(item) === 'overdue')
    .reduce((total, item) =>
      total + valorRestanteTransacao(item), 0
    )
)

const despesasParciais = computed(() =>
  despesasSemCartao.value
    .filter(item => statusTransacao(item) === 'partially_paid')
    .reduce((total, item) =>
      total + valorPagoTransacao(item), 0
    )
)

// CONTAS FUTURAS
const contasFuturasPagas = computed(() =>
  ocorrenciasFuturas.value.reduce((total, item) =>
    total + Number(item.paid || 0), 0
  )
)

const contasFuturasPendentes = computed(() =>
  ocorrenciasFuturas.value.reduce((total, item) =>
    total + Number(item.remaining || 0), 0
  )
)

const contasFuturasAtrasadas = computed(() =>
  ocorrenciasFuturas.value
    .filter(item => item.status === 'overdue')
    .reduce((total, item) =>
      total + Number(item.remaining || 0), 0
    )
)

const contasFuturasParciais = computed(() =>
  ocorrenciasFuturas.value
    .filter(item => item.status === 'partially_paid')
    .reduce((total, item) =>
      total + Number(item.paid || 0), 0
    )
)

// CARTÕES
const faturasPagas = computed(() =>
  faturasPeriodo.value
    .filter(item => item.status === 'paid')
    .reduce((total, item) =>
      total + item.total, 0
    )
)

const faturasAbertas = computed(() =>
  faturasPeriodo.value
    .filter(item => item.status === 'pending' || item.status === 'partially_paid')
    .reduce((total, item) =>
      total + item.remaining, 0
    )
)

const faturasVencidas = computed(() =>
  faturasPeriodo.value
    .filter(item => item.status === 'overdue')
    .reduce((total, item) =>
      total + item.remaining, 0
    )
)

const totalFaturas = computed(() =>
  faturasPeriodo.value.reduce((total, item) =>
    total + item.total, 0
  )
)

// TOTAL COMPROMETIDO
const totalDespesasPeriodo = computed(() => {
  const despesasSemCartao = despesasPeriodo.value
    .filter(item => !item.cardId)
    .reduce((total, item) =>
      total + Number(item.amount || 0), 0
    )

  const despesasCartao = despesasPeriodo.value
    .filter(item => item.cardId)
    .reduce((total, item) =>
      total + Number(item.amount || 0), 0
    )

  const contasFuturas = ocorrenciasFuturas.value
    .reduce((total, item) =>
      total + Number(item.amount || 0), 0
    )

  return despesasSemCartao + despesasCartao + contasFuturas
})

// RESULTADO
const resultadoPeriodo = computed(() =>
  totalRecebido.value - totalDespesasPagas.value -
  contasFuturasPagas.value - faturasPagas.value
)

const saldoAberturaRelatorio = computed(() => {
  let inicio = limites.value.inicio
  if (filtroPeriodo.value === 'multimes' && mesesSelecionados.value.length) {
    inicio = `${[...mesesSelecionados.value].sort()[0]}-01`
  }
  if (!inicio || inicio === '1900-01-01') return 0
  const antes = new Date(`${inicio}T00:00:00`)
  antes.setDate(antes.getDate() - 1)
  const data = `${antes.getFullYear()}-${String(antes.getMonth()+1).padStart(2,'0')}-${String(antes.getDate()).padStart(2,'0')}`
  return finance.getBalanceAt(data)
})
const saldoFinalRelatorio = computed(() => saldoAberturaRelatorio.value + resultadoPeriodo.value)

// TOTAL PAGAMENTOS PENDENTES
const totalCompromissosPendentes = computed(() =>
  totalDespesasPendentes.value +
  contasFuturasPendentes.value +
  faturasAbertas.value +
  faturasVencidas.value
)

// CATEGORIAS
const despesasPorCategoria = computed(() => {
  const grupos = new Map()

  function adicionar(categoria, valor) {
    const nome = categoria || 'Outros'
    const chave = normalizar(nome)

    if (!grupos.has(chave)) {
      grupos.set(chave, {
        categoria: nome,
        valor: 0
      })
    }

    grupos.get(chave).valor += valor
  }

  despesasPeriodo.value.forEach(item => {
    adicionar(item.category, Number(item.amount || 0))
  })

  ocorrenciasFuturas.value.forEach(item => {
    adicionar(item.category, Number(item.amount || 0))
  })

  return [...grupos.values()]
    .filter(item => item.valor > 0)
    .sort((a, b) => b.valor - a.valor)
})

const maiorCategoria = computed(() =>
  Math.max(
    1,
    ...despesasPorCategoria.value.map(item => item.valor)
  )
)

// DETALHAMENTO
const despesasDetalhadas = computed(() =>
  despesasPeriodo.value.filter(item => item.type === 'expense')
)

const totalReceitas = computed(() =>
  receitasPeriodo.value.reduce((total, item) =>
    total + Number(item.amount || 0), 0
  )
)

const totalDespesasNaoCartao = computed(() =>
  despesasSemCartao.value.reduce((total, item) =>
    total + Number(item.amount || 0), 0
  )
)

const totalContasFuturas = computed(() =>
  ocorrenciasFuturas.value.reduce((total, item) =>
    total + Number(item.amount || 0), 0
  )
)

function nomeCartao(cardId) {
  return finance.cards?.find(card => card.id === cardId)?.name || 'Cartão'
}

function statusLabel(status) {
  const labels = {
    paid: 'Pago',
    pending: 'Pendente',
    overdue: 'Vencido',
    partially_paid: 'Parcialmente pago'
  }

  return labels[status] || status
}

function statusClasse(status) {
  return {
    paid: 'reports-positive',
    pending: 'reports-warning',
    overdue: 'reports-negative',
    partially_paid: 'reports-warning'
  }[status] || ''
}

function percentual(valor) {
  if (!totalDespesasPeriodo.value) return 0

  return Math.min(
    100,
    (valor / totalDespesasPeriodo.value) * 100
  )
}

function limparFiltros() {
  filtroPeriodo.value = 'mes'
  filtroMes.value = mesAtual
  filtroAno.value = String(hoje.getFullYear())
  filtroAnoMultimes.value = String(hoje.getFullYear())
  mesesSelecionados.value = [mesAtual]
  dataInicial.value = ''
  dataFinal.value = ''
  filtroCartao.value = 'todos'
  filtroCategoria.value = 'todos'
  filtroConta.value = 'todos'
}
</script>

<template>
  <div class="reports-page">

    <!-- CABEÇALHO -->
    <div class="reports-header">
      <div>
        <h1>Relatórios</h1>
        <p>Analise suas receitas, despesas, contas e cartões.</p>
      </div>
    </div>

    <!-- FILTROS -->
    <section class="reports-panel">
      <div class="reports-panel-header reports-filter-header">
        <div>
          <h3>Filtros</h3>
          <p>Escolha o período e o que deseja analisar.</p>
        </div>
        <button class="reports-reset" @click="limparFiltros">Limpar filtros</button>
      </div>

      <div class="reports-filters">

        <div class="reports-filter">
          <label>Período</label>
          <select v-model="filtroPeriodo">
            <option
              v-for="item in periodos"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </div>

        <div v-if="filtroPeriodo === 'mes'" class="reports-filter">
          <label>Mês</label>
          <input type="month" v-model="filtroMes" />
        </div>

        <div v-if="filtroPeriodo === 'ano'" class="reports-filter">
          <label>Ano</label>
          <input
            type="number"
            v-model="filtroAno"
            min="2000"
            max="2100"
          />
        </div>

        <div v-if="filtroPeriodo === 'multimes'" class="reports-multimonth">
          <div class="reports-filter reports-multimonth-year">
            <label>Ano dos meses</label>
            <input type="number" v-model="filtroAnoMultimes" min="2000" max="2100" />
          </div>
          <div class="reports-month-grid">
            <button
              v-for="(nome, index) in nomesMeses"
              :key="nome"
              type="button"
              class="reports-month-chip"
              :class="{ selected: mesesSelecionados.includes(`${filtroAnoMultimes}-${String(index + 1).padStart(2, '0')}`) }"
              @click="alternarMesSelecionado(`${filtroAnoMultimes}-${String(index + 1).padStart(2, '0')}`)"
            >
              {{ nome }}
            </button>
          </div>
          <small>{{ mesesSelecionados.length }} mês(es) selecionado(s)</small>
        </div>

        <div v-if="filtroPeriodo === 'personalizado'" class="reports-filter">
          <label>Data inicial</label>
          <input type="date" v-model="dataInicial" />
        </div>

        <div v-if="filtroPeriodo === 'personalizado'" class="reports-filter">
          <label>Data final</label>
          <input type="date" v-model="dataFinal" />
        </div>

        <div class="reports-filter">
          <label>Cartão</label>
          <select v-model="filtroCartao">
            <option value="todos">Todos os cartões</option>
            <option
              v-for="cartao in cartoesDisponiveis"
              :key="cartao.id"
              :value="cartao.id"
            >
              {{ cartao.name }}
            </option>
          </select>
        </div>

        <div class="reports-filter">
          <label>Categoria</label>
          <select v-model="filtroCategoria">
            <option value="todos">Todas as categorias</option>
            <option
              v-for="categoria in categoriasDisponiveis"
              :key="categoria"
              :value="categoria"
            >
              {{ categoria }}
            </option>
          </select>
        </div>

        <div class="reports-filter">
          <label>Forma de pagamento</label>
          <select v-model="filtroConta">
            <option value="todos">Todas as formas</option>
            <option
              v-for="forma in formasPagamentoDisponiveis"
              :key="forma.value"
              :value="forma.value"
            >
              {{ forma.label }}
            </option>
          </select>
        </div>

      </div>

    </section>

    <!-- RESUMO PRINCIPAL -->
    <section class="reports-summary">

      <article class="reports-summary-card">
        <span class="reports-summary-icon income">↗</span>
        <div>
          <small>Total recebido</small>
          <h2>{{ formatarValor(totalRecebido) }}</h2>
          <p>Receitas liquidadas</p>
        </div>
      </article>

      <article class="reports-summary-card">
        <span class="reports-summary-icon expense">↘</span>
        <div>
          <small>Total pago</small>
          <h2>
            {{ formatarValor(
              totalDespesasPagas +
              contasFuturasPagas +
              faturasPagas
            ) }}
          </h2>
          <p>Pagamentos liquidados</p>
        </div>
      </article>

      <article class="reports-summary-card">
        <span class="reports-summary-icon pending">⌛</span>
        <div>
          <small>A pagar</small>
          <h2>{{ formatarValor(totalCompromissosPendentes) }}</h2>
          <p>Compromissos pendentes</p>
        </div>
      </article>

      <article class="reports-summary-card">
        <span class="reports-summary-icon receivable">⇧</span>
        <div>
          <small>A receber</small>
          <h2>{{ formatarValor(totalAReceber) }}</h2>
          <p>Receitas pendentes</p>
        </div>
      </article>

    </section>

    <!-- RESULTADO -->
    <section class="reports-panel">
      <div class="reports-panel-header">
        <div>
          <h3>Resultado do período</h3>
          <p>Receitas recebidas menos pagamentos realizados.</p>
        </div>
      </div>

      <div class="reports-result">
        <div>
          <span>Resultado</span>
          <h2 :class="resultadoPeriodo >= 0 ? 'reports-positive' : 'reports-negative'">
            {{ formatarValor(resultadoPeriodo) }}
          </h2>
          <p>Saldo de abertura e movimentação do período</p>
        </div>

        <div class="reports-result-placeholder">
          <div class="reports-result-numbers">
            <div>
              <small>Recebido</small>
              <strong class="reports-positive">
                {{ formatarValor(totalRecebido) }}
              </strong>
            </div>
            <div>
              <small>Saldo que sobrou do mês anterior</small>
              <strong>{{ formatarValor(saldoAberturaRelatorio) }}</strong>
            </div>
            <div>
              <small>Saldo final acumulado</small>
              <strong :class="saldoFinalRelatorio >= 0 ? 'reports-positive' : 'reports-negative'">{{ formatarValor(saldoFinalRelatorio) }}</strong>
            </div>
            <div>
              <small>Pago</small>
              <strong class="reports-negative">
                {{ formatarValor(
                  totalDespesasPagas +
                  contasFuturasPagas +
                  faturasPagas
                ) }}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- CARTÕES -->
    <section class="reports-panel">
      <div class="reports-panel-header">
        <div>
          <h3>Cartões de crédito</h3>
          <p>Resumo das faturas do período.</p>
        </div>
      </div>

      <div class="reports-cards-summary">
        <article>
          <small>Faturas pagas</small>
          <strong class="reports-positive">
            {{ formatarValor(faturasPagas) }}
          </strong>
        </article>

        <article>
          <small>Faturas abertas</small>
          <strong class="reports-warning">
            {{ formatarValor(faturasAbertas) }}
          </strong>
        </article>

        <article>
          <small>Faturas vencidas</small>
          <strong class="reports-negative">
            {{ formatarValor(faturasVencidas) }}
          </strong>
        </article>

        <article>
          <small>Total das faturas</small>
          <strong>{{ formatarValor(totalFaturas) }}</strong>
        </article>
      </div>

      <div v-if="faturasPeriodo.length" class="reports-detail-list">
        <article
          v-for="fatura in faturasPeriodo"
          :key="fatura.id"
          class="reports-detail-item"
        >
          <div>
            <strong>{{ fatura.cardName }}</strong>
            <small>
              Fatura {{ fatura.month }} · Vencimento {{ formatarData(fatura.dueDate) }}
            </small>
          </div>

          <div class="reports-detail-values">
            <strong>{{ formatarValor(fatura.total) }}</strong>
            <small :class="statusClasse(fatura.status)">
              {{ statusLabel(fatura.status) }}
              <template v-if="fatura.remaining > 0">
                · Restante {{ formatarValor(fatura.remaining) }}
              </template>
            </small>
          </div>
        </article>
      </div>

      <div v-else class="reports-empty">
        Nenhuma fatura encontrada para este período e filtros.
      </div>
    </section>

    <!-- CONTAS -->
    <section class="reports-panel">
      <div class="reports-panel-header">
        <div>
          <h3>Contas</h3>
          <p>Contas pagas e compromissos pendentes.</p>
        </div>
      </div>

      <div class="reports-cards-summary">
        <article>
          <small>Contas pagas</small>
          <strong class="reports-positive">
            {{ formatarValor(totalDespesasPagas + contasFuturasPagas) }}
          </strong>
        </article>

        <article>
          <small>Contas pendentes</small>
          <strong class="reports-warning">
            {{ formatarValor(totalDespesasPendentes + contasFuturasPendentes) }}
          </strong>
        </article>

        <article>
          <small>Contas vencidas</small>
          <strong class="reports-negative">
            {{ formatarValor(despesasAtrasadas + contasFuturasAtrasadas) }}
          </strong>
        </article>

        <article>
          <small>Pagamentos parciais</small>
          <strong>
            {{ formatarValor(despesasParciais + contasFuturasParciais) }}
          </strong>
        </article>
      </div>

      <div class="reports-list-section-heading"><span class="reports-section-mark">◈</span><div><h4>Contas de lançamentos</h4><p>Despesas registradas diretamente nos lançamentos</p></div></div>

      <div v-if="despesasSemCartao.length" class="reports-detail-list">
        <article
          v-for="item in despesasSemCartao"
          :key="item.id"
          class="reports-detail-item"
        >
          <div>
            <strong>{{ item.description }}</strong>
            <small>
              {{ item.category || 'Outros' }} · {{ formatarData(item.date) }}
            </small>
          </div>

          <div class="reports-detail-values">
            <strong>{{ formatarValor(item.amount) }}</strong>
            <small :class="statusClasse(statusTransacao(item))">
              {{ statusLabel(statusTransacao(item)) }}
              <template v-if="valorRestanteTransacao(item) > 0">
                · Restante {{ formatarValor(valorRestanteTransacao(item)) }}
              </template>
            </small>
          </div>
        </article>
      </div>

      <div v-else class="reports-empty">
        Nenhum lançamento de despesa encontrado.
      </div>

      <div class="reports-list-section-heading"><span class="reports-section-mark">◷</span><div><h4>Contas futuras</h4><p>Compromissos programados no período</p></div></div>

      <div v-if="ocorrenciasFuturas.length" class="reports-detail-list">
        <article
          v-for="item in ocorrenciasFuturas"
          :key="item.id"
          class="reports-detail-item"
        >
          <div>
            <strong>{{ item.description }}</strong>
            <small>{{ item.category || 'Outros' }} · {{ formatarData(item.date) }}</small>
          </div>

          <div class="reports-detail-values">
            <strong>{{ formatarValor(item.amount) }}</strong>
            <small :class="statusClasse(item.status)">
              {{ statusLabel(item.status) }}
              <template v-if="item.remaining > 0">
                · Restante {{ formatarValor(item.remaining) }}
              </template>
            </small>
          </div>
        </article>
      </div>

      <div v-else class="reports-empty">
        Nenhuma conta futura encontrada para este período.
      </div>
    </section>

    <!-- RECEITAS -->
    <section class="reports-panel">
      <div class="reports-panel-header">
        <div>
          <h3>Receitas</h3>
          <p>Valores recebidos e ainda pendentes.</p>
        </div>
      </div>

      <div class="reports-cards-summary">
        <article>
          <small>Recebidas</small>
          <strong class="reports-positive">
            {{ formatarValor(totalRecebido) }}
          </strong>
        </article>

        <article>
          <small>A receber</small>
          <strong class="reports-warning">
            {{ formatarValor(totalAReceber) }}
          </strong>
        </article>

        <article>
          <small>Atrasadas</small>
          <strong class="reports-negative">
            {{ formatarValor(receitasAtrasadas) }}
          </strong>
        </article>
      </div>

      <div v-if="receitasPeriodo.length" class="reports-detail-list">
        <article
          v-for="item in receitasPeriodo"
          :key="item.id"
          class="reports-detail-item"
        >
          <div>
            <strong>{{ item.description }}</strong>
            <small>{{ item.category || 'Outros' }} · {{ formatarData(item.date) }}</small>
          </div>

          <div class="reports-detail-values">
            <strong>{{ formatarValor(item.amount) }}</strong>
            <small :class="statusClasse(statusReceita(item))">
              {{ statusLabel(statusReceita(item)) }}
            </small>
          </div>
        </article>
      </div>

      <div v-else class="reports-empty">
        Nenhuma receita encontrada para este período.
      </div>
    </section>

    <!-- CATEGORIAS -->
    <section class="reports-panel">
      <div class="reports-panel-header">
        <div>
          <h3>Despesas por categoria</h3>
          <p>Entenda onde seu dinheiro está sendo direcionado.</p>
        </div>
      </div>

      <div v-if="despesasPorCategoria.length" class="reports-category-list">
        <article
          v-for="item in despesasPorCategoria"
          :key="item.categoria"
          class="reports-category-row"
        >
          <div class="reports-category-top">
            <strong>{{ item.categoria }}</strong>
            <span>{{ formatarValor(item.valor) }}</span>
          </div>

          <div class="reports-category-bar">
            <div
              class="reports-category-bar-fill"
              :style="{ width: (item.valor / maiorCategoria * 100) + '%' }"
            ></div>
          </div>

          <small>
            {{ percentual(item.valor).toFixed(1) }}% do total do período
          </small>
        </article>
      </div>

      <div v-else class="reports-empty">
        Nenhuma despesa encontrada para agrupar.
      </div>
    </section>

    <!-- VISÃO GERAL -->
    <section class="reports-panel">
      <div class="reports-panel-header">
        <div>
          <h3>Visão geral</h3>
          <p>Valores totais movimentados no período.</p>
        </div>
      </div>

      <div class="reports-cards-summary">
        <article>
          <small>Total de receitas</small>
          <strong class="reports-positive">
            {{ formatarValor(totalReceitas) }}
          </strong>
        </article>

        <article>
          <small>Despesas sem cartão</small>
          <strong>
            {{ formatarValor(totalDespesasNaoCartao) }}
          </strong>
        </article>

        <article>
          <small>Compras no cartão</small>
          <strong>
            {{ formatarValor(
              despesasPeriodo
                .filter(item => item.cardId)
                .reduce((total, item) => total + item.amount, 0)
            ) }}
          </strong>
        </article>

        <article>
          <small>Contas futuras</small>
          <strong>
            {{ formatarValor(totalContasFuturas) }}
          </strong>
        </article>
      </div>
    </section>

    <footer class="reports-footer">
      Finance · Relatórios financeiros
    </footer>

  </div>
</template>


