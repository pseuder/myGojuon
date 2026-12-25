<template>
  <el-popover
    v-if="iconTags.length"
    placement="top"
    trigger="hover"
    width="auto"
    :popper-style="{ minWidth: 'auto', padding: '6px 12px' }"
  >
    <template #reference>
      <el-tag :type="type" class="cursor-help">{{ tag }}</el-tag>
    </template>
    <div v-for="item in iconTags" :key="item.icon" class="whitespace-nowrap">
      {{ item.icon }} {{ t(item.labelKey) }}
    </div>
  </el-popover>
  <el-tag v-else :type="type">{{ tag }}</el-tag>
</template>

<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { findIconTags } from "@/utils/songTags.js";

const props = defineProps({
  tag: { type: String, required: true },
  type: { type: String, default: "info" },
});

const { t } = useI18n();
const iconTags = computed(() => findIconTags(props.tag));
</script>
