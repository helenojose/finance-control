
<script setup>
import { ref, computed } from 'vue'
import { useFinanceStore } from '../stores/finance'
import PeriodMultiFilter from '../components/PeriodMultiFilter.vue'

const finance = useFinanceStore()
const mostrarFiltrosPeriodo = ref(false)

const modalAberto = ref(false)
const pagamentoAberto = ref(false)
const faturaModalAberto = ref(false)
const cartaoSelecionado = ref(null)
const faturaSelecionada = ref(null)
const valorPagamento = ref('')
const dataPagamento = ref(dataHoje())
const mesesSelecionados = ref([mesAtual()])
const modalMes = ref(mesAtual())

const form = ref({
  name: '',
  color: '#7865e9',
  closingDay: 10,
  dueDay: 17
})

function dataHoje() {
  const hoje = new Date()
  return [
    hoje.getFullYear(),
    String(hoje.getMonth() + 1).padStart(2, '0'),
    String(hoje.getDate()).padStart(2, '0')
  ].join('-')
}

function mesAtual() {
  return dataHoje().slice(0, 7)
}

const gruposCores = [
  {
    nome: 'Clássicas',
    cores: [
      '#7865e9', '#2563eb', '#0891b2', '#059669',
      '#16a34a', '#d97706', '#dc2626', '#db2777',
      '#9333ea', '#0f766e', '#475569', '#1e293b',
      '#be123c', '#a16207', '#64748b', '#7c3aed'
    ]
  },
  {
    nome: 'Pastéis',
    cores: [
      '#FFB3BA', '#FFDFBA', '#FFFFBA', '#BAFFC9',
      '#BAE1FF', '#E6CCFF', '#FFD6E7', '#C9E4DE',
      '#F3D9B1', '#D7C0AE', '#DDE5B6', '#CDB4DB',
      '#AEC6CF', '#F1C0E8', '#B5EAD7', '#E2F0CB'
    ]
  },
  {
    nome: 'Metálicas',
    cores: [
      '#C0C0C0', '#A7A7A7', '#D4AF37', '#B8860B',
      '#CD7F32', '#B87333', '#E5E4E2', '#71797E',
      '#C9A66B', '#8C7853', '#A97142', '#D6CFC7',
      '#BCC6CC', '#806517', '#996515', '#5D5D5D'
    ]
  },
  {
    nome: 'Neon',
    cores: [
      '#39FF14', '#00FFFF', '#FF00FF', '#FF073A',
      '#FFFF00', '#7FFF00', '#FF1493', '#00FF7F',
      '#FF6EC7', '#00BFFF', '#FF4500', '#ADFF2F',
      '#EFFF00', '#FF00FF', '#CCFF00', '#FF00CC'
    ]
  },
  {
    nome: 'Terrosas',
    cores: [
      '#8D5524', '#A0522D', '#BC8F8F', '#CD853F',
      '#D2691E', '#BDB76B', '#556B2F', '#6B4226',
      '#C2B280', '#E2725B', '#A67B5B', '#704214',
      '#9C6644', '#B08968', '#7F5539', '#3C2F2F'
    ]
  },
  {
    nome: 'Escuras',
    cores: [
      '#111827', '#1F2937', '#374151', '#0F172A',
      '#172554', '#312E81', '#581C87', '#831843',
      '#7F1D1D', '#14532D', '#134E4A', '#3F3F46',
      '#292524', '#18181B', '#1E1B4B', '#4C1D95'
    ]
  },
  {
    nome: 'Neutras',
    cores: [
      '#FFFFFF', '#F5F5F5', '#E5E5E5', '#D4D4D4',
      '#A3A3A3', '#737373', '#525252', '#404040',
      '#262626', '#171717', '#FAFAF9', '#E7E5E4',
      '#CFCFCF', '#B0B0B0', '#888888', '#333333'
    ]
  }
]

const totalCartoes = computed(() => finance.cards.length)

function formatarMoeda(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(Number(valor || 0))
}

function formatarMes(mes) {
  const [ano, numeroMes] = mes.split('-').map(Number)
  const data = new Date(ano, numeroMes - 1, 1)

  return data.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric'
  })
}

function formatarData(data) {
  if (!data) return '--/--/----'

  const [ano, mes, dia] = data.slice(0, 10).split('-')
  return `${dia}/${mes}/${ano}`
}

