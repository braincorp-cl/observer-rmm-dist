<template>
  <!-- V2-G01 (enmiendas 2026-12-19 c y 2026-12-20): el valor de un campo
       personalizado sale igual en el Resumen, en la tabla de Ajustes y en el aviso
       «Valor por defecto». En un campo de texto, un valor que entero es de la
       lista cerrada (IP, MAC, versión, URL, ruta) va en Mono; una frase va entera
       en Archivo aunque traiga uno adentro (tanda sobre 30a4e2e). Con
       «entero», cada palabra va en .obs-token-entero y no se parte (V2-G06). --><span
    v-if="tipo !== 'text'"
    :class="{ mono: valorEnMono(tipo, valor) }"
    >{{ valor }}</span
  ><span v-else
    ><template v-for="(t, i) in trozosTexto(valor)" :key="i"
      ><span
        v-if="!t.esp && (t.mono || entero)"
        :class="{ mono: t.mono, 'obs-token-entero': entero }"
        >{{ t.s }}</span
      ><template v-else>{{ t.s }}</template></template
    ></span
  >
</template>

<script setup>
import { trozosTexto, valorEnMono } from "@/utils/campo-personalizado";

defineProps({
  tipo: { type: String, required: true },
  valor: { type: [String, Number, Boolean, Array], default: "" },
  entero: { type: Boolean, default: false },
});
</script>
