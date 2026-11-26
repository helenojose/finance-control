
<script setup>
import { computed, ref } from 'vue'
import { useFinanceStore } from '../stores/finance'
import PeriodMultiFilter from '../components/PeriodMultiFilter.vue'

const finance = useFinanceStore()
const mostrarFiltrosPeriodo = ref(false)

const hoje = new Date()
const mesesSelecionados = ref([`${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}`])
const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const nomeMes = computed(() => mesesSelecionados.value.map(key => `${meses[Number(key.slice(5))-1]} de ${key.slice(0,4)}`).join(', ') || 'Nenhum período selecionado')

const moeda = value => new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
}).format(value || 0)

function ultimoDiaMes(prefixo) {
  const [ano, mes] = prefixo.split('-').map(Number)
  const ultimoDia = new Date(ano, mes, 0).getDate()

  return `${prefixo}-${String(ultimoDia).padStart(2, '0')}`
}

// RESUMO AGREGADO DOS MESES SELECIONADOS
const resumosSelecionados = computed(() => mesesSelecionados.value.map(key => {
  const [y,m] = key.split('-').map(Number)
  return { key, resumo: finance.getMonthlySummary(y,m), ocorrencias: finance.getFutureBillOccurrences(`${key}-01`, ultimoDiaMes(key)) }
}))
const resumo = computed(() => {
  const valores = resumosSelecionados.value
  const base = valores.reduce((acc, row) => {
    acc.incomeReceived += Number(row.resumo.incomeReceived || 0)
    acc.incomeExpected += Number(row.resumo.incomeExpected || 0)
    acc.bills += Number(row.resumo.bills || 0)
    acc.cardInvoices += Number(row.resumo.cardInvoices || 0)
    acc.projectedBalance += Number(row.resumo.projectedBalance || 0)
    acc.futureBills += row.ocorrencias.filter(item => item.remaining > 0).reduce((sum,item)=>sum+Number(item.remaining||0),0)
    return acc
  }, {incomeReceived:0,incomeExpected:0,bills:0,cardInvoices:0,projectedBalance:0,futureBills:0})
  base.bills += base.futureBills
  base.projectedBalance -= base.futureBills
  return base
})
const saldoDisponivel = computed(() => {
  const latest = [...mesesSelecionados.value].sort().at(-1)
  if (!latest) return 0
  const [y,m] = latest.split('-').map(Number)
  return finance.getMonthlySummary(y,m).closingBalance
})
const saldoAberturaSelecionado = computed(() => {
  const earliest = [...mesesSelecionados.value].sort()[0]
  if (!earliest) return 0
  const [y,m] = earliest.split('-').map(Number)
  return finance.getMonthlySummary(y,m).openingBalance
})

// COMPOSIÇÃO DO SALDO NO PERÍODO SELECIONADO
const composicaoSaldo = computed(() => {
  const valores = resumosSelecionados.value
    .sort((a, b) => a.key.localeCompare(b.key))

  if (!valores.length) {
    return {
      abertura: 0,
      recebimentos: 0,
      pagamentos: 0,
      saldoFinal: 0
    }
  }

  const abertura = valores[0].resumo.openingBalance || 0

  const primeiroMes = valores[0].key

    const dataMesAnterior = new Date(
      Number(primeiroMes.slice(0, 4)),
      Number(primeiroMes.slice(5, 7)) - 2,
      1
    )

    const nomeMesAnterior = dataMesAnterior.toLocaleDateString('pt-BR', {
      month: 'long'
    })

  console.log('Meses selecionados:', valores.map(item => item.key))
  console.log('Saldo de abertura:', abertura)
  console.log('Resumo dos meses:', valores.map(item => item.resumo))

  const recebimentos = valores.reduce(
    (total, item) => total + Number(item.resumo.incomeReceived || 0),
    0
  )

  const resultadoPeriodo = valores.reduce(
    (total, item) => total + Number(item.resumo.monthNet || 0),
    0
  )

  const pagamentos = recebimentos - resultadoPeriodo

  return {
    abertura,
    recebimentos,
    pagamentos,
    saldoFinal: abertura + resultadoPeriodo,
    nomeMesAnterior
  }
})
const contasFuturasPendentes = computed(() => resumosSelecionados.value.flatMap(row => row.ocorrencias.filter(item => item.remaining > 0)))

// Despesas liquidadas por formas diretas (PIX, dinheiro, débito e transferência)
const contasPagasDiretas = computed(() => finance.transactions
  .filter(item => !item.cancelled && item.type === 'expense' && !item.cardId && mesesSelecionados.value.includes(item.date?.slice(0,7)) && (Number(item.amountPaid || 0) > 0 || item.status === 'paid'))
  .map(item => ({ ...item, paidValue: Number(item.amountPaid || (item.status === 'paid' ? item.amount : 0)) }))
  .sort((a,b) => b.date.localeCompare(a.date)))