function abrirModal() {
  form.value = {
    name: '',
    color: '#7865e9',
    closingDay: 10,
    dueDay: 17
  }

  modalAberto.value = true
}

function fecharModal() {
  modalAberto.value = false
}

function salvarCartao() {
  if (!form.value.name.trim()) {
    alert('Informe o nome da instituição.')
    return
  }

  const closingDay = Number(form.value.closingDay)
  const dueDay = Number(form.value.dueDay)

  if (
    !Number.isInteger(closingDay) ||
    !Number.isInteger(dueDay) ||
    closingDay < 1 ||
    closingDay > 31 ||
    dueDay < 1 ||
    dueDay > 31
  ) {
    alert('Informe dias entre 1 e 31.')
    return
  }

  try {
    finance.addCard({
      name: form.value.name.trim(),
      color: form.value.color,
      closingDay,
      dueDay
    })

    fecharModal()
  } catch (error) {
    alert(error.message || 'Não foi possível cadastrar o cartão.')
  }
}

function excluirCartao(id) {
  const confirmar = confirm('Deseja realmente excluir este cartão?')

  if (!confirmar) return

  try {
    finance.deleteCard(id)
  } catch (error) {
    alert(error.message || 'Não foi possível excluir o cartão.')
  }
}

// Faturas dos meses selecionados
const faturasDoMes = computed(() => finance.invoices.filter(invoice => mesesSelecionados.value.includes(invoice.month)))
const faturasDoModal = computed(() => finance.invoices.filter(invoice => invoice.month === modalMes.value))
function faturaDoCartao(cardId) {
  return faturasDoModal.value.find(invoice => invoice.cardId === cardId)
}
function faturasDoCartaoPeriodo(cardId) {
  return faturasDoMes.value.filter(invoice => invoice.cardId === cardId)
}
function totalFatura(cardId) {
  return faturasDoCartaoPeriodo(cardId).reduce((sum, invoice) => sum + Number(invoice.total || 0), 0)
}
function saldoFatura(cardId) {
  return faturasDoCartaoPeriodo(cardId).reduce((sum, invoice) => sum + Number(invoice.remaining || 0), 0)
}

const totalFaturasMes = computed(() => {
  return faturasDoMes.value.reduce(
    (total, invoice) => total + invoice.remaining,
    0
  )
})

const totalPagoMes = computed(() => {
  return faturasDoMes.value.reduce(
    (total, invoice) => total + invoice.paid,
    0
  )
})

function statusFatura(invoice) {
  if (!invoice) return 'Sem lançamentos'

  const status = invoice.status

  if (status === 'paid') return 'Paga'
  if (status === 'overdue') return 'Vencida'
  if (status === 'partially_paid') return 'Parcialmente paga'

  return 'Em aberto'
}

function classeStatus(invoice) {
  if (!invoice) return 'status-empty'

  if (invoice.status === 'paid') return 'status-paid'
  if (invoice.status === 'overdue') return 'status-overdue'
  if (invoice.status === 'partially_paid') return 'status-partial'

  return 'status-pending'
}

// Abrir modal de pagamento
function abrirDetalhesCartao(card) {
  const meses = [...mesesSelecionados.value].sort()
  modalMes.value = meses.at(-1) || mesAtual()
  cartaoSelecionado.value = card
  faturaModalAberto.value = true
}

function fecharDetalhesCartao() {
  faturaModalAberto.value = false
  cartaoSelecionado.value = null
}

function abrirPagamento(card) {
  const invoice = faturaDoCartao(card.id)

  if (!invoice || invoice.remaining <= 0) {
    alert('Este cartão não possui saldo pendente nesta fatura.')
    return
  }

  faturaSelecionada.value = { ...invoice }
  fecharDetalhesCartao()
  valorPagamento.value = invoice.remaining.toFixed(2)
  dataPagamento.value = dataHoje()
  pagamentoAberto.value = true
}

function fecharPagamento() {
  pagamentoAberto.value = false
  faturaSelecionada.value = null
  valorPagamento.value = ''
}

