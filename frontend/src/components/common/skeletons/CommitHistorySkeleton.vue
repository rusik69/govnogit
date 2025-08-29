<template>
  <div class="commit-history-skeleton">
    <div
      v-for="n in count"
      :key="n"
      class="commit-item-skeleton"
    >
      <div class="commit-item-skeleton__avatar">
        <SkeletonLoader
          variant="avatar"
          :lines="1"
        />
      </div>
      <div class="commit-item-skeleton__content">
        <div class="commit-item-skeleton__message">
          <SkeletonLoader
            variant="text"
            :lines="1"
            height="1.25rem"
            :width="getMessageWidth(n)"
          />
        </div>
        <div class="commit-item-skeleton__meta">
          <SkeletonLoader
            variant="text"
            :lines="1"
            height="0.875rem"
            width="8rem"
          />
          <SkeletonLoader
            variant="text"
            :lines="1"
            height="0.875rem"
            width="6rem"
          />
        </div>
      </div>
      <div class="commit-item-skeleton__hash">
        <SkeletonLoader
          variant="text"
          :lines="1"
          height="1rem"
          width="5rem"
        />
      </div>
    </div>
  </div>
</template>

<script>
import SkeletonLoader from '../SkeletonLoader.vue'

export default {
  name: 'CommitHistorySkeleton',
  components: {
    SkeletonLoader
  },
  props: {
    count: {
      type: Number,
      default: 5
    }
  },
  methods: {
    getMessageWidth(index) {
      // Vary commit message widths to look more realistic
      const widths = ['70%', '85%', '60%', '75%', '90%', '65%']
      return widths[index % widths.length]
    }
  }
}
</script>

<style scoped>
.commit-history-skeleton {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.commit-item-skeleton {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  background: white;
}

.commit-item-skeleton__avatar {
  flex-shrink: 0;
}

.commit-item-skeleton__content {
  flex: 1;
  min-width: 0;
}

.commit-item-skeleton__message {
  margin-bottom: 0.5rem;
}

.commit-item-skeleton__meta {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.commit-item-skeleton__hash {
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .commit-item-skeleton {
    flex-direction: column;
    gap: 0.75rem;
  }

  .commit-item-skeleton__hash {
    align-self: flex-start;
  }
}

@media (prefers-color-scheme: dark) {
  .commit-item-skeleton {
    background: #1f2937;
    border-color: #374151;
  }
}
</style>