const totalContasPagasDiretas = computed(() => contasPagasDiretas.value.reduce((sum,item)=>sum+item.paidValue,0))

// FATURAS

const proximasFaturas = computed(() =>
  finance.invoices
    .filter(invoice => invoice.remaining > 0 && mesesSelecionados.value.includes(invoice.month))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4)
)

// CONTAS A PAGAR

const proximasContas = computed(() => {
  const transacoesPendentes = finance.transactions
    .filter(item =>
      mesesSelecionados.value.includes(item.date?.slice(0,7)) &&
      item.type === 'expense' &&
      !item.cardId &&
      item.status !== 'paid' &&
      !item.cancelled &&
      (item.amount - (item.amountPaid || 0)) > 0
    )
    .map(item => ({
      id: item.id,
      description: item.description,
      dueDate: item.dueDate || item.date,
      remaining: item.amount - (item.amountPaid || 0),
      origem: 'Lançamento'
    }))

  const futurasPendentes = contasFuturasPendentes.value
    .map(item => ({
      id: item.id,
      description: item.description,
      dueDate: item.date,
      remaining: item.remaining,
      origem: 'Conta futura'
    }))

  return [...transacoesPendentes, ...futurasPendentes]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5)
})

// MOVIMENTAÇÕES

const ultimosLancamentos = computed(() =>
  [...finance.transactions]
    .filter(item => !item.cancelled && mesesSelecionados.value.includes(item.date?.slice(0,7)))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
)

// FORMATAÇÃO

function dataBR(data) {
  if (!data) return '--'

  const valor = String(data).substring(0, 10)

  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split('-')
    return `${dia}/${mes}/${ano}`
  }

  return '--'
}
</script>

