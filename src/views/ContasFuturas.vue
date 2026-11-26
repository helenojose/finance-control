
<script setup>
import { ref, computed } from 'vue'
import PeriodMultiFilter from '../components/PeriodMultiFilter.vue'
import { useFinanceStore } from '../stores/finance'

const finance = useFinanceStore()

const hojeMes = new Date().toISOString().slice(0, 7)
const mesesSelecionados = ref([hojeMes])
const mostrarFiltrosPeriodo = ref(false)
const modalCadastro = ref(false)
const modalPagamento = ref(false)
const modalEdicao = ref(false)

const contaSelecionada = ref(null)
const contaEditandoId = ref(null)
const erro = ref('')

const hoje = new Date().toISOString().slice(0, 10)

const form = ref({
  description: '',
  amount: '',
  category: '',
  recurrence: 'monthly',
  startDate: hoje,
  endDate: '',
  paymentMethod: 'cash',
  cardId: '',
  notes: ''
})

const pagamento = ref({
  amount: '',
  date: hoje
})

const ocorrencias = computed(() => mesesSelecionados.value.flatMap(key => {
  const [ano, mes] = key.split('-').map(Number)
  const ultimoDia = new Date(ano, mes, 0).getDate()
  return finance.getFutureBillOccurrences(`${key}-01`, `${key}-${String(ultimoDia).padStart(2,'0')}`)
}).sort((a,b) => a.date.localeCompare(b.date)))

const totalPrevisto = computed(() =>
  ocorrencias.value.reduce((total, item) => total + item.amount, 0)
)

const totalPago = computed(() =>
  ocorrencias.value.reduce((total, item) => total + item.paid, 0)
)

const totalPendente = computed(() =>
  ocorrencias.value.reduce((total, item) => total + item.remaining, 0)
)

const totalAtrasado = computed(() =>
  ocorrencias.value
    .filter(item => item.status === 'overdue')
    .reduce((total, item) => total + item.remaining, 0)
)

const formatarMoeda = valor =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor || 0)

