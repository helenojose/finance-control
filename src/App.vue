<script setup>
import { ref } from 'vue'
import Lancamentos from './views/Lancamentos.vue'
import Cartoes from './views/Cartoes.vue'
import Dashboard from './views/Dashboard.vue'
import ContasFuturas from './views/ContasFuturas.vue'
import Relatorios from './views/Relatorios.vue'

const menuAtivo = ref('Dashboard')
const menu = [
  { nome: 'Dashboard', icone: '◫' },
  { nome: 'Lançamentos', icone: '⇄' },
  { nome: 'Cartões', icone: '▣' },
  { nome: 'Contas futuras', icone: '▤' },
  { nome: 'Relatórios', icone: '▥' },
]
</script>

<template>
  <div class="app-layout finance-shell">
    <aside class="sidebar finance-sidebar">
      <div class="brand finance-brand">
        <img src="/finance-logo.png" alt="Finance" class="brand-logo" />
        <div class="brand-copy"><strong>Finance</strong><small>Finanças pessoais</small></div>
      </div>
      <div class="menu-label">MENU</div>
      <nav class="navigation finance-navigation">
        <button v-for="item in menu" :key="item.nome" :class="{ active: menuAtivo === item.nome }" @click="menuAtivo = item.nome">
          <span class="nav-icon">{{ item.icone }}</span><span class="nav-label">{{ item.nome }}</span>
        </button>
      </nav>
      <div class="sidebar-bottom">
        <div class="profile finance-profile">
          <div class="avatar">H</div><div class="profile-copy"><strong>Heleno</strong><small>Conta pessoal</small></div>
        </div>
      </div>
    </aside>

    <main class="main-content finance-main">
      <header class="topbar finance-topbar">
        <div class="greeting"><span class="breadcrumb">{{ menuAtivo }}</span><strong>Olá, Heleno</strong><small>Vamos cuidar das suas finanças.</small></div>
        <div class="top-actions"><span class="current-date">Novembro de 2026</span><button class="icon-button" aria-label="Notificações">♧</button><div class="avatar small-avatar">H</div></div>
      </header>
      <div class="finance-content">
        <Dashboard v-if="menuAtivo === 'Dashboard'" />
        <Cartoes v-else-if="menuAtivo === 'Cartões'" />
        <Lancamentos v-else-if="menuAtivo === 'Lançamentos'" />
        <ContasFuturas v-else-if="menuAtivo === 'Contas futuras'" />
        <Relatorios v-else-if="menuAtivo === 'Relatórios'" />
      </div>
    </main>
    <nav class="mobile-navigation" aria-label="Navegação principal">
      <button v-for="item in menu" :key="item.nome" :class="{ active: menuAtivo === item.nome }" @click="menuAtivo = item.nome"><span>{{ item.icone }}</span><small>{{ item.nome }}</small></button>
    </nav>
  </div>
</template>
