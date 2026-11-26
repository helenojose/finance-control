
<script setup>
import { ref, computed } from 'vue'
import { useFinanceStore } from '../stores/finance'
import PeriodMultiFilter from '../components/PeriodMultiFilter.vue'

const finance = useFinanceStore()
const mostrarFiltrosPeriodo = ref(false)

const mostrarFormulario = ref(false)
const filtroTipo = ref('todos')
const busca = ref('')
const erro = ref('')

function dataAtual() {
  const hoje = new Date()
  const ano = hoje.getFullYear()
  const mes = String(hoje.getMonth() + 1).padStart(2, '0')
  const dia = String(hoje.getDate()).padStart(2, '0')

  return `${ano}-${mes}-${dia}`
}

function formularioInicial() {
  return {
    description: '',
    type: 'expense',
    amount: '',
    category: 'Alimentação',
    date: dataAtual(),
    paymentMethod: 'card',
    cardId: '',
    installments: 1,
    status: 'pending',
    notes: ''
  }
}

const form = ref(formularioInicial())

// FILTRO DE PERÍODO COMPARTILHADO
const hoje = new Date()
const mesesSelecionados = ref([`${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}`])

// CATEGORIAS

const categorias = computed(() =>
  form.value.type === 'income'
    ? [
        'Salário',
        'Freelance',
        'Investimentos',
        'Vendas',
        'Reembolso',
        'Outros'
      ]
    : [
        'Alimentação',
        'Moradia',
        'Transporte',
        'Saúde',
        'Lazer',
        'Compras',
        'Educação',
        'Assinaturas',
        'Evolução de obra',
        'Contas fixas',
        'Outros'
      ]
)

// MÊS FINANCEIRO DO LANÇAMENTO

function mesDoLancamento(item) {
  if (item.cardId && item.invoiceMonth) {
    return item.invoiceMonth
  }

  return item.date?.slice(0, 7)
}

// LANÇAMENTOS DENTRO DOS MESES SELECIONADOS
const lancamentosDoPeriodo = computed(() => {
  const validos = finance.transactions.filter(item => !item.cancelled)
  if (!mesesSelecionados.value.length) return validos
  return validos.filter(item => mesesSelecionados.value.includes(mesDoLancamento(item)))
})

// HISTÓRICO

const lancamentos = computed(() => {
  return [...lancamentosDoPeriodo.value]
    .filter(item =>
      filtroTipo.value === 'todos' ||
      item.type === filtroTipo.value
    )
    .filter(item =>
      (item.description || '').toLowerCase().includes(busca.value.toLowerCase()) ||
      (item.category || '').toLowerCase().includes(busca.value.toLowerCase())
    )
    .sort((a, b) => b.date.localeCompare(a.date))
})

// INDICADORES

const totalEntradas = computed(() =>
  lancamentosDoPeriodo.value
    .filter(item => item.type === 'income')
    .reduce((sum, item) => sum + Number(item.amount || 0), 0)
)

const totalSaidas = computed(() =>
  lancamentosDoPeriodo.value
    .filter(item => item.type === 'expense')
    .reduce((sum, item) => sum + Number(item.amount || 0), 0)
)

const saldoPeriodo = computed(() =>
  totalEntradas.value - totalSaidas.value
)

// COMPOSIÇÃO FINANCEIRA DO PERÍODO
const composicaoSaldo = computed(() => {
  const meses = [...mesesSelecionados.value].sort()

  if (!meses.length) {
    return {
      abertura: 0,
      recebimentos: 0,
      pagamentos: 0,
      saldoFinal: 0,
      nomeMesAnterior: ''
    }
  }

  const resumos = meses.map(mes => {
    const [ano, mesNumero] = mes.split('-')

    return {
      key: mes,
      resumo: finance.getMonthlySummary(
        Number(ano),
        Number(mesNumero)
      )
    }
  })
    const abertura = Number(
      resumos[0].resumo.openingBalance || 0
    )

  const recebimentos = resumos.reduce(
    (total, item) =>
      total + Number(item.resumo.incomeReceived || 0),
    0
  )

  const resultadoPeriodo = resumos.reduce(
    (total, item) =>
      total + Number(item.resumo.monthNet || 0),
    0
  )

  const pagamentos = recebimentos - resultadoPeriodo

  const primeiroMes = meses[0]

  const dataMesAnterior = new Date(
    Number(primeiroMes.slice(0, 4)),
    Number(primeiroMes.slice(5, 7)) - 2,
    1
  )

  const nomeMesAnterior = dataMesAnterior.toLocaleDateString('pt-BR', {
    month: 'long'
  })

  return {
    abertura,
    recebimentos,
    pagamentos,
    saldoFinal: abertura + resultadoPeriodo,
    nomeMesAnterior
  }
})