<template>
  <div class="page-content">

    <div class="welcome">
      <div>
        <h1>Visão geral</h1>
        <p>Seu dinheiro organizado em um só lugar.</p>
      </div>

    </div>

    <div class="period-filter-toggle-wrap">
      <button type="button" class="period-filter-toggle" @click="mostrarFiltrosPeriodo = !mostrarFiltrosPeriodo">
        <span>⌕</span> {{ mostrarFiltrosPeriodo ? 'Ocultar filtros de período' : 'Filtrar período' }}
        <span class="period-filter-chevron">{{ mostrarFiltrosPeriodo ? '−' : '+' }}</span>
      </button>
      <PeriodMultiFilter v-if="mostrarFiltrosPeriodo" v-model="mesesSelecionados" label="Período do Dashboard" />
    </div>

    <section class="dashboard-hero">
      <div class="dashboard-hero-content">
        <span>DINHEIRO DISPONÍVEL REGISTRADO</span>

        <h2>{{ moeda(saldoDisponivel) }}</h2>

        <p>Composição financeira do período selecionado</p>

        <div class="hero-balance-breakdown">
          <div class="hero-balance-item">
            <span>Saldo que sobrou de {{ composicaoSaldo.nomeMesAnterior }}</span>
            <strong>{{ moeda(composicaoSaldo.abertura) }}</strong>
          </div>

          <div class="hero-balance-item">
            <span>Recebido no período</span>
            <strong class="hero-income">
              {{ moeda(composicaoSaldo.recebimentos) }}
            </strong>
          </div>

          <div class="hero-balance-item">
            <span>Pagamentos no período</span>
            <strong class="hero-expense">
                {{ moeda(composicaoSaldo.pagamentos) }}
            </strong>
          </div>
        </div>
      </div>

      <div class="hero-icon">
        <div class="hero-money-icon">R$</div>
      </div>
    </section>

    <section class="summary-grid">

      <article class="summary-card">
        <div class="card-top">Recebido no mês</div>
        <h2 class="positive">{{ moeda(resumo.incomeReceived) }}</h2>
        <small>Entradas confirmadas</small>
      </article>

      <article class="summary-card">
        <div class="card-top">A receber</div>
        <h2>{{ moeda(resumo.incomeExpected) }}</h2>
        <small>Receitas previstas</small>
      </article>

      <article class="summary-card">
        <div class="card-top">Contas pendentes</div>
        <h2 class="negative">{{ moeda(resumo.bills) }}</h2>
        <small>Inclui contas futuras</small>
      </article>

      <article class="summary-card">
        <div class="card-top">Contas pagas</div>
        <h2 class="positive">{{ moeda(totalContasPagasDiretas) }}</h2>
        <small>PIX, dinheiro, débito e transferência</small>
      </article>

    </section>

    <section class="dashboard-grid">

      <article class="panel">

        <div class="panel-header">
          <div>
            <h3>Resumo do período</h3>
            <p>{{ nomeMes }}</p>
          </div>
        </div>

        <div class="planning-line">
          <span>Recebido</span>
          <strong class="positive">
            {{ moeda(resumo.incomeReceived) }}
          </strong>
        </div>

        <div class="planning-line">
          <span>A receber</span>
          <strong>
            {{ moeda(resumo.incomeExpected) }}
          </strong>
        </div>

        <div class="planning-line">
          <span>Contas pendentes</span>
          <strong class="negative">
            {{ moeda(resumo.bills) }}
          </strong>
        </div>

        <div class="planning-line opening-balance-line">
          <span>Saldo de abertura (saldo trazido)</span>
          <strong>{{ moeda(saldoAberturaSelecionado) }}</strong>
        </div>

        <div class="balance-box">
          <small>Saldo acumulado ao final do período</small>
          <h2>{{ moeda(saldoDisponivel) }}</h2>
          <span>
            Entradas previstas menos compromissos pendentes
          </span>
        </div>

      </article>

      <article class="panel">

        <div class="panel-header">
          <div>
            <h3>Próximas faturas</h3>
            <p>Seus cartões de crédito</p>
          </div>
        </div>

        <div v-if="proximasFaturas.length" class="dashboard-invoices-scroll">

          <div
            v-for="invoice in proximasFaturas"
            :key="invoice.id"
            class="dashboard-list-item"
          >

            <div
              class="dashboard-list-icon"
              :style="{ background: invoice.color }"
            >
              <span>▣</span>
            </div>

            <div class="dashboard-list-info">
              <strong>{{ invoice.cardName }}</strong>
              <small>
                Vence em {{ dataBR(invoice.dueDate) }}
              </small>
            </div>

            <strong>{{ moeda(invoice.remaining) }}</strong>

          </div>

        </div>

        <div v-else class="empty-mini">
          Nenhuma fatura cadastrada.
        </div>

      </article>

    </section>

    <section class="dashboard-grid">

      <article class="panel">

        <div class="panel-header">
          <div>
            <h3>Contas a pagar</h3>
            <p>Despesas e contas futuras aguardando pagamento</p>
          </div>
        </div>

        <div v-if="proximasContas.length">

          <div
            v-for="item in proximasContas"
            :key="item.id"
            class="dashboard-list-item"
          >

            <div class="dashboard-list-icon neutral">
              R$
            </div>

            <div class="dashboard-list-info">
              <strong>{{ item.description }}</strong>
              <small>
                {{ item.origem }} · Vencimento:
                {{ dataBR(item.dueDate) }}
              </small>
            </div>

            <strong>{{ moeda(item.remaining) }}</strong>

          </div>

        </div>

        <div v-else class="empty-mini">
          Nenhuma conta pendente.
        </div>

      </article>

      <article class="panel">

        <div class="panel-header">
          <div>
            <h3>Últimas movimentações</h3>
            <p>Registros recentes</p>
          </div>
        </div>

        <div v-if="ultimosLancamentos.length">

          <div
            v-for="item in ultimosLancamentos"
            :key="item.id"
            class="dashboard-list-item"
          >

            <div class="dashboard-list-icon neutral">
              {{ item.type === 'income' ? '↗' : '↘' }}
            </div>

            <div class="dashboard-list-info">
              <strong>{{ item.description }}</strong>
              <small>
                {{ dataBR(item.date) }} · {{ item.category }}
              </small>
            </div>

            <strong
              :class="item.type === 'income' ? 'positive' : 'negative'"
            >
              {{ item.type === 'income' ? '+' : '-' }}
              {{ moeda(item.amount) }}
            </strong>

          </div>

        </div>

        <div v-else class="empty-mini">
          Nenhuma movimentação registrada.
        </div>

      </article>

    </section>

    <section class="panel dashboard-paid-panel">
      <div class="panel-header">
        <div><h3>Contas pagas</h3><p>Pagamentos por PIX, dinheiro, débito e transferência no período</p></div>
        <strong class="positive">{{ moeda(totalContasPagasDiretas) }}</strong>
      </div>
      <div v-if="contasPagasDiretas.length" class="dashboard-paid-list">
        <div v-for="item in contasPagasDiretas" :key="item.id" class="dashboard-list-item">
          <div class="dashboard-list-icon neutral">✓</div>
          <div class="dashboard-list-info"><strong>{{ item.description }}</strong><small>{{ dataBR(item.date) }} · {{ item.category || 'Outros' }} · {{ item.paymentMethod || 'Pagamento direto' }}</small></div>
          <strong class="negative">{{ moeda(item.paidValue) }}</strong>
        </div>
      </div>
      <div v-else class="empty-mini">Nenhuma conta paga por forma direta neste período.</div>
    </section>

    <footer class="footer">
      Finance Control · Organização financeira pessoal
    </footer>

  </div>
</template>
