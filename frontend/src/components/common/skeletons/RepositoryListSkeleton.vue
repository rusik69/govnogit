<template>
  <div class="repository-list-skeleton">
    <div
      v-for="n in count"
      :key="n"
      class="repository-item-skeleton"
    >
      <div class="repository-item-skeleton__header">
        <SkeletonLoader
          variant="text"
          :lines="1"
          height="1.5rem"
          width="60%"
        />
        <SkeletonLoader
          variant="button"
          :lines="1"
          height="2rem"
          width="5rem"
        />
      </div>
      <div class="repository-item-skeleton__description">
        <SkeletonLoader
          variant="text"
          :lines="2"
          last-line-width="75%"
        />
      </div>
      <div class="repository-item-skeleton__meta">
        <SkeletonLoader
          variant="text"
          :lines="1"
          height="0.875rem"
          width="40%"
        />
      </div>
    </div>
  </div>
</template>

<script>
import SkeletonLoader from '../SkeletonLoader.vue'

export default {
  name: 'RepositoryListSkeleton',
  components: {
    SkeletonLoader
  },
  props: {
    count: {
      type: Number,
      default: 3
    }
  }
}
</script>

<style scoped>
.repository-list-skeleton {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.repository-item-skeleton {
  padding: 1.5rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  background: white;
}

.repository-item-skeleton__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.repository-item-skeleton__description {
  margin-bottom: 1rem;
}

.repository-item-skeleton__meta {
  display: flex;
  align-items: center;
  gap: 1rem;
}

@media (prefers-color-scheme: dark) {
  .repository-item-skeleton {
    background: #1f2937;
    border-color: #374151;
  }
}
</style>
