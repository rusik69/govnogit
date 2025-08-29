<template>
  <div class="file-tree">
    <!-- Breadcrumb Navigation -->
    <div class="breadcrumb-nav" v-if="showBreadcrumb">
      <div class="breadcrumb">
        <span class="breadcrumb-item root" @click="navigateToPath('')">
          <span class="repo-icon">📁</span>
          {{ repositoryName }}
        </span>
        <span v-for="(part, index) in pathParts" :key="index" class="breadcrumb-item">
          / <span @click="navigateToPath(getPathUpTo(index))">{{ part }}</span>
        </span>
      </div>
    </div>

    <!-- File Tree Display -->
    <div class="tree-container">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <p>Loading files...</p>
      </div>

      <div v-else-if="error" class="error-state">
        <div class="error-icon">⚠️</div>
        <p>{{ error }}</p>
        <button @click="refresh" class="retry-btn">Retry</button>
      </div>

      <div v-else class="file-list">
        <!-- Parent Directory Navigation -->
        <div
          v-if="currentPath && showParentNav"
          class="file-item parent-nav"
          @click="navigateToParent"
        >
          <span class="file-icon">⬆️</span>
          <span class="file-name">..</span>
          <span class="file-meta">Parent directory</span>
        </div>

        <!-- File and Directory Items -->
        <div
          class="file-item"
          v-for="file in sortedFiles"
          :key="file.name"
          :class="{
            'is-directory': file.type === 'directory',
            'is-selected': selectedFile === getFullPath(file.name)
          }"
          @click="handleFileClick(file)"
          @dblclick="handleFileDoubleClick(file)"
        >
          <span class="file-icon">
            {{ getFileIcon(file) }}
          </span>
          <span class="file-name">{{ file.name }}</span>
          <div class="file-meta">
            <span class="file-size" v-if="file.type === 'file' && file.size !== undefined">
              {{ formatFileSize(file.size) }}
            </span>
            <span class="file-type">{{ file.type }}</span>
            <span class="file-modified" v-if="file.modified">
              {{ formatDate(file.modified) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-if="!loading && !error && files.length === 0" class="empty-state">
        <div class="empty-icon">📂</div>
        <p>This directory is empty</p>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'FileTree',
  props: {
    files: {
      type: Array,
      default: () => []
    },
    currentPath: {
      type: String,
      default: ''
    },
    repositoryName: {
      type: String,
      required: true
    },
    loading: {
      type: Boolean,
      default: false
    },
    error: {
      type: String,
      default: null
    },
    selectedFile: {
      type: String,
      default: null
    },
    showBreadcrumb: {
      type: Boolean,
      default: true
    },
    showParentNav: {
      type: Boolean,
      default: true
    },
    sortBy: {
      type: String,
      default: 'name',
      validator: value => ['name', 'type', 'size', 'modified'].includes(value)
    },
    sortOrder: {
      type: String,
      default: 'asc',
      validator: value => ['asc', 'desc'].includes(value)
    }
  },
  emits: [
    'navigate',
    'file-select',
    'file-open',
    'refresh'
  ],
  computed: {
    pathParts() {
      return this.currentPath ? this.currentPath.split('/').filter(p => p) : []
    },
    sortedFiles() {
      const files = [...this.files]

      return files.sort((a, b) => {
        // Always show directories first
        if (a.type === 'directory' && b.type === 'file') return -1
        if (a.type === 'file' && b.type === 'directory') return 1

        // Then sort by specified criteria
        let comparison = 0

        switch (this.sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name)
          break
        case 'type':
          comparison = a.type.localeCompare(b.type)
          break
        case 'size':
          comparison = (a.size || 0) - (b.size || 0)
          break
        case 'modified': {
          const aDate = new Date(a.modified || 0)
          const bDate = new Date(b.modified || 0)
          comparison = aDate - bDate
          break
        }
        }

        return this.sortOrder === 'desc' ? -comparison : comparison
      })
    }
  },
  methods: {
    navigateToPath(path) {
      this.$emit('navigate', path)
    },

    navigateToParent() {
      const pathParts = this.currentPath.split('/').filter(p => p)
      pathParts.pop()
      this.navigateToPath(pathParts.join('/'))
    },

    getPathUpTo(index) {
      return this.pathParts.slice(0, index + 1).join('/')
    },

    getFullPath(fileName) {
      return this.currentPath ? `${this.currentPath}/${fileName}` : fileName
    },

    handleFileClick(file) {
      const fullPath = this.getFullPath(file.name)
      this.$emit('file-select', { file, path: fullPath })
    },

    handleFileDoubleClick(file) {
      if (file.type === 'directory') {
        this.navigateToPath(this.getFullPath(file.name))
      } else {
        const fullPath = this.getFullPath(file.name)
        this.$emit('file-open', { file, path: fullPath })
      }
    },

    refresh() {
      this.$emit('refresh')
    },

    getFileIcon(file) {
      if (file.type === 'directory') {
        return '📁'
      }

      const extension = this.getFileExtension(file.name).toLowerCase()
      const iconMap = {
        // Programming languages
        'js': '📄',
        'ts': '📘',
        'vue': '💚',
        'jsx': '⚛️',
        'tsx': '⚛️',
        'go': '🐹',
        'py': '🐍',
        'java': '☕',
        'cpp': '⚙️',
        'c': '⚙️',
        'cs': '🔷',
        'rs': '🦀',
        'php': '🐘',
        'rb': '💎',
        'swift': '🦉',
        'kt': '🟣',
        'scala': '🔴',

        // Web technologies
        'html': '🌐',
        'css': '🎨',
        'scss': '🎨',
        'sass': '🎨',
        'less': '🎨',

        // Data formats
        'json': '📋',
        'xml': '📄',
        'yaml': '📄',
        'yml': '📄',
        'toml': '📄',
        'ini': '⚙️',
        'conf': '⚙️',
        'config': '⚙️',

        // Documentation
        'md': '📝',
        'txt': '📄',
        'rst': '📝',
        'adoc': '📝',

        // Shell scripts
        'sh': '🐚',
        'bash': '🐚',
        'zsh': '🐚',
        'fish': '🐚',
        'ps1': '💙',
        'bat': '⚫',
        'cmd': '⚫',

        // Images
        'png': '🖼️',
        'jpg': '🖼️',
        'jpeg': '🖼️',
        'gif': '🖼️',
        'svg': '🎨',
        'ico': '🖼️',
        'webp': '🖼️',

        // Archives
        'zip': '📦',
        'tar': '📦',
        'gz': '📦',
        'rar': '📦',
        '7z': '📦',

        // Special files
        'dockerfile': '🐳',
        'gitignore': '🚫',
        'gitattributes': '🔧',
        'license': '📜',
        'readme': '📖',
        'changelog': '📋',
        'makefile': '🔨',
        'package': '📦',
        'lock': '🔒'
      }

      // Check for special filenames
      const fileName = file.name.toLowerCase()
      if (fileName === 'dockerfile') return '🐳'
      if (fileName === '.gitignore') return '🚫'
      if (fileName === '.gitattributes') return '🔧'
      if (fileName.startsWith('license')) return '📜'
      if (fileName.startsWith('readme')) return '📖'
      if (fileName === 'makefile') return '🔨'
      if (fileName === 'package.json' || fileName === 'package-lock.json') return '📦'

      return iconMap[extension] || '📄'
    },

    getFileExtension(fileName) {
      const lastDot = fileName.lastIndexOf('.')
      return lastDot > -1 ? fileName.substring(lastDot + 1) : ''
    },

    formatFileSize(bytes) {
      if (bytes === 0) return '0 B'
      if (bytes === undefined || bytes === null) return ''

      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    },

    formatDate(dateString) {
      if (!dateString) return ''

      const date = new Date(dateString)
      const now = new Date()
      const diffTime = Math.abs(now - date)
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

      if (diffDays === 1) {
        return 'Yesterday'
      } else if (diffDays < 7) {
        return `${diffDays} days ago`
      } else if (diffDays < 30) {
        const weeks = Math.floor(diffDays / 7)
        return `${weeks} week${weeks > 1 ? 's' : ''} ago`
      } else {
        return date.toLocaleDateString()
      }
    }
  }
}
</script>