// FORMATAÇÃO

const formatarMoeda = value =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(Number(value || 0))

const formatarData = value => {
  if (!value) return ''

  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

// CONVERSÃO DE MOEDA

function converterMoedaParaNumero(valor) {
  if (typeof valor === 'number') return valor

  const limpo = String(valor || '')
    .replace(/[R$\s]/g, '')
    .replace(/\./g, '')
    .replace(',', '.')

  return Number(limpo)
}

// FORMATA O VALOR DIGITADO

function atualizarValor(event) {
  form.value.amount = event.target.value
}

function formatarValorAoSair() {
  const valor = converterMoedaParaNumero(form.value.amount)

  if (!Number.isFinite(valor) || valor <= 0) {
    form.value.amount = ''
    return
  }

  form.value.amount = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}

// FORMULÁRIO

function abrirFormulario() {
  erro.value = ''
  form.value = formularioInicial()
  mostrarFormulario.value = true
}

function fecharFormulario() {
  mostrarFormulario.value = false
  erro.value = ''
}

// SALVAR LANÇAMENTO

function salvarLancamento() {
  erro.value = ''

  try {
    const dados = {
      ...form.value,
      amount: converterMoedaParaNumero(form.value.amount),
      installments: Number(form.value.installments)
    }

    if (!dados.description.trim()) {
      throw new Error('Informe uma descrição.')
    }

    if (!Number.isFinite(dados.amount) || dados.amount <= 0) {
      throw new Error('Informe um valor válido.')
    }

    if (!dados.date) {
      throw new Error('Informe a data do lançamento.')
    }

    if (
      dados.type === 'expense' &&
      dados.paymentMethod === 'card'
    ) {
      if (!dados.cardId) {
        throw new Error('Selecione um cartão.')
      }

      if (dados.installments < 1 || dados.installments > 48) {
        throw new Error('Informe uma quantidade de parcelas entre 1 e 48.')
      }

      dados.status = 'pending'
    }

    finance.addTransaction(dados)

    fecharFormulario()
  } catch (error) {
    erro.value = error.message || 'Não foi possível salvar.'
  }
}

// EXCLUSÃO

function excluirLancamento(item) {
  const confirmar = window.confirm(
    item.totalInstallments > 1
      ? 'Excluir esta compra e todas as suas parcelas?'
      : 'Deseja excluir este lançamento?'
  )

  if (confirmar) {
    finance.deleteTransaction(item.parentId || item.id)
  }
}

// ALTERAÇÕES DO FORMULÁRIO

function alterarTipo() {
  form.value.category = categorias.value[0]
  form.value.installments = 1

  if (form.value.type === 'income') {
    form.value.paymentMethod = 'cash'
    form.value.cardId = ''
    form.value.status = 'pending'
  } else {
    form.value.paymentMethod = 'card'
    form.value.status = 'pending'
  }
}

function alterarFormaPagamento() {
  if (form.value.paymentMethod !== 'card') {
    form.value.cardId = ''
    form.value.installments = 1
  }
}

// STATUS

function textoStatus(item) {
  const status = finance.getTransactionStatus
    ? finance.getTransactionStatus(item)
    : item.status

  if (status === 'paid') return 'Pago'
  if (status === 'partially_paid') return 'Parcial'
  if (status === 'overdue') return 'Atrasado'

  return item.type === 'income' ? 'A receber' : 'Pendente'
}

function classeStatus(item) {
  return finance.getTransactionStatus
    ? finance.getTransactionStatus(item)
    : (item.status || 'pending')
}

function textoPagamento(item) {
  if (item.paymentMethod === 'card') return 'Cartão de crédito'
  if (item.paymentMethod === 'debit') return 'Cartão de débito'
  return 'Dinheiro / PIX'
}
</script>

<template>
  <div class="page-content">

    <!-- Cabeçalho -->
    <div class="welcome">
      <div>
        <h1>Lançamentos</h1>
        <p>Controle todas as suas entradas e saídas.</p>
      </div>

      <button class="primary-button" @click="abrirFormulario">
        + Novo lançamento
      </button>
    </div>

    <div class="period-filter-toggle-wrap">
      <button type="button" class="period-filter-toggle" @click="mostrarFiltrosPeriodo = !mostrarFiltrosPeriodo">
        <span>⌕</span> {{ mostrarFiltrosPeriodo ? 'Ocultar filtros de período' : 'Filtrar período' }}
        <span class="period-filter-chevron">{{ mostrarFiltrosPeriodo ? '−' : '+' }}</span>
      </button>
      <PeriodMultiFilter v-if="mostrarFiltrosPeriodo" v-model="mesesSelecionados" label="Resumo financeiro" />
    </div>



    <!-- Indicadores -->


    <section class="summary-grid">
          <article class="summary-card opening-balance-card">
      <div class="card-top">
        Saldo que sobrou de {{ composicaoSaldo.nomeMesAnterior }}
      </div>

      <h2>
        {{ formatarMoeda(composicaoSaldo.abertura) }}
      </h2>

      <small>Saldo de abertura do período</small>
    </article>

      <article class="summary-card">
        <div class="card-top">Total de receitas</div>
        <h2 class="positive">
          {{ formatarMoeda(totalEntradas) }}
        </h2>
        <small>Receitas do período selecionado</small>
      </article>

      

      <article class="summary-card">
        <div class="card-top">Total de despesas</div>
        <h2 class="negative">
          {{ formatarMoeda(totalSaidas) }}
        </h2>
        <small>Despesas do período selecionado</small>
      </article>

      <article class="summary-card">
        <div class="card-top">Saldo do período</div>
        <h2 :class="saldoPeriodo >= 0 ? 'positive' : 'negative'">
          {{ formatarMoeda(saldoPeriodo) }}
        </h2>
        <small>Receitas menos despesas</small>
      </article>
    </section>



    <!-- Histórico -->
    <section class="panel transactions-panel">
      <div class="panel-header">
        <div>
          <h3>Histórico financeiro</h3>
          <p>{{ lancamentos.length }} lançamentos encontrados</p>
        </div>
      </div>

      <div class="transaction-filters">
        <input
          v-model="busca"
          type="search"
          placeholder="Buscar lançamento..."
        />

        <select v-model="filtroTipo">
          <option value="todos">Todos os tipos</option>
          <option value="income">Receitas</option>
          <option value="expense">Despesas</option>
        </select>
      </div>

      <div v-if="lancamentos.length" class="transaction-list">
        <div
          v-for="item in lancamentos"
          :key="item.id"
          class="transaction-row"
        >
          <div class="transaction-symbol">
            {{ item.type === 'income' ? '↗' : '↘' }}
          </div>

          <div class="transaction-info">
            <strong>{{ item.description }}</strong>

            <small>
              {{ item.category }} · {{ formatarData(item.date) }}

              <template v-if="item.totalInstallments > 1">
                · Parcela {{ item.installmentNumber }}/{{ item.totalInstallments }}
              </template>

              <template v-if="item.paymentMethod">
                · {{ textoPagamento(item) }}
              </template>
            </small>
          </div>

          <div class="transaction-status">
            <span :class="['status-tag', classeStatus(item)]">
              {{ textoStatus(item) }}
            </span>

            <strong :class="item.type === 'income' ? 'positive' : 'negative'">
              {{ item.type === 'income' ? '+' : '-' }}
              {{ formatarMoeda(item.amount) }}
            </strong>
          </div>

          <button
            class="delete-button"
            title="Excluir lançamento"
            @click="excluirLancamento(item)"
          >
            ×
          </button>
        </div>
      </div>

      <div v-else class="empty-state">
        <div>⇄</div>
        <h3>Nenhum lançamento encontrado</h3>
        <p>Cadastre sua primeira receita ou despesa.</p>
      </div>
    </section>

    <!-- Modal -->
    <div
      v-if="mostrarFormulario"
      class="modal-overlay"
      @click.self="fecharFormulario"
    >
      <section class="form-modal">
        <div class="modal-header">
          <div>
            <h2>Novo lançamento</h2>
            <p>Preencha os dados da movimentação.</p>
          </div>

          <button class="modal-close" @click="fecharFormulario">
            ×
          </button>
        </div>

        <form @submit.prevent="salvarLancamento">

          <label>Tipo de lançamento</label>

          <div class="type-options">
            <button
              type="button"
              :class="{ selected: form.type === 'expense' }"
              @click="form.type = 'expense'; alterarTipo()"
            >
              Despesa
            </button>

            <button
              type="button"
              :class="{ selected: form.type === 'income' }"
              @click="form.type = 'income'; alterarTipo()"
            >
              Receita
            </button>
          </div>

          <label>Descrição</label>

          <input
            v-model="form.description"
            required
            maxlength="100"
            placeholder="Ex.: Compra no supermercado"
          />

          <div class="form-grid">
            <div>
              <label>
                {{ form.paymentMethod === 'card' && form.type === 'expense'
                  ? 'Valor de cada parcela (R$)'
                  : 'Valor (R$)' }}
              </label>

              <input
                :value="form.amount"
                type="text"
                inputmode="decimal"
                required
                placeholder="0,00"
                @input="atualizarValor"
                @blur="formatarValorAoSair"
              />
            </div>

            <div>
              <label>Data</label>
              <input v-model="form.date" type="date" required />
            </div>
          </div>

          <label>Categoria</label>

          <select v-model="form.category">
            <option
              v-for="categoria in categorias"
              :key="categoria"
              :value="categoria"
            >
              {{ categoria }}
            </option>
          </select>

          <label>Forma de pagamento</label>

          <select
            v-model="form.paymentMethod"
            @change="alterarFormaPagamento"
          >
            <option value="cash">Dinheiro / PIX</option>
            <option value="debit">Cartão de débito</option>
            <option value="card" :disabled="form.type === 'income'">
              Cartão de crédito
            </option>
          </select>

          <!-- Crédito -->
          <template v-if="form.paymentMethod === 'card' && form.type === 'expense'">

            <label>Cartão</label>

            <select v-model="form.cardId" required>
              <option value="" disabled>Selecione um cartão</option>

              <option
                v-for="card in finance.cards"
                :key="card.id"
                :value="card.id"
              >
                {{ card.name }}
              </option>
            </select>

            <div>
              <label>Quantidade de parcelas</label>

              <input
                v-model.number="form.installments"
                type="number"
                min="1"
                max="48"
                required
              />
            </div>

            <div class="payment-info">
              <strong>Compra no crédito</strong>
              <p>
                O valor informado corresponde a cada parcela.
                Esta compra ficará pendente até o pagamento da fatura.
                As parcelas serão distribuídas nas próximas faturas.
              </p>
            </div>
          </template>

          <!-- Situação -->
          <template v-if="form.paymentMethod !== 'card' || form.type === 'income'">

            <label>
              {{ form.type === 'income' ? 'Situação da receita' : 'Situação da despesa' }}
            </label>

            <select v-model="form.status">
              <option value="pending">
                {{ form.type === 'income' ? 'A receber' : 'Pendente' }}
              </option>

              <option value="paid">
                {{ form.type === 'income' ? 'Recebida' : 'Pago' }}
              </option>
            </select>

          </template>

          <label>Observações (opcional)</label>

          <textarea
            v-model="form.notes"
            rows="2"
            placeholder="Detalhes adicionais..."
          ></textarea>

          <div v-if="erro" class="form-error">
            {{ erro }}
          </div>

          <div class="modal-actions">
            <button
              type="button"
              class="cancel-button"
              @click="fecharFormulario"
            >
              Cancelar
            </button>

            <button type="submit" class="primary-button">
              Salvar lançamento
            </button>
          </div>

        </form>
      </section>
    </div>

  </div>
</template>
