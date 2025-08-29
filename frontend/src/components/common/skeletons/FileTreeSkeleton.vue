<template>
  <div class="file-tree-skeleton">
    <div
      v-for="n in count"
      :key="n"
      class="file-item-skeleton"
      :style="{ paddingLeft: `${getIndentLevel(n) * 1.5}rem` }"
    >
      <div class="file-item-skeleton__content">
        <SkeletonLoader
          variant="text"
          :lines="1"
          height="1rem"
          width="1rem"
        />
        <SkeletonLoader
          variant="text"
          :lines="1"
          height="1rem"
          :width="getFileNameWidth(n)"
        />
      </div>
    </div>
  </div>
</template>

<script>
import SkeletonLoader from '../SkeletonLoader.vue'

export default {
  name: 'FileTreeSkeleton',
  components: {
    SkeletonLoader
  },
  props: {
    count: {
      type: Number,
      default: 8
    }
  },
  methods: {
    getIndentLevel(index) {
      // Create a realistic file tree structure with varying indent levels
      const patterns = [0, 0, 1, 1, 2, 1, 0, 1, 2, 2, 1, 0]
      return patterns[index % patterns.length] || 0
    },
    getFileNameWidth(index) {
      // Vary the width to simulate different file name lengths
      const widths = ['8rem', '12rem', '6rem', '10rem', '14rem', '7rem', '9rem', '11rem']
      return widths[index % widths.length]
    }
  }
}
</script>

<style scoped>
.file-tree-skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem;
  background: white;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
}

.file-item-skeleton {
  display: flex;
  align-items: center;
  padding: 0.25rem 0;
}

.file-item-skeleton__content {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
}

@media (prefers-color-scheme: dark) {
  .file-tree-skeleton {
    background: #1f2937;
    border-color: #374151;
  }
}
</style>
