<template>
  <div class="commit-history">
    <div class="commit-history-header">
      <h3>Commit History</h3>
      <div class="commit-actions">
        <button
          class="btn-refresh"
          @click="refreshCommits"
          :disabled="loading"
        >
          <span v-if="loading">Loading...</span>
          <span v-else>Refresh</span>
        </button>
      </div>
    </div>

    <div v-if="error" class="error-message">
      {{ error }}
    </div>

    <div v-if="loading && commits.length === 0" class="loading-state">
      <div class="loading-spinner"></div>
      <p>Loading commits...</p>
    </div>

    <div v-else-if="commits.length === 0 && !loading" class="empty-state">
      <p>No commits found in this repository.</p>
    </div>

    <div v-else class="commit-list">
      <div
        v-for="commit in commits"
        :key="commit.hash"
        class="commit-item"
        @click="selectCommit(commit)"
        :class="{ selected: selectedCommit?.hash === commit.hash }"
      >
        <div class="commit-avatar">
          <div class="avatar-placeholder">
            {{ getAuthorInitials(commit.author) }}
          </div>
        </div>

        <div class="commit-content">
          <div class="commit-message">
            {{ commit.message }}
          </div>

          <div class="commit-meta">
            <span class="commit-author">{{ commit.author }}</span>
            <span class="commit-date">{{ formatDate(commit.timestamp) }}</span>
            <span class="commit-hash" :title="commit.hash">
              {{ commit.hash.substring(0, 7) }}
            </span>
          </div>
        </div>

        <div class="commit-actions">
          <button
            class="btn-view-diff"
            @click.stop="viewCommitDiff(commit)"
            :title="`View diff for ${commit.hash.substring(0, 7)}`"
          >
            View Diff
          </button>
        </div>
      </div>
    </div>

    <div v-if="hasMore && !loading" class="pagination">
      <button
        class="btn-load-more"
        @click="loadMoreCommits"
        :disabled="loading"
      >
        Load More Commits
      </button>
    </div>

    <div v-if="loading && commits.length > 0" class="loading-more">
      Loading more commits...
    </div>
  </div>
</template>

