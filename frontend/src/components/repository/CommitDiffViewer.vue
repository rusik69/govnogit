<template>
  <div class="commit-diff-viewer">
    <div class="diff-header">
      <div class="commit-info">
        <h3>Commit {{ commit?.hash?.substring(0, 7) }}</h3>
        <div class="commit-details" v-if="commit">
          <div class="commit-message">{{ commit.message }}</div>
          <div class="commit-meta">
            <span class="author">{{ commit.author }}</span>
            <span class="date">{{ formatDate(commit.timestamp) }}</span>
          </div>
        </div>
      </div>
      <div class="diff-actions">
        <button class="btn-close" @click="$emit('close')" title="Close diff viewer">
          ✕
        </button>
      </div>
    </div>

    <div v-if="loading" class="loading-state">
      <div class="loading-spinner"></div>
      <p>Loading commit diff...</p>
    </div>

    <div v-else-if="error" class="error-state">
      <p>{{ error }}</p>
      <button class="btn-retry" @click="loadDiff">Retry</button>
    </div>

    <div v-else-if="diff" class="diff-content">
      <div class="diff-stats" v-if="diffStats">
        <span class="files-changed">{{ diffStats.filesChanged }} files changed</span>
        <span class="additions" v-if="diffStats.additions > 0">+{{ diffStats.additions }}</span>
        <span class="deletions" v-if="diffStats.deletions > 0">-{{ diffStats.deletions }}</span>
      </div>

      <div class="file-diffs">
        <div
          v-for="fileDiff in diff.files"
          :key="fileDiff.path"
          class="file-diff"
        >
          <div class="file-diff-header">
            <div class="file-path">
              <span class="file-status" :class="fileDiff.status">{{ getStatusIcon(fileDiff.status) }}</span>
              <span class="path">{{ fileDiff.path }}</span>
              <span v-if="fileDiff.old_path && fileDiff.old_path !== fileDiff.path" class="old-path">
                (renamed from {{ fileDiff.old_path }})
              </span>
            </div>
            <div class="file-stats" v-if="getFileStats(fileDiff)">
              <span class="additions" v-if="getFileStats(fileDiff).additions > 0">
                +{{ getFileStats(fileDiff).additions }}
              </span>
              <span class="deletions" v-if="getFileStats(fileDiff).deletions > 0">
                -{{ getFileStats(fileDiff).deletions }}
              </span>
            </div>
          </div>

          <div class="file-diff-content">
            <div v-if="fileDiff.status === 'deleted'" class="file-deleted">
              File deleted
            </div>
            <div v-else-if="fileDiff.status === 'added'" class="file-added">
              New file
            </div>

            <div v-if="fileDiff.hunks && fileDiff.hunks.length > 0" class="diff-hunks">
              <div
                v-for="(hunk, hunkIndex) in fileDiff.hunks"
                :key="hunkIndex"
                class="diff-hunk"
              >
                <div class="hunk-header">
                  @@ -{{ hunk.old_start }},{{ hunk.old_lines }} +{{ hunk.new_start }},{{ hunk.new_lines }} @@
                </div>
                <div class="hunk-lines">
                  <div
                    v-for="(line, lineIndex) in hunk.lines"
                    :key="lineIndex"
                    class="diff-line"
                    :class="getDiffLineClass(line.type)"
                  >
                    <span class="line-number old-line-number">
                      {{ getOldLineNumber(hunk, lineIndex, line.type) }}
                    </span>
                    <span class="line-number new-line-number">
                      {{ getNewLineNumber(hunk, lineIndex, line.type) }}
                    </span>
                    <span class="line-prefix">{{ getLinePrefix(line.type) }}</span>
                    <span class="line-content">{{ line.content }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div v-else-if="fileDiff.status !== 'deleted' && fileDiff.status !== 'added'" class="no-changes">
              No changes to display
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="empty-state">
      <p>No diff data available</p>
    </div>
  </div>
</template>

<script>
export default {
  name: 'CommitDiffViewer',
  props: {
    repositoryId: {
      type: [String, Number],
      required: true
    },
    commit: {
      type: Object,
      required: true
    }
  },
  emits: ['close'],
  data() {
    return {
      diff: null,
      loading: false,
      error: null
    }
  },
  computed: {
    diffStats() {
      if (!this.diff || !this.diff.files) return null

      let additions = 0
      let deletions = 0
      const filesChanged = this.diff.files.length

      this.diff.files.forEach(file => {
        if (file.hunks) {
          file.hunks.forEach(hunk => {
            hunk.lines.forEach(line => {
              if (line.type === 'added') additions++
              else if (line.type === 'removed') deletions++
            })
          })
        }
      })

      return { filesChanged, additions, deletions }
    }
  },
  methods: {
    async loadDiff() {
      if (!this.commit?.hash) return

      this.loading = true
      this.error = null

      try {
        const result = await this.$store.dispatch('fetchRepositoryCommitDiff', {
          id: this.repositoryId,
          commitHash: this.commit.hash
        })

        if (result.success) {
          this.diff = result.data.diff
        } else {
          this.error = result.error || 'Failed to load commit diff'
        }
      } catch (error) {
        console.error('Error loading commit diff:', error)
        this.error = 'Failed to load commit diff'
      } finally {
        this.loading = false
      }
    },

    getStatusIcon(status) {
      switch (status) {
      case 'added': return '+'
      case 'deleted': return '-'
      case 'modified': return 'M'
      case 'renamed': return 'R'
      default: return 'M'
      }
    },

    getFileStats(fileDiff) {
      if (!fileDiff.hunks) return null

      let additions = 0
      let deletions = 0

      fileDiff.hunks.forEach(hunk => {
        hunk.lines.forEach(line => {
          if (line.type === 'added') additions++
          else if (line.type === 'removed') deletions++
        })
      })

      return { additions, deletions }
    },

    getDiffLineClass(type) {
      switch (type) {
      case 'added': return 'line-added'
      case 'removed': return 'line-removed'
      case 'context': return 'line-context'
      default: return 'line-context'
      }
    },

    getLinePrefix(type) {
      switch (type) {
      case 'added': return '+'
      case 'removed': return '-'
      case 'context': return ' '
      default: return ' '
      }
    },

    getOldLineNumber(hunk, lineIndex, lineType) {
      if (lineType === 'added') return ''

      let oldLineNum = hunk.old_start
      for (let i = 0; i < lineIndex; i++) {
        const prevLine = hunk.lines[i]
        if (prevLine.type === 'context' || prevLine.type === 'removed') {
          oldLineNum++
        }
      }

      return oldLineNum
    },

    getNewLineNumber(hunk, lineIndex, lineType) {
      if (lineType === 'removed') return ''

      let newLineNum = hunk.new_start
      for (let i = 0; i < lineIndex; i++) {
        const prevLine = hunk.lines[i]
        if (prevLine.type === 'context' || prevLine.type === 'added') {
          newLineNum++
        }
      }

      return newLineNum
    },

    formatDate(timestamp) {
      if (!timestamp) return 'Unknown date'
      return new Date(timestamp).toLocaleString()
    }
  },

  async mounted() {
    await this.loadDiff()
  },

  watch: {
    'commit.hash': {
      handler() {
        if (this.commit?.hash) {
          this.loadDiff()
        }
      },
      immediate: false
    }
  }
}
</script>

<style scoped>
.commit-diff-viewer {
  background: white;
  border-radius: 8px;
  border: 1px solid #e1e5e9;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}

.diff-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e1e5e9;
  background: #f8f9fa;
  border-radius: 8px 8px 0 0;
}

.commit-info h3 {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 1.1rem;
  font-weight: 600;
}

.commit-message {
  font-weight: 500;
  color: #333;
  margin-bottom: 0.5rem;
  line-height: 1.4;
}

.commit-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #666;
}