const formatarData = data => {
  if (!data) return '-'
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

const textoStatus = status => {
  const statusMap = {
    pending: 'Pendente',
    partially_paid: 'Parcial',
    paid: 'Pago',
    overdue: 'Atrasado'
  }
  return statusMap[status] || status
}

const nomeCartao = cardId =>
  finance.cards.find(card => card.id === cardId)?.name || 'Cartão não encontrado'

const textoFormaPagamento = item => {
  if (item.paymentMethod === 'credit') {
    return `Cartão de crédito · ${nomeCartao(item.cardId)}`
  }

  const methods = {
    cash: 'Dinheiro',
    pix: 'PIX',
    debit: 'Débito',
    transfer: 'Transferência',
    other: 'Outro'
  }

  return methods[item.paymentMethod] || 'Não informado'
}

function resetarForm() {
  form.value = {
    description: '',
    amount: '',
    category: '',
    recurrence: 'monthly',
    startDate: hoje,
    endDate: '',
    paymentMethod: 'cash',
    cardId: '',
    notes: ''
  }
}

function abrirCadastro() {
  resetarForm()
  erro.value = ''
  modalCadastro.value = true
}

function salvarConta() {
  erro.value = ''

  if (!form.value.description.trim()) {
    erro.value = 'Informe o nome da conta.'
    return
  }

  if (!form.value.amount || Number(form.value.amount) <= 0) {
    erro.value = 'Informe um valor válido.'
    return
  }

  if (!form.value.startDate) {
    erro.value = 'Informe a data de vencimento.'
    return
  }

  if (form.value.paymentMethod === 'credit' && !form.value.cardId) {
    erro.value = 'Selecione o cartão de crédito.'
    return
  }

  finance.addFutureBill({
    ...form.value,
    amount: Number(form.value.amount),
    cardId: form.value.paymentMethod === 'credit' ? form.value.cardId : null,
    endDate: form.value.endDate || null
  })

  modalCadastro.value = false
}

function abrirEdicao(item) {
  const conta = finance.getFutureBillById(item.billId)

  if (!conta) {
    erro.value = 'Não foi possível encontrar esta conta.'
    return
  }

  contaEditandoId.value = conta.id

  form.value = {
    description: conta.description,
    amount: conta.amount,
    category: conta.category || '',
    recurrence: conta.recurrence,
    startDate: conta.startDate,
    endDate: conta.endDate || '',
    paymentMethod: conta.paymentMethod || 'cash',
    cardId: conta.cardId || '',
    notes: conta.notes || ''
  }

  erro.value = ''
  modalEdicao.value = true
}

function salvarEdicao() {
  erro.value = ''

  if (!form.value.description.trim()) {
    erro.value = 'Informe o nome da conta.'
    return
  }

  if (!form.value.amount || Number(form.value.amount) <= 0) {
    erro.value = 'Informe um valor válido.'
    return
  }

  if (!form.value.startDate) {
    erro.value = 'Informe a data de vencimento.'
    return
  }

  if (form.value.paymentMethod === 'credit' && !form.value.cardId) {
    erro.value = 'Selecione o cartão de crédito.'
    return
  }

  finance.updateFutureBill(contaEditandoId.value, {
    ...form.value,
    amount: Number(form.value.amount),
    cardId: form.value.paymentMethod === 'credit' ? form.value.cardId : null,
    endDate: form.value.endDate || null
  })

  modalEdicao.value = false
}

function abrirPagamento(item) {
  if (item.paymentMethod === 'credit') return

  contaSelecionada.value = item

  pagamento.value = {
    amount: item.remaining.toFixed(2),
    date: hoje
  }

  erro.value = ''
  modalPagamento.value = true
}

function registrarPagamento() {
  erro.value = ''

  const valor = Number(pagamento.value.amount)

  if (!valor || valor <= 0) {
    erro.value = 'Informe um valor válido.'
    return
  }

  if (valor > contaSelecionada.value.remaining + 0.001) {
    erro.value = 'O pagamento não pode ser maior que o valor restante.'
    return
  }

  finance.payFutureBill(
    contaSelecionada.value.id,
    valor,
    pagamento.value.date
  )

  modalPagamento.value = false
}

function excluirConta(item) {
  const conta = finance.getFutureBillById(item.billId)
  if (!conta) return

  const confirmar = window.confirm(
    `Deseja desativar a conta "${conta.description}"?`
  )

  if (confirmar) {
    finance.deleteFutureBill(item.billId)
  }
}
</script>

<template>
  <div class="future-bills-page">

    <div class="page-header future-header">
      <div>
        <h1>Contas futuras</h1>
        <p>Organize seus compromissos financeiros e acompanhe pagamentos.</p>
      </div>

      <button class="btn-primary" @click="abrirCadastro">
        <span>+</span> Nova conta
      </button>
    </div>

    <div class="period-filter-toggle-wrap future-period-filter">
      <button type="button" class="period-filter-toggle" @click="mostrarFiltrosPeriodo = !mostrarFiltrosPeriodo">
        <span>⌕</span> {{ mostrarFiltrosPeriodo ? 'Ocultar filtros de período' : 'Filtrar período' }}
        <span class="period-filter-chevron">{{ mostrarFiltrosPeriodo ? '−' : '+' }}</span>
      </button>
      <PeriodMultiFilter v-if="mostrarFiltrosPeriodo" v-model="mesesSelecionados" label="Período das contas futuras" />
    </div>

    <div class="future-summary">

      <article class="future-summary-card">
        <div class="future-summary-icon purple">▤</div>
        <span>Total previsto</span>
        <h2>{{ formatarMoeda(totalPrevisto) }}</h2>
        <small>Contas do período</small>
      </article>

      <article class="future-summary-card">
        <div class="future-summary-icon orange">◷</div>
        <span>Em aberto</span>
        <h2>{{ formatarMoeda(totalPendente) }}</h2>
        <small>Valores restantes</small>
      </article>

      <article class="future-summary-card">
        <div class="future-summary-icon green">✓</div>
        <span>Pago</span>
        <h2>{{ formatarMoeda(totalPago) }}</h2>
        <small>Pagamentos realizados</small>
      </article>

      <article class="future-summary-card">
        <div class="future-summary-icon red">!</div>
        <span>Atrasado</span>
        <h2>{{ formatarMoeda(totalAtrasado) }}</h2>
        <small>Valores vencidos</small>
      </article>

    </div>

    <section class="panel future-list-panel">

      <div class="panel-header">
        <div>
          <h3>Contas do período</h3>
          <p>Vencimentos e pagamentos registrados</p>
        </div>

        <span class="future-count">
          {{ ocorrencias.length }}
          {{ ocorrencias.length === 1 ? 'conta' : 'contas' }}
        </span>
      </div>

      <div v-if="ocorrencias.length" class="future-list">

        <article
          v-for="item in ocorrencias"
          :key="item.id"
          class="future-item"
        >

          <div class="future-item-icon">▤</div>

          <div class="future-item-info">
            <strong>{{ item.description }}</strong>

            <small>
              {{ item.category || 'Sem categoria' }}
              · Vencimento {{ formatarData(item.date) }}
            </small>

            <small>{{ textoFormaPagamento(item) }}</small>

            <small v-if="item.notes">{{ item.notes }}</small>

            <small
              v-if="item.paymentMethod === 'credit'"
              class="credit-bill-note"
            >
              Esta conta será paga junto com a fatura do cartão.
            </small>
          </div>

          <div class="future-item-values">
            <strong>{{ formatarMoeda(item.amount) }}</strong>

            <small v-if="item.paid > 0">
              Pago: {{ formatarMoeda(item.paid) }}
            </small>

            <small v-if="item.remaining > 0">
              Restante: {{ formatarMoeda(item.remaining) }}
            </small>
          </div>

          <span :class="['status-tag', item.status]">
            {{ textoStatus(item.status) }}
          </span>

          <div class="future-item-actions">

            <button
              class="future-edit-button"
              title="Editar conta"
              @click="abrirEdicao(item)"
            >
              ✎
            </button>

            <button
              v-if="item.remaining > 0 && item.paymentMethod !== 'credit'"
              class="future-pay-button"
              @click="abrirPagamento(item)"
            >
              Pagar
            </button>

            <button
              class="future-delete-button"
              title="Desativar conta"
              @click="excluirConta(item)"
            >
              ×
            </button>

          </div>

        </article>

      </div>

      <div v-else class="empty-state">
        <div class="empty-icon">▤</div>
        <h3>Nenhuma conta neste período</h3>
        <p>Cadastre uma conta para começar a organizar seus vencimentos.</p>

        <button class="btn-primary" @click="abrirCadastro">
          <span>+</span> Cadastrar conta
        </button>
      </div>

    </section>

  </div>

  <!-- MODAL CADASTRO -->
  <div
    v-if="modalCadastro"
    class="modal-overlay"
    @click.self="modalCadastro = false"
  >
    <div class="modal-container future-modal">

      <div class="modal-header">
        <div>
          <h2>Nova conta futura</h2>
          <p>Cadastre um compromisso financeiro.</p>
        </div>

        <button class="modal-close" @click="modalCadastro = false">×</button>
      </div>

      <form @submit.prevent="salvarConta">

        <div class="form-group">
          <label>Nome da conta</label>
          <input v-model="form.description" placeholder="Ex: Internet, aluguel, academia" />
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Valor</label>
            <input v-model="form.amount" type="number" step="0.01" min="0" placeholder="0,00" />
          </div>

          <div class="form-group">
            <label>Categoria</label>
            <input v-model="form.category" placeholder="Ex: Moradia" />
          </div>
        </div>

        <div class="form-group">
          <label>Recorrência</label>
          <select v-model="form.recurrence">
            <option value="once">Avulsa</option>
            <option value="monthly">Mensal</option>
            <option value="yearly">Anual</option>
          </select>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Primeiro vencimento</label>
            <input v-model="form.startDate" type="date" />
          </div>

          <div class="form-group">
            <label>Último vencimento (opcional)</label>
            <input v-model="form.endDate" type="date" />
          </div>
        </div>

        <div class="form-group">
          <label>Forma de pagamento</label>
          <select v-model="form.paymentMethod">
            <option value="cash">Dinheiro</option>
            <option value="pix">PIX</option>
            <option value="debit">Débito</option>
            <option value="transfer">Transferência</option>
            <option value="credit">Cartão de crédito</option>
            <option value="other">Outro</option>
          </select>
        </div>

        <div v-if="form.paymentMethod === 'credit'" class="form-group">
          <label>Cartão</label>
          <select v-model="form.cardId">
            <option value="">Selecione um cartão</option>
            <option v-for="card in finance.cards" :key="card.id" :value="card.id">
              {{ card.name }}
            </option>
          </select>

          <small>Esta conta será incluída na fatura do cartão selecionado.</small>
        </div>

        <div class="form-group">
          <label>Observações</label>
          <textarea v-model="form.notes" rows="3" placeholder="Informações adicionais..."></textarea>
        </div>

        <div v-if="erro" class="form-error">{{ erro }}</div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" @click="modalCadastro = false">
            Cancelar
          </button>

          <button type="submit" class="btn-primary">Salvar conta</button>
        </div>

      </form>
    </div>
  </div>

  <!-- MODAL EDIÇÃO -->
  <div
    v-if="modalEdicao"
    class="modal-overlay"
    @click.self="modalEdicao = false"
  >
    <div class="modal-container future-modal">

      <div class="modal-header">
        <div>
          <h2>Editar conta</h2>
          <p>Atualize os dados do compromisso financeiro.</p>
        </div>

        <button class="modal-close" @click="modalEdicao = false">×</button>
      </div>

      <form @submit.prevent="salvarEdicao">

        <div class="form-group">
          <label>Nome da conta</label>
          <input v-model="form.description" placeholder="Nome da conta" />
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Valor</label>
            <input v-model="form.amount" type="number" step="0.01" min="0" />
          </div>

          <div class="form-group">
            <label>Categoria</label>
            <input v-model="form.category" placeholder="Categoria" />
          </div>
        </div>

        <div class="form-group">
          <label>Recorrência</label>
          <select v-model="form.recurrence">
            <option value="once">Avulsa</option>
            <option value="monthly">Mensal</option>
            <option value="yearly">Anual</option>
          </select>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>Primeiro vencimento</label>
            <input v-model="form.startDate" type="date" />
          </div>

          <div class="form-group">
            <label>Último vencimento</label>
            <input v-model="form.endDate" type="date" />
          </div>
        </div>

        <div class="form-group">
          <label>Forma de pagamento</label>
          <select v-model="form.paymentMethod">
            <option value="cash">Dinheiro</option>
            <option value="pix">PIX</option>
            <option value="debit">Débito</option>
            <option value="transfer">Transferência</option>
            <option value="credit">Cartão de crédito</option>
            <option value="other">Outro</option>
          </select>
        </div>

        <div v-if="form.paymentMethod === 'credit'" class="form-group">
          <label>Cartão</label>
          <select v-model="form.cardId">
            <option value="">Selecione um cartão</option>
            <option v-for="card in finance.cards" :key="card.id" :value="card.id">
              {{ card.name }}
            </option>
          </select>

          <small>Esta conta será incluída na fatura do cartão selecionado.</small>
        </div>

        <div class="form-group">
          <label>Observações</label>
          <textarea v-model="form.notes" rows="3"></textarea>
        </div>

        <div v-if="erro" class="form-error">{{ erro }}</div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" @click="modalEdicao = false">
            Cancelar
          </button>

          <button type="submit" class="btn-primary">Salvar alterações</button>
        </div>

      </form>
    </div>
  </div>

  <!-- MODAL PAGAMENTO -->
  <div
    v-if="modalPagamento"
    class="modal-overlay"
    @click.self="modalPagamento = false"
  >
    <div class="modal-container future-modal">

      <div class="modal-header">
        <div>
          <h2>Registrar pagamento</h2>
          <p>{{ contaSelecionada?.description }}</p>
        </div>

        <button class="modal-close" @click="modalPagamento = false">×</button>
      </div>

      <div class="future-payment-info">
        <div>
          <span>Valor original</span>
          <strong>{{ formatarMoeda(contaSelecionada?.amount) }}</strong>
        </div>

        <div>
          <span>Valor restante</span>
          <strong>{{ formatarMoeda(contaSelecionada?.remaining) }}</strong>
        </div>
      </div>

      <form @submit.prevent="registrarPagamento">

        <div class="form-group">
          <label>Valor pago</label>
          <input v-model="pagamento.amount" type="number" min="0.01" step="0.01" />
        </div>

        <div class="form-group">
          <label>Data do pagamento</label>
          <input v-model="pagamento.date" type="date" />
        </div>

        <div v-if="erro" class="form-error">{{ erro }}</div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" @click="modalPagamento = false">
            Cancelar
          </button>

          <button type="submit" class="btn-primary">Confirmar pagamento</button>
        </div>

      </form>
    </div>
  </div>
</template>