<script>
export default {
  name: 'CommitHistory',
  props: {
    repositoryId: {
      type: [String, Number],
      required: true
    },
    filePath: {
      type: String,
      default: null
    }
  },
  emits: ['commit-selected', 'view-diff'],
  data() {
    return {
      commits: [],
      selectedCommit: null,
      loading: false,
      error: null,
      hasMore: false,
      currentOffset: 0,
      limit: 20
    }
  },
  methods: {
    async loadCommits(reset = true) {
      if (reset) {
        this.currentOffset = 0
        this.commits = []
      }

      this.loading = true
      this.error = null

      try {
        const result = await this.$store.dispatch('fetchRepositoryCommits', {
          id: this.repositoryId,
          limit: this.limit,
          offset: this.currentOffset,
          path: this.filePath
        })

        if (result.success) {
          if (reset) {
            this.commits = result.data.commits || []
          } else {
            this.commits.push(...(result.data.commits || []))
          }

          this.hasMore = result.data.has_more || false
          this.currentOffset += this.limit
        } else {
          this.error = result.error || 'Failed to load commits'
        }
      } catch (error) {
        console.error('Error loading commits:', error)
        this.error = 'Failed to load commits'
      } finally {
        this.loading = false
      }
    },

    async loadMoreCommits() {
      if (!this.hasMore || this.loading) return
      await this.loadCommits(false)
    },

    async refreshCommits() {
      await this.loadCommits(true)
    },

    selectCommit(commit) {
      this.selectedCommit = commit
      this.$emit('commit-selected', commit)
    },

    viewCommitDiff(commit) {
      this.$emit('view-diff', commit)
    },

    getAuthorInitials(author) {
      if (!author || author.trim() === '') return '?'
      const parts = author.trim().split(' ').filter(part => part.length > 0)
      if (parts.length >= 2) {
        return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase()
      }
      return author.trim().charAt(0).toUpperCase()
    },

    formatDate(timestamp) {
      if (!timestamp) return 'Unknown date'

      const date = new Date(timestamp)
      const now = new Date()
      const diffMs = now - date
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

      if (diffDays === 0) {
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
        if (diffHours === 0) {
          const diffMinutes = Math.floor(diffMs / (1000 * 60))
          return diffMinutes <= 1 ? 'Just now' : `${diffMinutes} minutes ago`
        }
        return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`
      } else if (diffDays === 1) {
        return 'Yesterday'
      } else if (diffDays < 7) {
        return `${diffDays} days ago`
      } else {
        return date.toLocaleDateString()
      }
    }
  },

  async mounted() {
    await this.loadCommits()
  },

  watch: {
    repositoryId: {
      handler() {
        this.loadCommits()
      },
      immediate: false
    },
    filePath: {
      handler() {
        this.loadCommits()
      },
      immediate: false
    }
  }
}
</script>

<style scoped>
.commit-history {
  background: white;
  border-radius: 8px;
  border: 1px solid #e1e5e9;
}

.commit-history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e1e5e9;
  background: #f8f9fa;
  border-radius: 8px 8px 0 0;
}

.commit-history-header h3 {
  margin: 0;
  color: #333;
  font-size: 1.1rem;
  font-weight: 600;
}

.commit-actions {
  display: flex;
  gap: 0.5rem;
}

.btn-refresh {
  padding: 0.5rem 1rem;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  transition: background-color 0.2s;
}

.btn-refresh:hover:not(:disabled) {
  background: #0056b3;
}

.btn-refresh:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.error-message {
  padding: 1rem 1.5rem;
  background: #f8d7da;
  color: #721c24;
  border-bottom: 1px solid #e1e5e9;
}

.loading-state,
.empty-state {
  padding: 3rem 1.5rem;
  text-align: center;
  color: #666;
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #f3f3f3;
  border-top: 3px solid #007bff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.commit-list {
  max-height: 600px;
  overflow-y: auto;
}

.commit-item {
  display: flex;
  align-items: flex-start;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e1e5e9;
  cursor: pointer;
  transition: background-color 0.2s;
}

.commit-item:hover {
  background: #f8f9fa;
}

.commit-item.selected {
  background: #e3f2fd;
  border-left: 3px solid #007bff;
}

.commit-item:last-child {
  border-bottom: none;
}

.commit-avatar {
  margin-right: 1rem;
  flex-shrink: 0;
}

.avatar-placeholder {
  width: 40px;
  height: 40px;
  background: #007bff;
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 0.875rem;
}

.commit-content {
  flex: 1;
  min-width: 0;
}

.commit-message {
  font-weight: 500;
  color: #333;
  margin-bottom: 0.5rem;
  line-height: 1.4;
  word-wrap: break-word;
}

.commit-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #666;
  flex-wrap: wrap;
}

.commit-author {
  font-weight: 500;
}

.commit-hash {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  background: #f1f3f4;
  padding: 0.125rem 0.375rem;
  border-radius: 3px;
  font-size: 0.8125rem;
}

.commit-actions {
  margin-left: 1rem;
  flex-shrink: 0;
}

.btn-view-diff {
  padding: 0.375rem 0.75rem;
  background: #28a745;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.8125rem;
  transition: background-color 0.2s;
}

.btn-view-diff:hover {
  background: #1e7e34;
}

.pagination {
  padding: 1rem 1.5rem;
  text-align: center;
  border-top: 1px solid #e1e5e9;
}

.btn-load-more {
  padding: 0.75rem 1.5rem;
  background: #6c757d;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  transition: background-color 0.2s;
}

.btn-load-more:hover:not(:disabled) {
  background: #545b62;
}

.btn-load-more:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.loading-more {
  padding: 1rem 1.5rem;
  text-align: center;
  color: #666;
  font-style: italic;
  border-top: 1px solid #e1e5e9;
}

/* Responsive design */
@media (max-width: 768px) {
  .commit-history-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .commit-item {
    padding: 1rem;
  }

  .commit-meta {
    flex-direction: column;
    gap: 0.25rem;
  }

  .commit-actions {
    margin-left: 0;
    margin-top: 0.5rem;
  }
}
</style>
