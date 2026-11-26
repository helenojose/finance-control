
<script setup>
import { ref, computed } from 'vue'
import { useFinanceStore } from '../stores/finance'

const finance = useFinanceStore()

const periodo = ref(3)

const meses = [
  { value: 1, label: '1 mês' },
  { value: 3, label: '3 meses' },
  { value: 6, label: '6 meses' },
  { value: 12, label: '12 meses' },
]

function formatarMoeda(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor || 0)
}

function adicionarMeses(data, quantidade) {
  const [ano, mes] = data.split('-').map(Number)
  const novaData = new Date(ano, mes - 1 + quantidade, 1)

  return `${novaData.getFullYear()}-${String(
    novaData.getMonth() + 1
  ).padStart(2, '0')}`
}

function primeiroDia(mes) {
  return `${mes}-01`
}

function ultimoDia(mes) {
  const [ano, numeroMes] = mes.split('-').map(Number)
  const dia = new Date(ano, numeroMes, 0).getDate()

  return `${mes}-${String(dia).padStart(2, '0')}`
}

function nomeMes(mes) {
  const [ano, numeroMes] = mes.split('-').map(Number)

  return new Date(ano, numeroMes - 1, 1)
    .toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    })
}

const mesAtual = computed(() => {
  const hoje = new Date()

  return `${hoje.getFullYear()}-${String(
    hoje.getMonth() + 1
  ).padStart(2, '0')}`
})

const mesesProjetados = computed(() => {
  const resultado = []

  for (let i = 1; i <= periodo.value; i++) {
    const mes = adicionarMeses(mesAtual.value, i)

    resultado.push({
      mes,
      nome: nomeMes(mes),
      receitas: 0,
      despesas: 0,
      contas: 0,
      faturas: 0,
      saldo: 0,
    })
  }

  return resultado
})

const planejamento = computed(() => {
  const resultado = mesesProjetados.value.map(item => ({
    ...item,
  }))

  // RECEITAS E DESPESAS FORA DO CARTÃO

  for (const transaction of finance.transactions || []) {
    if (transaction.cancelled) continue

    if (!transaction.date) continue

    const mesReferencia = transaction.date.slice(0, 7)

    const mes = resultado.find(item =>
      item.mes === mesReferencia
    )

    if (!mes) continue

    const valor = Number(transaction.amount || 0)
    const valorPago = Number(transaction.amountPaid || 0)
    const restante = Math.max(0, valor - valorPago)

    // Receitas que ainda não foram recebidas.
    if (
      transaction.type === 'income' &&
      transaction.status !== 'paid'
    ) {
      mes.receitas += restante
    }

    // Despesas fora do cartão que ainda estão pendentes.
    if (
      transaction.type === 'expense' &&
      !transaction.cardId &&
      transaction.status !== 'paid'
    ) {
      mes.despesas += restante
    }
  }

  // FATURAS DE CARTÃO
  // Considera o vencimento real e o valor restante.

  for (const invoice of finance.invoices || []) {
    if (!invoice.dueDate) continue

    const mesReferencia = invoice.dueDate.slice(0, 7)

    const mes = resultado.find(item =>
      item.mes === mesReferencia
    )

    if (!mes) continue

    const restante = Number(invoice.remaining || 0)

    mes.faturas += Math.max(restante, 0)
  }

  // CONTAS FUTURAS
  // A Store já desconta os pagamentos realizados.

  if (typeof finance.getFutureBillOccurrences === 'function') {
    if (resultado.length > 0) {
      const inicio = primeiroDia(resultado[0].mes)
      const fim = ultimoDia(resultado[resultado.length - 1].mes)

      const ocorrencias = finance.getFutureBillOccurrences(
        inicio,
        fim
      ) || []

      for (const conta of ocorrencias) {
        const dataConta = conta.date || conta.dueDate

        if (!dataConta) continue

        const mesReferencia = dataConta.slice(0, 7)

        const mes = resultado.find(item =>
          item.mes === mesReferencia
        )

        if (!mes) continue

        const restante = Number(conta.remaining || 0)

        mes.contas += Math.max(restante, 0)
      }
    }
  }

let acumulado = 0

    return resultado.map(item => {
    const despesasTotais =
        item.despesas + item.faturas + item.contas

    const saldo =
        item.receitas - despesasTotais

    acumulado += saldo

    return {
        ...item,
        despesasTotais,
        saldo,
        saldoAcumulado: acumulado,
    }
    })
})

const totalReceitas = computed(() =>
  planejamento.value.reduce(
    (total, mes) => total + mes.receitas,
    0
  )
)

const totalDespesas = computed(() =>
  planejamento.value.reduce(
    (total, mes) => total + mes.despesasTotais,
    0
  )
)

const saldoPeriodo = computed(() =>
  totalReceitas.value - totalDespesas.value
)

const comprometimento = computed(() => {
  if (!totalReceitas.value) return 0

  return Math.round(
    (totalDespesas.value / totalReceitas.value) * 100
  )
})

const maiorValorGrafico = computed(() => {
  const valores = planejamento.value.map(item =>
    Math.max(item.receitas, item.despesasTotais, 0)
  )

  return Math.max(...valores, 1)
})

const possuiDados = computed(() =>
  planejamento.value.some(item =>
    item.receitas > 0 || item.despesasTotais > 0
  )
)
</script>

