
import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

const STORAGE_KEY = 'finance-control-data'

function dataHoje() {
  const hoje = new Date()
  const ano = hoje.getFullYear()
  const mes = String(hoje.getMonth() + 1).padStart(2, '0')
  const dia = String(hoje.getDate()).padStart(2, '0')

  return `${ano}-${mes}-${dia}`
}

function loadData() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')

    const cards = (data.cards || []).map(card => ({
      ...card,
      closingDay: Number(card.closingDay || 10),
      dueDay: Number(card.dueDay || 17)
    }))

    const transactions = (data.transactions || []).map(item => {
      if (item.type === 'expense' && !item.cardId && ['cash','debit','pix','transfer'].includes(item.paymentMethod) && item.status !== 'paid') {
        item = { ...item, status: 'paid', amountPaid: Number(item.amount || 0), settlements: item.settlements?.length ? item.settlements : [{ amount: Number(item.amount || 0), date: item.date }] }
      }
      if (!item.cardId || !item.date) return item

      const card = cards.find(c => c.id === item.cardId)
      if (!card) return item

      const invoiceMonth = item.invoiceMonth ||
        calcularMesFatura(item.date, card)

      return {
        ...item,
        invoiceMonth,
        dueDate: calcularVencimento(invoiceMonth, card)
      }
    })

    return {
      transactions,
      cards,
      payments: data.payments || [],
      futureBills: data.futureBills || [],
      futureBillPayments: data.futureBillPayments || []
    }
  } catch {
    return {
      transactions: [],
      cards: [],
      payments: [],
      futureBills: [],
      futureBillPayments: []
    }
  }
}


// Valores efetivamente recebidos/pagos: centraliza compatibilidade com registros antigos.
function valorLiquidadoTransacao(item) {
  if (Array.isArray(item.settlements) && item.settlements.length) {
    return item.settlements.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  }
  if (item.status === 'paid') return Number(item.amount || 0)
  return Number(item.amountPaid || 0)
}

function pagamentosPorData(lista, dateKey = 'date') {
  return lista.flatMap(item => (item.settlements || []).map(payment => ({
    date: payment.date || item[dateKey], amount: Number(payment.amount || 0)
  })))
}

function id() {
  return crypto.randomUUID()
}

function dateString(year, month, day) {
  const lastDay = new Date(year, month, 0).getDate()
  const date = new Date(year, month - 1, Math.min(day, lastDay))

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-')
}

function addMonths(date, months) {
  const [year, month, day] = date.split('-').map(Number)
  const target = new Date(year, month - 1 + months, 1)

  return dateString(
    target.getFullYear(),
    target.getMonth() + 1,
    day
  )
}

// Identifica o mês em que o ciclo da fatura termina.
function calcularMesFatura(purchaseDate, card) {
  const [year, month, day] = purchaseDate.split('-').map(Number)

  const mesFechamento = day <= card.closingDay
    ? `${year}-${String(month).padStart(2, '0')}`
    : addMonths(
        `${year}-${String(month).padStart(2, '0')}-01`,
        1
      ).slice(0, 7)

  return mesFechamento
}

// Calcula o vencimento a partir do fechamento e vencimento do cartão.
function calcularVencimento(invoiceMonth, card) {
  const mesVencimento = card.dueDay <= card.closingDay
    ? addMonths(`${invoiceMonth}-01`, 1).slice(0, 7)
    : invoiceMonth

  const [dueYear, dueMonth] = mesVencimento.split('-').map(Number)

  return dateString(dueYear, dueMonth, card.dueDay)
}

function getInvoiceInfo(purchaseDate, card, installmentIndex = 0) {
  const firstInvoice = calcularMesFatura(purchaseDate, card)

  const invoiceMonth = addMonths(
    `${firstInvoice}-01`,
    installmentIndex
  ).slice(0, 7)

  return {
    invoiceMonth,
    dueDate: calcularVencimento(invoiceMonth, card)
  }
}