function registrarPagamento() {
  if (!faturaSelecionada.value) return

  const valor = Number(valorPagamento.value)

  if (!Number.isFinite(valor) || valor <= 0) {
    alert('Informe um valor válido.')
    return
  }

  if (valor > faturaSelecionada.value.remaining + 0.001) {
    alert('O pagamento não pode superar o saldo da fatura.')
    return
  }

  if (!dataPagamento.value) {
    alert('Informe a data do pagamento.')
    return
  }

  const confirmar = confirm(
    `Confirmar pagamento de ${formatarMoeda(valor)} da fatura?`
  )

  if (!confirmar) return

  try {
    finance.payInvoice(
      faturaSelecionada.value.id,
      valor,
      dataPagamento.value
    )

    alert('Pagamento registrado com sucesso!')
    fecharPagamento()
  } catch (error) {
    alert(error.message || 'Erro ao registrar pagamento.')
  }
}
</script>

<template>
  <main class="page-content">
    <div class="page-header">
      <div>
        <h1>Cartões</h1>
        <p>Gerencie seus cartões e acompanhe suas faturas.</p>
      </div>

      <button class="btn-primary" @click="abrirModal">
        <span>+</span>
        Adicionar cartão
      </button>
    </div>

    <!-- Filtro de faturas -->
    <section class="cards-summary">
      <div class="summary-card">
        <span class="summary-label">Cartões cadastrados</span>
        <strong>{{ totalCartoes }}</strong>
      </div>

      <div class="summary-card">
        <span class="summary-label">Saldo das faturas</span>
        <strong>{{ formatarMoeda(totalFaturasMes) }}</strong>
      </div>

      <div class="summary-card">
        <span class="summary-label">Já pago no período</span>
        <strong>{{ formatarMoeda(totalPagoMes) }}</strong>
      </div>
    </section>

    <div class="period-filter-toggle-wrap">
      <button type="button" class="period-filter-toggle" @click="mostrarFiltrosPeriodo = !mostrarFiltrosPeriodo">
        <span>⌕</span> {{ mostrarFiltrosPeriodo ? 'Ocultar filtros de período' : 'Filtrar período' }}
        <span class="period-filter-chevron">{{ mostrarFiltrosPeriodo ? '−' : '+' }}</span>
      </button>
      <PeriodMultiFilter v-if="mostrarFiltrosPeriodo" v-model="mesesSelecionados" label="Filtro de faturas" />
    </div>

    <section v-if="finance.cards.length" class="cards-grid card-visual-grid">
      <article
        v-for="card in finance.cards"
        :key="card.id"
        class="credit-card card-preview"
        :style="{ '--card-color': card.color }"
        role="button"
        tabindex="0"
        @click="abrirDetalhesCartao(card)"
        @keydown.enter="abrirDetalhesCartao(card)"
      >
        <div class="card-ornament" aria-hidden="true"><img src="/gladiator-helmet.svg" alt="" /></div>
        <div class="credit-card-top">
          <span class="credit-card-name">{{ card.name }}</span>
          <button class="card-delete" title="Excluir cartão" @click.stop="excluirCartao(card.id)">×</button>
        </div>
        <div class="card-preview-chip"><span></span><span></span><span></span><span></span></div>
        <div class="card-preview-meta">
          <div><small>FECHAMENTO</small><strong>Dia {{ card.closingDay || 10 }}</strong></div>
          <div><small>VENCIMENTO</small><strong>Dia {{ card.dueDay || 17 }}</strong></div>
        </div>
        <div class="card-preview-balance">
          <small>Faturas · {{ mesesSelecionados.length }} mês(es)</small>
          <strong>{{ formatarMoeda(totalFatura(card.id)) }}</strong>
        </div>
        <div class="card-preview-footer">
          <span>{{ faturaDoCartao(card.id) ? statusFatura(faturaDoCartao(card.id)) : 'Sem lançamentos' }}</span>
          <span class="view-invoice">Ver fatura <b>↗</b></span>
        </div>
      </article>
    </section>

    <!-- Modal detalhado da fatura -->
    <div v-if="faturaModalAberto && cartaoSelecionado" class="modal-overlay invoice-modal-overlay" @click.self="fecharDetalhesCartao">
      <div class="invoice-modal modal-container" :style="{ '--card-color': cartaoSelecionado.color }">
        <div class="invoice-modal-banner">
          <div class="invoice-banner-ornament" aria-hidden="true"><img src="/gladiator-helmet.svg" alt="" /></div>
          <div class="invoice-modal-top">
            <div><small>FINANCE · CARTÃO</small><h2>{{ cartaoSelecionado.name }}</h2></div>
            <button class="modal-close invoice-modal-close" @click="fecharDetalhesCartao">×</button>
          </div>
          <div class="invoice-modal-dates">
            <div><small>FECHAMENTO</small><strong>Dia {{ cartaoSelecionado.closingDay || 10 }}</strong></div>
            <div><small>VENCIMENTO</small><strong>Dia {{ cartaoSelecionado.dueDay || 17 }}</strong></div>
          </div>
          <div class="invoice-modal-total">
            <small>Fatura · {{ formatarMes(modalMes) }}</small>
            <strong>{{ formatarMoeda(faturaDoCartao(cartaoSelecionado.id)?.total || 0) }}</strong>
            <span>Saldo pendente {{ formatarMoeda(faturaDoCartao(cartaoSelecionado.id)?.remaining || 0) }}</span>
          </div>
        </div>
        <div class="invoice-modal-body">
          <div class="invoice-modal-status-row">
            <span>Status</span>
            <strong :class="classeStatus(faturaDoCartao(cartaoSelecionado.id))">{{ statusFatura(faturaDoCartao(cartaoSelecionado.id)) }}</strong>
          </div>
          <div class="invoice-modal-status-row" v-if="faturaDoCartao(cartaoSelecionado.id)">
            <span>Vencimento desta fatura</span>
            <strong>{{ formatarData(faturaDoCartao(cartaoSelecionado.id).dueDate) }}</strong>
          </div>
          <div class="invoice-purchases-heading"><h3>Compras da fatura</h3><span>{{ faturaDoCartao(cartaoSelecionado.id)?.items?.length || 0 }} itens</span></div>
          <div v-if="faturaDoCartao(cartaoSelecionado.id)?.items?.length" class="invoice-purchases-list">
            <div v-for="item in faturaDoCartao(cartaoSelecionado.id).items" :key="item.id" class="invoice-purchase-row">
              <div class="purchase-icon">⌁</div>
              <div class="purchase-description"><strong>{{ item.description }}</strong><small>{{ formatarData(item.date) }}<span v-if="item.totalInstallments > 1"> · Parcela {{ item.installmentNumber }}/{{ item.totalInstallments }}</span><span v-if="item.isFutureBill"> · Conta futura</span></small></div>
              <strong class="purchase-amount">{{ formatarMoeda(item.amount) }}</strong>
            </div>
          </div>
          <div v-else class="invoice-empty invoice-modal-empty">Nenhuma compra nesta fatura para o mês selecionado.</div>
          <div class="invoice-modal-actions">
            <button v-if="faturaDoCartao(cartaoSelecionado.id)?.remaining > 0" class="btn-primary" @click="abrirPagamento(cartaoSelecionado)">Pagar fatura</button>
            <div v-else-if="faturaDoCartao(cartaoSelecionado.id)" class="invoice-paid-message">Fatura quitada</div>
            <button class="btn-secondary" @click="fecharDetalhesCartao">Fechar</button>
          </div>
        </div>
      </div>
    </div>

    <section v-else class="empty-state">
      <div class="empty-icon">▤</div>
      <h3>Nenhum cartão cadastrado</h3>
      <p>Adicione seu primeiro cartão para começar a organizar suas faturas.</p>

      <button class="btn-primary" @click="abrirModal">
        Adicionar cartão
      </button>
    </section>

    <!-- Modal de cadastro -->
    <div
      v-if="modalAberto"
      class="modal-overlay"
      @click.self="fecharModal"
    >
      <div class="modal-container">
        <div class="modal-header">
          <div>
            <h2>Novo cartão</h2>
            <p>Informe os dados básicos do cartão.</p>
          </div>

          <button class="modal-close" @click="fecharModal">×</button>
        </div>

        <form @submit.prevent="salvarCartao">
          <div class="form-group">
            <label>Nome da instituição</label>
            <input
              v-model="form.name"
              type="text"
              placeholder="Ex: Nubank, Itaú..."
              required
            />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Dia de fechamento</label>
              <input
                v-model.number="form.closingDay"
                type="number"
                min="1"
                max="31"
                required
              />
            </div>

            <div class="form-group">
              <label>Dia de vencimento</label>
              <input
                v-model.number="form.dueDay"
                type="number"
                min="1"
                max="31"
                required
              />
            </div>
          </div>

          <div class="form-group">
            <label>Cor do cartão</label>

            <div class="color-picker-custom">
              <input
                v-model="form.color"
                type="color"
                title="Escolher cor personalizada"
              />

              <span>Cor personalizada</span>

              <strong>{{ form.color.toUpperCase() }}</strong>
            </div>

            <div class="color-groups">
              <div
                v-for="grupo in gruposCores"
                :key="grupo.nome"
                class="color-group"
              >
                <span class="color-group-title">{{ grupo.nome }}</span>

                <div class="color-options">
                  <button
                    v-for="cor in grupo.cores"
                    :key="cor"
                    type="button"
                    class="color-option"
                    :class="{
                      selected: form.color.toLowerCase() === cor.toLowerCase()
                    }"
                    :style="{ backgroundColor: cor }"
                    :title="cor"
                    @click="form.color = cor"
                  ></button>
                </div>
              </div>
            </div>
          </div>

          <div class="modal-actions">
            <button
              type="button"
              class="btn-secondary"
              @click="fecharModal"
            >
              Cancelar
            </button>

            <button type="submit" class="btn-primary">
              Salvar cartão
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de pagamento -->
    <div
      v-if="pagamentoAberto"
      class="modal-overlay payment-modal-overlay"
      @click.self="fecharPagamento"
    >
      <div class="modal-container payment-modal">
        <div class="modal-header">
          <div>
            <h2>Pagar fatura</h2>
            <p>
              {{ faturaSelecionada?.cardName }}
              · {{ formatarMes(faturaSelecionada?.month || modalMes) }}
            </p>
          </div>

          <button class="modal-close" @click="fecharPagamento">×</button>
        </div>

        <div class="payment-summary">
          <span>Saldo pendente</span>
          <strong>
            {{ formatarMoeda(faturaSelecionada?.remaining) }}
          </strong>
        </div>

        <form @submit.prevent="registrarPagamento">
          <div class="form-group">
            <label>Valor do pagamento (R$)</label>

            <input
              v-model="valorPagamento"
              type="number"
              min="0.01"
              :max="faturaSelecionada?.remaining"
              step="0.01"
              required
            />
          </div>

          <div class="form-group">
            <label>Data do pagamento</label>

            <input
              v-model="dataPagamento"
              type="date"
              required
            />
          </div>

          <p class="payment-hint">
            Você pode pagar o valor total ou realizar um pagamento parcial.
          </p>

          <div class="modal-actions">
            <button
              type="button"
              class="btn-secondary"
              @click="fecharPagamento"
            >
              Cancelar
            </button>

            <button type="submit" class="btn-primary">
              Confirmar pagamento
            </button>
          </div>
        </form>
      </div>
    </div>
  </main>
