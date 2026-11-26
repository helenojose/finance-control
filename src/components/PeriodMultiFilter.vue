<script setup>
import { computed, ref } from 'vue'
const props = defineProps({ modelValue: { type: Array, default: () => [] }, label: { type: String, default: 'Filtrar período' } })
const emit = defineEmits(['update:modelValue'])
const year = ref(new Date().getFullYear())
const months = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const currentYearSelected = computed(() => props.modelValue.filter(m => m.startsWith(`${year.value}-`)).length)
function monthKey(i) { return `${year.value}-${String(i + 1).padStart(2,'0')}` }
function toggle(i) {
 const key = monthKey(i); const list = [...props.modelValue]
 const idx = list.indexOf(key)
 if (idx >= 0) list.splice(idx,1); else list.push(key)
 emit('update:modelValue', list.sort())
}
function clear() { emit('update:modelValue', []) }
function selectYear() { emit('update:modelValue', months.map((_,i)=>monthKey(i))) }
</script>
<template>
<section class="period-multi-filter">
 <div class="period-multi-head"><div><strong>{{ label }}</strong><small>Escolha os meses que deseja analisar.</small></div><button type="button" class="period-multi-clear" @click="clear">Limpar filtros</button></div>
 <div class="period-multi-year"><label>Ano dos meses</label><input type="number" min="2000" max="2100" v-model.number="year"/><button type="button" @click="selectYear">Selecionar ano</button></div>
 <div class="period-multi-grid"><button v-for="(name,i) in months" :key="name" type="button" :class="{selected:modelValue.includes(monthKey(i))}" @click="toggle(i)">{{name}}</button></div>
 <div class="period-multi-selected"><small>{{ modelValue.length }} mês(es) selecionado(s)</small><div v-if="modelValue.length" class="period-multi-tags"><span v-for="key in modelValue" :key="key">{{ months[Number(key.slice(5))-1].slice(0,3) }} {{key.slice(0,4) }}</span></div></div>
</section>
</template>
<style scoped>
.period-multi-filter{border:1px solid #cdbba4;background:#f2e7d8;border-radius:16px;padding:16px;margin:0 0 22px;color:#49372c}.period-multi-head{display:flex;justify-content:space-between;align-items:center;gap:12px}.period-multi-head div{display:flex;flex-direction:column;gap:4px}.period-multi-head small,.period-multi-selected small{color:#8d7867;font-size:12px}.period-multi-clear,.period-multi-year button{border:1px solid #cdbba4;background:#e7d6c1;color:#573f30;border-radius:999px;padding:8px 12px;cursor:pointer;font-size:12px}.period-multi-year{display:flex;align-items:end;gap:10px;margin:14px 0}.period-multi-year label{display:block;font-size:12px;color:#8d7867}.period-multi-year input{display:block;width:120px;border:1px solid #cdbba4;border-radius:9px;padding:9px;background:#fff8ef;color:#49372c}.period-multi-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}.period-multi-grid button{border:1px solid #cdbba4;border-radius:10px;background:#e8dac8;padding:10px 5px;color:#654b3b;cursor:pointer;font-size:12px;transition:.15s}.period-multi-grid button.selected{background:#795746;color:#fff;border-color:#795746;box-shadow:0 3px 8px #79574633}.period-multi-selected{margin-top:12px}.period-multi-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}.period-multi-tags span{font-size:11px;border-radius:999px;padding:4px 8px;background:#d8c4ad;color:#604534}@media(max-width:650px){.period-multi-filter{padding:12px}.period-multi-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.period-multi-head{align-items:flex-start}.period-multi-year{flex-wrap:wrap}}
</style>