<style scoped>
.file-tree {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.breadcrumb-nav {
  padding: var(--space-4);
  background: var(--color-bg-secondary);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-light);
  margin-bottom: var(--space-4);
}

.breadcrumb {
  font-size: var(--font-size-sm);
  display: flex;
  align-items: center;
  gap: var(--space-1);
  flex-wrap: wrap;
}

.breadcrumb-item {
  cursor: pointer;
  color: var(--color-primary);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  transition: var(--transition-colors);
}

.breadcrumb-item:hover {
  text-decoration: underline;
  color: var(--color-primary-hover);
}

.breadcrumb-item.root {
  font-weight: var(--font-weight-medium);
}

.repo-icon {
  font-size: 1.1rem;
}

.tree-container {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.loading-state,
.error-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem;
  color: #666;
  text-align: center;
}

.spinner {
  width: 2rem;
  height: 2rem;
  border: 2px solid #e1e5e9;
  border-top: 2px solid #007bff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.error-icon,
.empty-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.retry-btn {
  margin-top: 1rem;
  padding: 0.5rem 1rem;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.retry-btn:hover {
  background: #0056b3;
}

.file-list {
  border: 1px solid #e1e5e9;
  border-radius: 6px;
  overflow: hidden;
  flex: 1;
}

.file-item {
  display: flex;
  align-items: center;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #f1f3f4;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.file-item:last-child {
  border-bottom: none;
}

.file-item:hover {
  background-color: #f8f9fa;
}

.file-item.parent-nav {
  background-color: #f8f9fa;
  font-style: italic;
  border-bottom: 2px solid #e1e5e9;
}

.file-item.parent-nav:hover {
  background-color: #e9ecef;
}

.file-item.is-selected {
  background-color: #e3f2fd;
  border-left: 3px solid #007bff;
}

.file-item.is-directory {
  font-weight: 500;
}

.file-icon {
  margin-right: 0.75rem;
  font-size: 1.2rem;
  min-width: 1.5rem;
  text-align: center;
}

.file-name {
  flex: 1;
  color: #333;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  display: flex;
  align-items: center;
  gap: 1rem;
  color: #666;
  font-size: 0.875rem;
  min-width: 0;
}

.file-size {
  min-width: 4rem;
  text-align: right;
  font-family: monospace;
}

.file-type {
  min-width: 3rem;
  text-align: right;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: #999;
}

.file-modified {
  min-width: 6rem;
  text-align: right;
  color: #999;
}

/* Responsive Design */
@media (max-width: 768px) {
  .breadcrumb {
    font-size: 0.8rem;
  }

  .file-item {
    padding: 0.5rem 0.75rem;
  }

  .file-meta {
    gap: 0.5rem;
  }

  .file-modified {
    display: none;
  }

  .file-size {
    min-width: 3rem;
  }
}

@media (max-width: 480px) {
  .breadcrumb-nav {
    padding: 0.75rem;
  }

  .file-meta {
    flex-direction: column;
    align-items: flex-end;
    gap: 0.25rem;
  }

  .file-type {
    display: none;
  }
}
</style>