</template>

<style scoped>
/* Cabeçalho */
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}

.page-header h1 {
  margin-bottom: 6px;
}

/* Resumos */
.cards-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 28px;
}

.summary-card {
  min-width: 0;
  min-height: 110px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
}

/* Filtro */
.form-group:has(input[type="month"]) {
  max-width: 280px !important;
  margin-bottom: 28px !important;
}

/* Grade dos cartões */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(260px, 1fr));
  gap: 24px;
  align-items: start;
}

/* Cartões */
.credit-card {
  min-width: 0;
  width: 100%;
  border-radius: 18px;
  overflow: hidden;
}

/* Detalhes das faturas */
.invoice-details {
  padding-top: 18px;
}

.invoice-info-row {
  margin-bottom: 14px;
}

/* Responsividade */
@media (max-width: 1100px) {
  .cards-grid {
    grid-template-columns: repeat(2, minmax(240px, 1fr));
  }

  .cards-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .cards-grid {
    grid-template-columns: 1fr;
  }

  .cards-summary {
    grid-template-columns: 1fr;
  }

  .page-header {
    align-items: flex-start;
  }
}

/* Cartões: visual de medalhão romano contemporâneo */
.card-preview { cursor: pointer; min-height: 280px; padding: 22px; display:flex; flex-direction:column; gap:16px; isolation:isolate; }
.card-preview::before { content:""; position:absolute; inset:0; background:linear-gradient(135deg,rgba(255,255,255,.17),transparent 48%,rgba(0,0,0,.14)); z-index:-1; }
.card-ornament { position:absolute; right:15px; bottom:18px; width:112px; height:112px; opacity:.14; transform:rotate(-14deg); pointer-events:none; }
.card-ornament img { width:100%; height:100%; object-fit:contain; filter: sepia(1) saturate(.6); }
.card-preview-chip { width:48px;height:35px;border-radius:8px;background:linear-gradient(135deg,#ead7a6,#bba66d);border:1px solid rgba(80,50,20,.2);display:grid;grid-template-columns:repeat(2,1fr);grid-template-rows:repeat(2,1fr);overflow:hidden; }
.card-preview-chip span { border:1px solid rgba(80,50,20,.25); }
.card-preview-meta { display:flex;gap:28px; }
.card-preview-meta div,.invoice-modal-dates div { display:flex;flex-direction:column;gap:5px; }
.card-preview-meta small,.invoice-modal-dates small { font-size:9px;letter-spacing:1.1px;opacity:.75; }
.card-preview-meta strong { font-size:14px; }
.card-preview-balance { display:flex;flex-direction:column;gap:5px;padding-top:13px;border-top:1px solid rgba(255,255,255,.25); }
.card-preview-balance small { font-size:11px;opacity:.8; }
.card-preview-balance strong { font-size:25px; }
.card-preview-footer { margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px; }
.view-invoice { background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.22);padding:8px 11px;border-radius:999px;font-weight:650; }
.invoice-modal-overlay { z-index:1100; }
.payment-modal-overlay { z-index:1200 !important; }
.invoice-modal { max-width:700px;width:100%;padding:0;overflow:hidden;max-height:92vh;display:flex;flex-direction:column; }
.invoice-modal-banner { background:linear-gradient(135deg,var(--card-color),color-mix(in srgb,var(--card-color),#2b211b 40%));color:white;padding:28px;position:relative;overflow:hidden; }
.invoice-banner-ornament { position:absolute;right:-10px;bottom:-60px;width:190px;height:190px;opacity:.15;transform:rotate(-20deg);pointer-events:none; }
.invoice-banner-ornament img { width:100%;height:100%;object-fit:contain;filter:sepia(1) saturate(.6); }
.invoice-modal-top,.invoice-modal-dates { display:flex;justify-content:space-between;gap:18px;position:relative; }
.invoice-modal-top small { letter-spacing:2px;font-size:10px;opacity:.8; }
.invoice-modal-top h2 { margin:7px 0 0;color:white;font-size:25px; }
.invoice-modal-close { background:rgba(255,255,255,.2);color:white;border-color:rgba(255,255,255,.2); }
.invoice-modal-dates { justify-content:flex-start;margin-top:24px;gap:38px; }
.invoice-modal-dates strong { color:white; }
.invoice-modal-total { margin-top:24px;display:flex;flex-direction:column;gap:5px;position:relative; }
.invoice-modal-total small,.invoice-modal-total span { opacity:.82;font-size:12px; }
.invoice-modal-total strong { font-size:34px;color:white; }
.invoice-modal-body { padding:24px;overflow-y:auto; }
.invoice-modal-status-row { display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid #d8c8b6;gap:10px; }
.invoice-purchases-heading { display:flex;justify-content:space-between;align-items:center;margin:22px 0 12px; }
.invoice-purchases-heading h3 { margin:0;font-family:Cinzel,Georgia,serif; }
.invoice-purchases-heading span { color:#83705d;font-size:12px; }
.invoice-purchases-list { display:flex;flex-direction:column; }
.invoice-purchase-row { display:flex;align-items:center;gap:13px;padding:13px 0;border-bottom:1px solid #d9c9b7; }
.purchase-icon { width:38px;height:38px;flex-shrink:0;border-radius:12px;background:#d8c6b1;color:#594333;display:grid;place-items:center;font-size:22px; }
.purchase-description { display:flex;flex-direction:column;gap:5px;flex:1;min-width:0; }
.purchase-description strong { overflow-wrap:anywhere; }
.purchase-description small { font-size:12px;color:#84715e; }
.purchase-amount { white-space:nowrap; }
.invoice-modal-empty { margin:14px 0;padding:24px;background:#e4d6c4;border-radius:14px; }
.invoice-modal-actions { display:flex;gap:12px;justify-content:flex-end;margin-top:22px;flex-wrap:wrap; }
.invoice-modal-actions .btn-primary { min-width:170px; }
@media(max-width:700px) { .card-preview { min-height:275px; } .invoice-modal { max-height:95dvh; border-radius:24px 24px 0 0!important; } .invoice-modal-banner { padding:22px; } .invoice-modal-body { padding:18px; } .invoice-modal-total strong { font-size:30px; } .invoice-modal-actions { flex-direction:column; } .invoice-modal-actions button { width:100%; } }

</style>