<template>
  <div class="planning-page">

    <div class="planning-header">
      <div>
        <h1>Planejamento</h1>
        <p>
          Acompanhe e organize sua vida financeira.
        </p>
      </div>
    </div>

    <!-- PERÍODO -->

    <section class="planning-period">
      <div>
        <strong>Período de projeção</strong>
        <p>Escolha quanto deseja visualizar.</p>
      </div>

      <div class="planning-period-options">
        <button
          v-for="item in meses"
          :key="item.value"
          :class="{ active: periodo === item.value }"
          @click="periodo = item.value"
        >
          {{ item.label }}
        </button>
      </div>
    </section>

    <!-- INDICADORES -->

    <section class="planning-summary">

      <article class="planning-card">
        <div class="planning-card-label">
          Receitas previstas
        </div>

        <h2 class="planning-positive">
          {{ formatarMoeda(totalReceitas) }}
        </h2>

        <small>Receitas ainda não recebidas</small>
      </article>

      <article class="planning-card">
        <div class="planning-card-label">
          Despesas previstas
        </div>

        <h2 class="planning-negative">
          {{ formatarMoeda(totalDespesas) }}
        </h2>

        <small>Contas, despesas e faturas pendentes</small>
      </article>

      <article class="planning-card">
        <div class="planning-card-label">
          Resultado do período
        </div>

        <h2
          :class="saldoPeriodo >= 0
            ? 'planning-positive'
            : 'planning-negative'"
        >
          {{ formatarMoeda(saldoPeriodo) }}
        </h2>

        <small>Receitas menos compromissos</small>
      </article>

      <article class="planning-card">
        <div class="planning-card-label">
          Comprometimento
        </div>

        <h2>{{ comprometimento }}%</h2>

        <small>
          Despesas em relação às receitas previstas
        </small>
      </article>

    </section>

    <!-- GRÁFICO -->

    <section class="planning-panel">

      <div class="planning-panel-header">
        <div>
          <h3>Visão mensal</h3>
          <p>Compare receitas e compromissos futuros.</p>
        </div>
      </div>

      <div
        v-if="possuiDados"
        class="planning-chart"
      >

        <div
          v-for="item in planejamento"
          :key="item.mes"
          class="planning-chart-month"
        >

          <div class="planning-chart-bars">

            <div
              class="planning-bar planning-bar-income"
              :style="{
                height: `${item.receitas > 0
                  ? Math.max(
                      (item.receitas / maiorValorGrafico) * 100,
                      5
                    )
                  : 0}%`
              }"
              :title="'Receitas: ' + formatarMoeda(item.receitas)"
            ></div>

            <div
              class="planning-bar planning-bar-expense"
              :style="{
                height: `${item.despesasTotais > 0
                  ? Math.max(
                      (item.despesasTotais / maiorValorGrafico) * 100,
                      5
                    )
                  : 0}%`
              }"
              :title="'Despesas: ' + formatarMoeda(item.despesasTotais)"
            ></div>

          </div>

          <span class="planning-chart-label">
            {{ item.nome }}
          </span>

        </div>

      </div>

      <div
        v-else
        class="planning-empty"
      >
        <div class="planning-empty-icon">⌁</div>

        <strong>Nenhuma projeção disponível</strong>

        <p>
          Ainda não existem receitas ou compromissos registrados
          para o período selecionado.
        </p>
      </div>

      <div class="planning-chart-legend">
        <span>
          <i class="planning-legend-income"></i>
          Receitas
        </span>

        <span>
          <i class="planning-legend-expense"></i>
          Despesas
        </span>
      </div>

    </section>

    <!-- RESUMO MENSAL -->

    <section class="planning-panel">

      <div class="planning-panel-header">
        <div>
          <h3>Resumo mês a mês</h3>
          <p>Detalhamento de cada período.</p>
        </div>
      </div>

      <div class="planning-month-list">

        <article
          v-for="item in planejamento"
          :key="item.mes"
          class="planning-month-item"
        >

          <div class="planning-month-title">
            <strong>{{ item.nome }}</strong>

            <span
              :class="item.saldo >= 0
                ? 'planning-positive'
                : 'planning-negative'"
            >
              {{ formatarMoeda(item.saldo) }}
            </span>
          </div>

          <div class="planning-month-details">

            <div>
              <span>Receitas</span>
              <strong class="planning-positive">
                {{ formatarMoeda(item.receitas) }}
              </strong>
            </div>

            <div>
              <span>Despesas</span>
              <strong class="planning-negative">
                {{ formatarMoeda(item.despesas) }}
              </strong>
            </div>

            <div>
              <span>Faturas</span>
              <strong>
                {{ formatarMoeda(item.faturas) }}
              </strong>
            </div>

            <div>
              <span>Contas futuras</span>
              <strong>
                {{ formatarMoeda(item.contas) }}
              </strong>
            </div>

          </div>    

          <div class="planning-accumulated">
            <span>Variação acumulada no período</span>

            <strong
                :class="item.saldoAcumulado >= 0
                ? 'planning-positive'
                : 'planning-negative'"
            >
                {{ formatarMoeda(item.saldoAcumulado) }}
            </strong>
            </div>

        </article>

      </div>

    </section>

    <!-- AVISO -->

    <div class="planning-disclaimer">
      <strong>Projeção financeira</strong>

      <p>
        Os valores representam uma estimativa de receitas e
        compromissos no período selecionado. O resultado não
        representa o saldo bancário real, pois o sistema ainda
        não possui um saldo inicial configurado. Pagamentos
        registrados são considerados para evitar que valores
        já liquidados sejam projetados novamente.
      </p>
    </div>

  </div>
</template>