.btn-close {
  background: none;
  border: none;
  font-size: 1.25rem;
  cursor: pointer;
  color: #666;
  padding: 0.25rem;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.btn-close:hover {
  background: #e9ecef;
  color: #333;
}

.loading-state,
.error-state,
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

.btn-retry {
  margin-top: 1rem;
  padding: 0.5rem 1rem;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-retry:hover {
  background: #0056b3;
}

.diff-content {
  flex: 1;
  overflow: auto;
}

.diff-stats {
  padding: 1rem 1.5rem;
  background: #f8f9fa;
  border-bottom: 1px solid #e1e5e9;
  display: flex;
  gap: 1rem;
  align-items: center;
  font-size: 0.875rem;
}

.files-changed {
  color: #333;
  font-weight: 500;
}

.additions {
  color: #28a745;
  font-weight: 500;
}

.deletions {
  color: #dc3545;
  font-weight: 500;
}

.file-diffs {
  padding: 0;
}

.file-diff {
  border-bottom: 1px solid #e1e5e9;
}

.file-diff:last-child {
  border-bottom: none;
}

.file-diff-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1.5rem;
  background: #f1f3f4;
  border-bottom: 1px solid #e1e5e9;
}

.file-path {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 0.875rem;
}

.file-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 3px;
  font-weight: bold;
  font-size: 0.75rem;
}