export const useFinanceStore = defineStore('finance', () => {
  const initial = loadData()

  const transactions = ref(initial.transactions)
  const cards = ref(initial.cards)
  const payments = ref(initial.payments)

  const futureBills = ref(initial.futureBills || [])
  const futureBillPayments = ref(initial.futureBillPayments || [])

  watch(
    [
      transactions,
      cards,
      payments,
      futureBills,
      futureBillPayments
    ],
    () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        transactions: transactions.value,
        cards: cards.value,
        payments: payments.value,
        futureBills: futureBills.value,
        futureBillPayments: futureBillPayments.value
      }))
    },
    { deep: true }
  )

  // CARTÕES

  function addCard(data) {
    const name = data.name?.trim()

    if (!name) throw new Error('Informe o nome do cartão.')

    if (cards.value.some(card =>
      card.name.toLowerCase() === name.toLowerCase()
    )) {
      throw new Error('Esse cartão já está cadastrado.')
    }

    const card = {
      id: id(),
      name,
      color: data.color || '#7865e9',
      closingDay: Number(data.closingDay || 10),
      dueDay: Number(data.dueDay || 17),
      createdAt: new Date().toISOString()
    }

    if (
      card.closingDay < 1 || card.closingDay > 31 ||
      card.dueDay < 1 || card.dueDay > 31
    ) {
      throw new Error('Os dias devem estar entre 1 e 31.')
    }

    cards.value.push(card)
    return card
  }

  function deleteCard(cardId) {
    const possuiLancamentos = transactions.value.some(
      item => item.cardId === cardId
    )

    const possuiContasFuturas = futureBills.value.some(
      item => item.cardId === cardId && item.active
    )

    if (possuiLancamentos || possuiContasFuturas) {
      throw new Error(
        'Este cartão possui lançamentos ou contas futuras vinculadas.'
      )
    }

    cards.value = cards.value.filter(card => card.id !== cardId)
  }

  // LANÇAMENTOS

  function addTransaction(data) {
    const amount = Number(data.amount)
    const installments = Number(data.installments || 1)

    if (!data.description?.trim()) {
      throw new Error('Informe a descrição.')
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Informe um valor válido.')
    }

    if (!data.date) throw new Error('Informe a data.')

    if (!Number.isInteger(installments) || installments < 1 || installments > 48) {
      throw new Error('Use entre 1 e 48 parcelas.')
    }

    const isCard = data.type === 'expense' && data.paymentMethod === 'card'

    const card = isCard
      ? cards.value.find(item => item.id === data.cardId)
      : null

    if (isCard && !card) {
      throw new Error('Selecione um cartão cadastrado.')
    }

    if (installments > 1 && !isCard) {
      throw new Error('Parcelamento disponível somente no crédito.')
    }

    const parentId = id()

    // O valor informado é o valor DE CADA PARCELA.
    const installmentAmount = Math.round(amount * 100) / 100

    const created = []

    for (let i = 0; i < installments; i++) {
      const transactionDate = addMonths(data.date, i)

      const invoice = card
        ? getInvoiceInfo(data.date, card, i)
        : null

      const transaction = {
        id: id(),
        parentId,
        description: data.description.trim(),
        category: data.category || 'Outros',
        type: data.type,
        amount: installmentAmount,
        date: transactionDate,
        paymentMethod: data.paymentMethod || 'cash',
        cardId: card?.id || null,
        installmentNumber: i + 1,
        totalInstallments: installments,
        status: isCard ? 'pending' : (data.type === 'expense' && ['cash','debit','pix','transfer'].includes(data.paymentMethod) ? 'paid' : (data.status || 'pending')),
        amountPaid: (!isCard && data.type === 'expense' && ['cash','debit','pix','transfer'].includes(data.paymentMethod)) ? installmentAmount : Number(data.amountPaid || 0),
        settlements: (!isCard && data.type === 'expense' && ['cash','debit','pix','transfer'].includes(data.paymentMethod)) ? [{ amount: installmentAmount, date: transactionDate }] : (data.settlements || []),
        invoiceMonth: invoice?.invoiceMonth || null,
        dueDate: invoice?.dueDate || data.dueDate || transactionDate,
        notes: data.notes || '',
        cancelled: false,
        createdAt: new Date().toISOString()
      }

      transactions.value.push(transaction)
      created.push(transaction)
    }

    return created
  }

  // FATURAS

  const invoices = computed(() => {
    const groups = new Map()

    function adicionarItem(item) {
      const key = `${item.cardId}_${item.invoiceMonth}`

      if (!groups.has(key)) {
        const card = cards.value.find(c => c.id === item.cardId)

        groups.set(key, {
          id: key,
          cardId: item.cardId,
          cardName: card?.name || 'Cartão',
          color: card?.color || '#7865e9',
          month: item.invoiceMonth,
          dueDate: item.dueDate,
          items: [],
          total: 0
        })
      }

      const invoice = groups.get(key)

      invoice.items.push(item)
      invoice.total += item.amount
    }

    // Lançamentos normais de cartão.
    transactions.value
      .filter(item =>
        item.type === 'expense' &&
        item.cardId &&
        !item.cancelled
      )
      .forEach(adicionarItem)

    // Contas futuras vinculadas ao crédito.
    // Elas entram diretamente na fatura, sem criar lançamentos duplicados.
    const ocorrenciasCredito = getFutureBillOccurrences(
      '1900-01-01',
      '2999-12-31'
    )

    ocorrenciasCredito
      .filter(item =>
        item.paymentMethod === 'credit' &&
        item.cardId
      )
      .forEach(item => {
        const card = cards.value.find(c => c.id === item.cardId)

        if (!card) return

        const invoiceInfo = getInvoiceInfo(item.date, card)

        adicionarItem({
          id: `future_${item.id}`,
          futureBillOccurrenceId: item.id,
          description: item.description,
          category: item.category || 'Outros',
          type: 'expense',
          amount: item.amount,
          date: item.date,
          paymentMethod: 'card',
          cardId: card.id,
          installmentNumber: 1,
          totalInstallments: 1,
          status: 'pending',
          invoiceMonth: invoiceInfo.invoiceMonth,
          dueDate: invoiceInfo.dueDate,
          notes: item.notes || '',
          cancelled: false,
          isFutureBill: true
        })
      })

    return Array.from(groups.values()).map(invoice => {
      const paid = payments.value
        .filter(payment => payment.invoiceId === invoice.id)
        .reduce((sum, payment) => sum + payment.amount, 0)

      const remaining = Math.max(0, invoice.total - paid)
      const today = dataHoje()

      let status = 'pending'

      if (remaining <= 0.001) {
        status = 'paid'
      } else if (invoice.dueDate < today) {
        status = 'overdue'
      } else if (paid > 0) {
        status = 'partially_paid'
      }

      return {
        ...invoice,
        paid,
        remaining,
        status
      }
    }).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  })

  // Situação real de cada lançamento, considerando a fatura.
  function getTransactionStatus(transaction) {
    if (!transaction.cardId) {
      return transaction.status || 'pending'
    }

    const invoice = invoices.value.find(item =>
      item.cardId === transaction.cardId &&
      item.month === transaction.invoiceMonth
    )

    return invoice?.status || 'pending'
  }

  function payInvoice(invoiceId, amount, date) {
    const invoice = invoices.value.find(item => item.id === invoiceId)
    const value = Number(amount)

    if (!invoice) throw new Error('Fatura não encontrada.')

    if (!Number.isFinite(value) || value <= 0) {
      throw new Error('Informe um valor válido.')
    }

    if (value > invoice.remaining + 0.001) {
      throw new Error('O pagamento não pode superar o saldo da fatura.')
    }

    payments.value.push({
      id: id(),
      invoiceId,
      amount: Math.round(value * 100) / 100,
      date,
      createdAt: new Date().toISOString()
    })
  }

  // RECEITAS E CONTAS FORA DO CARTÃO

  function settleTransaction(transactionId, amount, date) {
    const transaction = transactions.value.find(item => item.id === transactionId)

    if (!transaction) throw new Error('Lançamento não encontrado.')

    if (transaction.cardId) {
      throw new Error('Compras no crédito são pagas pelo pagamento da fatura.')
    }

    const value = Number(amount)
    const remaining = transaction.amount - (transaction.amountPaid || 0)

    if (!Number.isFinite(value) || value <= 0 || value > remaining + 0.001) {
      throw new Error('Informe um valor válido.')
    }

    transaction.amountPaid = Math.round(
      ((transaction.amountPaid || 0) + value) * 100
    ) / 100

    transaction.status = transaction.amountPaid >= transaction.amount - 0.001
      ? 'paid'
      : 'partially_paid'

    transaction.settlements = transaction.settlements || []
    transaction.settlements.push({ amount: value, date })
  }

  function deleteTransaction(parentId) {
    transactions.value = transactions.value.filter(
      item => item.parentId !== parentId
    )
  }

  // CONTAS FUTURAS

  function addFutureBill(data) {
    const description = data.description?.trim()
    const amount = Number(data.amount)
    const recurrence = data.recurrence || 'once'

    if (!description) {
      throw new Error('Informe a descrição da conta.')
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Informe um valor válido.')
    }

    if (!data.startDate) {
      throw new Error('Informe o primeiro vencimento.')
    }

    if (!['once', 'monthly', 'yearly'].includes(recurrence)) {
      throw new Error('Tipo de recorrência inválido.')
    }

    if (data.paymentMethod === 'credit') {
      const card = cards.value.find(item => item.id === data.cardId)

      if (!card) {
        throw new Error('Selecione um cartão cadastrado.')
      }
    }

    const bill = {
      id: id(),
      description,
      amount: Math.round(amount * 100) / 100,
      category: data.category || 'Outros',
      recurrence,
      startDate: data.startDate,
      endDate: data.endDate || null,
      paymentMethod: data.paymentMethod || 'cash',
      cardId: data.paymentMethod === 'credit' ? data.cardId : null,
      notes: data.notes || '',
      amountChanges: [],
      active: true,
      createdAt: new Date().toISOString()
    }

    futureBills.value.push(bill)

    return bill
  }

  function updateFutureBill(billId, data) {
    const bill = futureBills.value.find(item => item.id === billId)

    if (!bill) {
      throw new Error('Conta futura não encontrada.')
    }

    if (data.paymentMethod === 'credit') {
      const card = cards.value.find(item => item.id === data.cardId)

      if (!card) {
        throw new Error('Selecione um cartão cadastrado.')
      }
    }

    if (data.amount !== undefined) {
      const amount = Number(data.amount)

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Informe um valor válido.')
      }

      const proximoMes = addMonths(dataHoje(), 1).slice(0, 7)

      bill.amountChanges = bill.amountChanges || []

      bill.amountChanges = bill.amountChanges.filter(
        change => change.effectiveFrom !== proximoMes
      )

      bill.amountChanges.push({
        amount: Math.round(amount * 100) / 100,
        effectiveFrom: proximoMes
      })

      bill.amountChanges.sort((a, b) =>
        a.effectiveFrom.localeCompare(b.effectiveFrom)
      )
    }

    const camposPermitidos = [
      'description',
      'category',
      'paymentMethod',
      'notes',
      'endDate',
      'cardId'
    ]

    camposPermitidos.forEach(campo => {
      if (data[campo] !== undefined) {
        bill[campo] = data[campo]
      }
    })

    if (bill.paymentMethod !== 'credit') {
      bill.cardId = null
    }

    return bill
  }

  function deleteFutureBill(billId) {
    const bill = futureBills.value.find(item => item.id === billId)

    if (!bill) {
      throw new Error('Conta futura não encontrada.')
    }

    bill.active = false

    return bill
  }

  function getFutureBillOccurrences(
    startDate = dataHoje(),
    endDate = addMonths(dataHoje(), 12)
  ) {
    const occurrences = []

    const inicio = startDate.slice(0, 10)
    const fim = endDate.slice(0, 10)

    futureBills.value
      .filter(bill => bill.active)
      .forEach(bill => {
        const [startYear, startMonth, startDay] =
          bill.startDate.split('-').map(Number)

        const firstMonth = new Date(startYear, startMonth - 1, 1)

        const [endYear, endMonth] = fim.split('-').map(Number)
        const lastMonth = new Date(endYear, endMonth - 1, 1)

        const changes = bill.amountChanges || []

        const gerarOcorrencia = (year, month, day) => {
          const dueDate = dateString(year, month, day)

          if (dueDate < inicio || dueDate > fim) return
          if (bill.endDate && dueDate > bill.endDate) return

          const period = dueDate.slice(0, 7)

          let amount = bill.amount

          changes
            .filter(change => change.effectiveFrom <= period)
            .forEach(change => {
              amount = change.amount
            })

          const occurrenceId = `${bill.id}_${dueDate}`

          // Contas no crédito não utilizam pagamentos individuais
          // da tela Contas Futuras. São pagas através da fatura.
          const isCredit = bill.paymentMethod === 'credit'

          const paid = isCredit
            ? 0
            : futureBillPayments.value
                .filter(payment => payment.occurrenceId === occurrenceId)
                .reduce((sum, payment) => sum + payment.amount, 0)

          const remaining = Math.max(0, amount - paid)

          let status = 'pending'

          if (!isCredit) {
            if (remaining <= 0.001) {
              status = 'paid'
            } else if (paid > 0) {
              status = 'partially_paid'
            } else if (dueDate < dataHoje()) {
              status = 'overdue'
            }
          } else {
            // O status do crédito será acompanhado na fatura do cartão.
            status = 'pending'
          }

          occurrences.push({
            id: occurrenceId,
            billId: bill.id,
            description: bill.description,
            category: bill.category,
            paymentMethod: bill.paymentMethod,
            cardId: bill.cardId || null,
            notes: bill.notes,
            recurrence: bill.recurrence,
            date: dueDate,
            amount,
            paid,
            remaining,
            status,
            isCredit: isCredit
          })
        }

        if (bill.recurrence === 'once') {
          gerarOcorrencia(startYear, startMonth, startDay)
          return
        }

        let current = new Date(
          firstMonth.getFullYear(),
          firstMonth.getMonth(),
          1
        )

        while (current <= lastMonth) {
          const year = current.getFullYear()
          const month = current.getMonth() + 1

          if (bill.recurrence === 'monthly') {
            gerarOcorrencia(year, month, startDay)
          }

          if (
            bill.recurrence === 'yearly' &&
            month === startMonth
          ) {
            gerarOcorrencia(year, month, startDay)
          }

          current.setMonth(current.getMonth() + 1)
        }
      })

    return occurrences.sort((a, b) =>
      a.date.localeCompare(b.date)
    )
  }

  function payFutureBill(occurrenceId, amount, date) {
    const occurrences = getFutureBillOccurrences(
      '1900-01-01',
      '2999-12-31'
    )

    const occurrence = occurrences.find(
      item => item.id === occurrenceId
    )

    const value = Number(amount)

    if (!occurrence) {
      throw new Error('Conta futura não encontrada.')
    }

    if (occurrence.isCredit) {
      throw new Error(
        'Esta conta está vinculada a uma fatura de cartão. O pagamento deve ser realizado na fatura.'
      )
    }

    if (!Number.isFinite(value) || value <= 0) {
      throw new Error('Informe um valor válido.')
    }

    if (value > occurrence.remaining + 0.001) {
      throw new Error('O pagamento supera o saldo pendente.')
    }

    futureBillPayments.value.push({
      id: id(),
      occurrenceId,
      billId: occurrence.billId,
      amount: Math.round(value * 100) / 100,
      date: date || dataHoje(),
      createdAt: new Date().toISOString()
    })
  }

  function getFutureBillById(billId) {
    return futureBills.value.find(item => item.id === billId)
  }

  // SALDO ACUMULADO: calcula entradas e saídas liquidadas pela data real do pagamento.
  function getBalanceAt(endDate = dataHoje()) {
    let income = 0
    let expenses = 0

    transactions.value.filter(item => !item.cancelled && !item.cardId).forEach(item => {
      const settlements = item.settlements || []
      if (settlements.length) {
        const total = settlements.filter(p => (p.date || item.date) <= endDate)
          .reduce((sum, p) => sum + Number(p.amount || 0), 0)
        if (item.type === 'income') income += total
        else if (item.type === 'expense') expenses += total
      } else if (item.status === 'paid') {
        if (item.date <= endDate) {
          if (item.type === 'income') income += Number(item.amount || 0)
          else if (item.type === 'expense') expenses += Number(item.amount || 0)
        }
      } else if (item.amountPaid > 0) {
        // Compatibilidade com dados antigos sem histórico de liquidação.
        if (item.date <= endDate) {
          if (item.type === 'income') income += Number(item.amountPaid || 0)
          else if (item.type === 'expense') expenses += Number(item.amountPaid || 0)
        }
      }
    })

    payments.value.filter(p => p.date <= endDate).forEach(p => { expenses += Number(p.amount || 0) })
    futureBillPayments.value.filter(p => p.date <= endDate).forEach(p => { expenses += Number(p.amount || 0) })
    return income - expenses
  }

  // RESUMO MENSAL

  function getMonthlySummary(year, month) {
    const prefix = `${year}-${String(month).padStart(2, '0')}`

    const items = transactions.value.filter(
      item => item.date.startsWith(prefix) && !item.cancelled
    )

    const inicio = `${prefix}-01`
    const fim = `${prefix}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`
    const liquidadoNoPeriodo = item => (item.settlements || []).length
      ? item.settlements.filter(p => (p.date || item.date) >= inicio && (p.date || item.date) <= fim).reduce((sum,p)=>sum+Number(p.amount||0),0)
      : (item.status === 'paid' && item.date >= inicio && item.date <= fim ? Number(item.amount||0) : (item.date >= inicio && item.date <= fim ? Number(item.amountPaid||0) : 0))

    const incomeReceived = items
      .filter(item => item.type === 'income')
      .reduce((sum, item) => sum + liquidadoNoPeriodo(item), 0)

    const incomeExpected = items
      .filter(item => item.type === 'income')
      .reduce((sum, item) => sum + Math.max(0, Number(item.amount || 0) - valorLiquidadoTransacao(item)), 0)

    const bills = items
      .filter(item => item.type === 'expense' && !item.cardId)
      .reduce((sum, item) => sum + Math.max(0, Number(item.amount || 0) - valorLiquidadoTransacao(item)), 0)

    const cardInvoices = invoices.value
      .filter(invoice => invoice.month === prefix)
      .reduce((sum, invoice) => sum + invoice.remaining, 0)

    const paidExpenses = items
      .filter(item => item.type === 'expense' && !item.cardId)
      .reduce((sum, item) => sum + liquidadoNoPeriodo(item), 0)

    const prev = new Date(year, month - 1, 0)
    const openingBalance = getBalanceAt(`${prev.getFullYear()}-${String(prev.getMonth()+1).padStart(2,'0')}-${String(prev.getDate()).padStart(2,'0')}`)
    const monthNet = incomeReceived - paidExpenses - payments.value.filter(p => p.date >= inicio && p.date <= fim).reduce((sum,p)=>sum+Number(p.amount||0),0) - futureBillPayments.value.filter(p => p.date >= inicio && p.date <= fim).reduce((sum,p)=>sum+Number(p.amount||0),0)
    const closingBalance = getBalanceAt(fim)

    return {
      incomeReceived,
      openingBalance,
      monthNet,
      closingBalance,
      incomeExpected,
      bills,
      cardInvoices,
      paidExpenses,
      totalCommitted: bills + cardInvoices,
      projectedBalance: incomeReceived + incomeExpected - bills - cardInvoices,
      accumulatedBalance: getBalanceAt(fim)
    }
  }

  const totalCards = computed(() => cards.value.length)

  return {
    transactions,
    cards,
    payments,
    invoices,
    totalCards,
    addCard,
    deleteCard,
    addTransaction,
    deleteTransaction,
    payInvoice,
    settleTransaction,
    getMonthlySummary,
    getBalanceAt,
    getTransactionStatus,
    futureBills,
    futureBillPayments,
    addFutureBill,
    updateFutureBill,
    deleteFutureBill,
    getFutureBillOccurrences,
    payFutureBill,
    getFutureBillById
  }
})