.file-status.added {
  background: #d4edda;
  color: #155724;
}

.file-status.deleted {
  background: #f8d7da;
  color: #721c24;
}

.file-status.modified {
  background: #fff3cd;
  color: #856404;
}

.file-status.renamed {
  background: #cce5ff;
  color: #004085;
}

.path {
  font-weight: 500;
  color: #333;
}

.old-path {
  color: #666;
  font-style: italic;
}

.file-stats {
  display: flex;
  gap: 0.5rem;
  font-size: 0.8125rem;
}

.file-diff-content {
  background: white;
}

.file-deleted,
.file-added {
  padding: 1rem 1.5rem;
  text-align: center;
  color: #666;
  font-style: italic;
}

.diff-hunks {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 0.8125rem;
  line-height: 1.4;
}

.diff-hunk {
  border-bottom: 1px solid #f1f3f4;
}

.hunk-header {
  background: #f1f3f4;
  color: #666;
  padding: 0.5rem 1rem;
  font-weight: 500;
  border-bottom: 1px solid #e1e5e9;
}

.hunk-lines {
  background: white;
}

.diff-line {
  display: flex;
  align-items: center;
  min-height: 1.5rem;
  border-left: 3px solid transparent;
}

.diff-line:hover {
  background: #f8f9fa;
}

.line-added {
  background: #d4edda;
  border-left-color: #28a745;
}

.line-removed {
  background: #f8d7da;
  border-left-color: #dc3545;
}

.line-context {
  background: white;
}

.line-number {
  display: inline-block;
  width: 60px;
  padding: 0 0.5rem;
  text-align: right;
  color: #666;
  background: #f8f9fa;
  border-right: 1px solid #e1e5e9;
  user-select: none;
  font-size: 0.75rem;
}

.old-line-number {
  border-right: none;
}

.new-line-number {
  border-right: 1px solid #e1e5e9;
}

.line-added .line-number {
  background: #c3e6cb;
}

.line-removed .line-number {
  background: #f5c6cb;
}

.line-prefix {
  display: inline-block;
  width: 1rem;
  text-align: center;
  color: #666;
  font-weight: bold;
  user-select: none;
}

.line-added .line-prefix {
  color: #28a745;
}

.line-removed .line-prefix {
  color: #dc3545;
}

.line-content {
  flex: 1;
  padding: 0 0.5rem;
  white-space: pre;
  overflow-x: auto;
}

.no-changes {
  padding: 2rem 1.5rem;
  text-align: center;
  color: #666;
  font-style: italic;
}

/* Responsive design */
@media (max-width: 768px) {
  .diff-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .file-diff-header {
    flex-direction: column;
    gap: 0.5rem;
    align-items: stretch;
  }

  .line-number {
    width: 40px;
    font-size: 0.7rem;
  }

  .diff-line {
    font-size: 0.75rem;
  }
}
</style>
