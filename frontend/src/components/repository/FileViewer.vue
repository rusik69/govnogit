<template>
  <div class="file-viewer">
    <div class="file-header" v-if="fileInfo">
      <div class="file-meta">
        <span class="file-icon">
          {{ getFileIcon(fileInfo.path) }}
        </span>
        <div class="file-details">
          <div class="file-path">{{ fileInfo.path }}</div>
          <div class="file-metadata">
            <span class="file-size">{{ formatFileSize(fileInfo.size) }}</span>
            <span class="file-type" v-if="fileInfo.mime_type">{{ fileInfo.mime_type }}</span>
            <span class="file-modified" v-if="fileInfo.last_modified">
              Modified {{ formatDate(fileInfo.last_modified) }}
            </span>
            <span class="file-encoding" v-if="fileInfo.encoding && !fileInfo.is_binary">
              {{ fileInfo.encoding }}
            </span>
          </div>
        </div>
      </div>
      <div class="file-actions">
        <button class="btn-secondary" @click="downloadFile">
          <span class="action-icon">⬇️</span>
          Download
        </button>
        <button class="btn-secondary" @click="copyPath">
          <span class="action-icon">📋</span>
          Copy Path
        </button>
        <button class="btn-secondary" @click="copyContent" v-if="!fileInfo.is_binary && fileInfo.content">
          <span class="action-icon">📄</span>
          Copy Content
        </button>
        <button class="btn-secondary" @click="$emit('close')">
          <span class="action-icon">✕</span>
          Close
        </button>
      </div>
    </div>

    <div class="file-content" v-if="fileInfo">
      <div v-if="fileInfo.is_binary" class="binary-file-notice">
        <div class="binary-icon">{{ getBinaryFileIcon(fileInfo.path) }}</div>
        <div class="binary-text">
          <h3>{{ getBinaryFileType(fileInfo.path) }}</h3>
          <p>{{ getBinaryFileMessage(fileInfo.path) }}</p>
          <div class="binary-metadata">
            <div class="metadata-item">
              <span class="metadata-label">Size:</span>
              <span class="metadata-value">{{ formatFileSize(fileInfo.size) }}</span>
            </div>
            <div class="metadata-item" v-if="fileInfo.mime_type">
              <span class="metadata-label">Type:</span>
              <span class="metadata-value">{{ fileInfo.mime_type }}</span>
            </div>
            <div class="metadata-item" v-if="fileInfo.last_modified">
              <span class="metadata-label">Modified:</span>
              <span class="metadata-value">{{ formatDate(fileInfo.last_modified) }}</span>
            </div>
          </div>
          <div class="binary-actions" v-if="isPreviewableBinary(fileInfo.path)">
            <button class="btn-primary" @click="previewBinary" v-if="!showingPreview">
              Preview
            </button>
            <button class="btn-secondary" @click="showingPreview = false" v-if="showingPreview">
              Hide Preview
            </button>
          </div>
        </div>
      </div>

      <div v-else-if="fileInfo.content" class="text-content">
        <div class="content-header">
          <div class="content-info">
            <span class="line-count">{{ getLineCount(fileInfo.content) }} lines</span>
            <span class="language-info" v-if="getLanguageName(fileInfo.extension)">
              {{ getLanguageName(fileInfo.extension) }}
            </span>
          </div>
          <div class="content-actions">
            <button class="btn-small" @click="toggleLineNumbers">
              {{ showLineNumbers ? 'Hide' : 'Show' }} Line Numbers
            </button>
            <button class="btn-small" @click="toggleWordWrap">
              {{ wordWrap ? 'No Wrap' : 'Word Wrap' }}
            </button>
          </div>
        </div>
        <div class="code-container">
          <div class="code-wrapper" :class="{ 'with-line-numbers': showLineNumbers, 'word-wrap': wordWrap }">
            <div class="line-numbers" v-if="showLineNumbers">
              <div
                class="line-number"
                v-for="n in getLineCount(fileInfo.content)"
                :key="n"
              >
                {{ n }}
              </div>
            </div>
            <pre class="code-block" :class="getLanguageClass(fileInfo.extension)"><code>{{ fileInfo.content }}</code></pre>
          </div>
        </div>
      </div>

      <div v-else class="empty-file">
        <p>This file is empty.</p>
      </div>
    </div>

    <div class="loading" v-else-if="loading">
      <div class="spinner"></div>
      <p>Loading file content...</p>
    </div>

    <div class="error" v-else-if="error">
      <div class="error-icon">⚠️</div>
      <div class="error-text">
        <h3>Error loading file</h3>
        <p>{{ error }}</p>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'FileViewer',
  props: {
    repositoryId: {
      type: [String, Number],
      required: true
    },
    filePath: {
      type: String,
      required: true
    },
    gitRef: {
      type: String,
      default: 'HEAD'
    }
  },
  data() {
    return {
      fileInfo: null,
      loading: false,
      error: null,
      showLineNumbers: true,
      wordWrap: false,
      showingPreview: false
    }
  },
  methods: {
    async loadFileContent() {
      this.loading = true
      this.error = null

      try {
        const result = await this.$store.dispatch('fetchRepositoryFileContent', {
          id: this.repositoryId,
          filePath: this.filePath,
          ref: this.gitRef
        })

        if (result.success) {
          this.fileInfo = result.data
        } else {
          this.error = result.error || 'Failed to load file content'
        }
      } catch (err) {
        this.error = 'An unexpected error occurred'
        console.error('Error loading file content:', err)
      } finally {
        this.loading = false
      }
    },

    getFileIcon(filePath) {
      const extension = this.getFileExtension(filePath).toLowerCase()
      const iconMap = {
        'js': '📄',
        'ts': '📄',
        'vue': '💚',
        'html': '🌐',
        'css': '🎨',
        'scss': '🎨',
        'sass': '🎨',
        'json': '📋',
        'md': '📝',
        'txt': '📄',
        'go': '🐹',
        'py': '🐍',
        'java': '☕',
        'cpp': '⚙️',
        'c': '⚙️',
        'rs': '🦀',
        'php': '🐘',
        'rb': '💎',
        'sh': '🐚',
        'yaml': '📄',
        'yml': '📄',
        'xml': '📄',
        'dockerfile': '🐳',
        'gitignore': '🚫',
        'license': '📜',
        'readme': '📖'
      }
      return iconMap[extension] || '📄'
    },

    getFileExtension(filePath) {
      const lastDot = filePath.lastIndexOf('.')
      return lastDot > -1 ? filePath.substring(lastDot + 1) : ''
    },

    getLanguageClass(extension) {
      if (!extension) return ''
      return `language-${extension.toLowerCase()}`
    },

    formatFileSize(bytes) {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    },

    downloadFile() {
      if (!this.fileInfo || this.fileInfo.is_binary) return

      const blob = new Blob([this.fileInfo.content], {
        type: this.fileInfo.mime_type || 'text/plain'
      })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = this.filePath.split('/').pop()
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    },

    async copyPath() {
      try {
        await navigator.clipboard.writeText(this.filePath)
        this.$emit('show-message', `Path copied: ${this.filePath}`)
      } catch (err) {
        console.error('Failed to copy path:', err)
        this.$emit('show-message', 'Failed to copy path to clipboard')
      }
    },

    async copyContent() {
      if (!this.fileInfo || !this.fileInfo.content) return

      try {
        await navigator.clipboard.writeText(this.fileInfo.content)
        this.$emit('show-message', 'File content copied to clipboard')
      } catch (err) {
        console.error('Failed to copy content:', err)
        this.$emit('show-message', 'Failed to copy content to clipboard')
      }
    },

    formatDate(dateString) {
      if (!dateString) return ''

      const date = new Date(dateString)
      const now = new Date()
      const diffTime = Math.abs(now - date)
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

      if (diffDays === 1) {
        return 'yesterday'
      } else if (diffDays < 7) {
        return `${diffDays} days ago`
      } else if (diffDays < 30) {
        const weeks = Math.floor(diffDays / 7)
        return `${weeks} week${weeks > 1 ? 's' : ''} ago`
      } else {
        return date.toLocaleDateString()
      }
    },

    getBinaryFileIcon(filePath) {
      const extension = this.getFileExtension(filePath).toLowerCase()
      const iconMap = {
        // Images
        'png': '🖼️',
        'jpg': '🖼️',
        'jpeg': '🖼️',
        'gif': '🖼️',
        'svg': '🎨',
        'ico': '🖼️',
        'webp': '🖼️',
        'bmp': '🖼️',
        'tiff': '🖼️',

        // Archives
        'zip': '📦',
        'tar': '📦',
        'gz': '📦',
        'rar': '📦',
        '7z': '📦',
        'bz2': '📦',

        // Executables
        'exe': '⚙️',
        'bin': '⚙️',
        'app': '📱',
        'deb': '📦',
        'rpm': '📦',

        // Documents
        'pdf': '📄',
        'doc': '📄',
        'docx': '📄',
        'xls': '📊',
        'xlsx': '📊',
        'ppt': '📊',
        'pptx': '📊',

        // Audio/Video
        'mp3': '🎵',
        'wav': '🎵',
        'mp4': '🎬',
        'avi': '🎬',
        'mov': '🎬',
        'mkv': '🎬',

        // Fonts
        'ttf': '🔤',
        'otf': '🔤',
        'woff': '🔤',
        'woff2': '🔤'
      }
      return iconMap[extension] || '📎'
    },

    getBinaryFileType(filePath) {
      const extension = this.getFileExtension(filePath).toLowerCase()

      if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'ico', 'webp', 'bmp', 'tiff'].includes(extension)) {
        return 'Image File'
      } else if (['zip', 'tar', 'gz', 'rar', '7z', 'bz2'].includes(extension)) {
        return 'Archive File'
      } else if (['exe', 'bin', 'app', 'deb', 'rpm'].includes(extension)) {
        return 'Executable File'
      } else if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(extension)) {
        return 'Document File'
      } else if (['mp3', 'wav', 'mp4', 'avi', 'mov', 'mkv'].includes(extension)) {
        return 'Media File'
      } else if (['ttf', 'otf', 'woff', 'woff2'].includes(extension)) {
        return 'Font File'
      } else {
        return 'Binary File'
      }
    },

    getBinaryFileMessage(filePath) {
      const extension = this.getFileExtension(filePath).toLowerCase()

      if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'ico', 'webp', 'bmp', 'tiff'].includes(extension)) {
        return 'This image file cannot be displayed as text. You can download it to view.'
      } else if (['zip', 'tar', 'gz', 'rar', '7z', 'bz2'].includes(extension)) {
        return 'This archive contains compressed files. Download to extract and view contents.'
      } else if (['exe', 'bin', 'app', 'deb', 'rpm'].includes(extension)) {
        return 'This is an executable file and cannot be displayed as text.'
      } else if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(extension)) {
        return 'This document file cannot be displayed as text. Download to view with appropriate software.'
      } else if (['mp3', 'wav', 'mp4', 'avi', 'mov', 'mkv'].includes(extension)) {
        return 'This media file cannot be displayed as text. Download to play with media software.'
      } else {
        return 'This binary file cannot be displayed as text in the browser.'
      }
    },

    isPreviewableBinary(filePath) {
      const extension = this.getFileExtension(filePath).toLowerCase()
      return ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'].includes(extension)
    },

    previewBinary() {
      // This would require additional backend support to serve binary files
      this.showingPreview = true
      this.$emit('show-message', 'Binary preview not yet implemented')
    },

    getLineCount(content) {
      if (!content) return 0
      return content.split('\n').length
    },

    getLanguageName(extension) {
      if (!extension) return null

      const languageMap = {
        'js': 'JavaScript',
        'ts': 'TypeScript',
        'jsx': 'React JSX',
        'tsx': 'React TSX',
        'vue': 'Vue.js',
        'go': 'Go',
        'py': 'Python',
        'java': 'Java',
        'cpp': 'C++',
        'c': 'C',
        'cs': 'C#',
        'rs': 'Rust',
        'php': 'PHP',
        'rb': 'Ruby',
        'swift': 'Swift',
        'kt': 'Kotlin',
        'scala': 'Scala',
        'html': 'HTML',
        'css': 'CSS',
        'scss': 'SCSS',
        'sass': 'Sass',
        'less': 'Less',
        'json': 'JSON',
        'xml': 'XML',
        'yaml': 'YAML',
        'yml': 'YAML',
        'toml': 'TOML',
        'md': 'Markdown',
        'txt': 'Plain Text',
        'sh': 'Shell Script',
        'bash': 'Bash Script',
        'zsh': 'Zsh Script',
        'fish': 'Fish Script',
        'ps1': 'PowerShell',
        'bat': 'Batch Script',
        'cmd': 'Command Script',
        'sql': 'SQL',
        'dockerfile': 'Dockerfile'
      }

      return languageMap[extension.toLowerCase()] || null
    },

    toggleLineNumbers() {
      this.showLineNumbers = !this.showLineNumbers
    },

    toggleWordWrap() {
      this.wordWrap = !this.wordWrap
    }
  },

  async mounted() {
    await this.loadFileContent()
  },

  watch: {
    filePath: {
      immediate: false,
      async handler() {
        await this.loadFileContent()
      }
    },
    ref: {
      immediate: false,
      async handler() {
        await this.loadFileContent()
      }
    }
  }
}
</script>

<style scoped>
.file-viewer {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.file-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #f8f9fa;
  border-bottom: 1px solid #e1e5e9;
}

.file-meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1;
}

.file-icon {
  font-size: 1.2rem;
  flex-shrink: 0;
}

.file-details {
  flex: 1;
  min-width: 0;
}

.file-path {
  font-family: monospace;
  font-weight: 500;
  color: #333;
  font-size: 0.9rem;
  word-break: break-all;
}

.file-metadata {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-top: 0.25rem;
  flex-wrap: wrap;
}

.file-size,
.file-type,
.file-modified,
.file-encoding {
  color: #666;
  font-size: 0.75rem;
  white-space: nowrap;
}

.file-type {
  font-family: monospace;
}

.file-encoding {
  text-transform: uppercase;
}

.file-actions {
  display: flex;
  gap: 0.5rem;
  flex-shrink: 0;
}

.btn-secondary,
.btn-primary,
.btn-small {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  transition: background-color 0.2s;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover {
  background-color: #545b62;
}

.btn-primary {
  background-color: #007bff;
  color: white;
}

.btn-primary:hover {
  background-color: #0056b3;
}

.btn-small {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  background-color: #e9ecef;
  color: #495057;
}

.btn-small:hover {
  background-color: #dee2e6;
}

.action-icon {
  font-size: 0.75rem;
}

.file-content {
  flex: 1;
  overflow: auto;
}

.binary-file-notice {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  text-align: center;
  color: #666;
}

.binary-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.binary-text h3 {
  margin: 0 0 0.5rem 0;
  color: #333;
}

.binary-text p {
  margin: 0.25rem 0 1rem 0;
  max-width: 400px;
}

.binary-metadata {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 1rem 0;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  border: 1px solid #e1e5e9;
}

.metadata-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.metadata-label {
  font-weight: 500;
  color: #495057;
}

.metadata-value {
  color: #6c757d;
  font-family: monospace;
  font-size: 0.875rem;
}

.binary-actions {
  margin-top: 1rem;
}

.text-content {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  background: #f8f9fa;
  border-bottom: 1px solid #e1e5e9;
  font-size: 0.875rem;
}

.content-info {
  display: flex;
  align-items: center;
  gap: 1rem;
  color: #666;
}

.line-count {
  font-family: monospace;
}

.language-info {
  font-weight: 500;
  color: #495057;
}

.content-actions {
  display: flex;
  gap: 0.5rem;
}

.code-container {
  flex: 1;
  overflow: auto;
  position: relative;
}

.code-wrapper {
  display: flex;
  min-height: 100%;
}

.code-wrapper.with-line-numbers {
  padding-left: 0;
}

.line-numbers {
  background: #f1f3f4;
  border-right: 1px solid #e1e5e9;
  padding: 1.5rem 0.75rem;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 0.875rem;
  line-height: 1.5;
  color: #666;
  text-align: right;
  user-select: none;
  min-width: 3rem;
  flex-shrink: 0;
}

.line-number {
  height: 1.3125rem; /* Match line height of code */
}

.code-block {
  margin: 0;
  padding: 1.5rem;
  background: #f8f9fa;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 0.875rem;
  line-height: 1.5;
  color: #333;
  flex: 1;
  box-sizing: border-box;
  white-space: pre;
  overflow-x: auto;
}

.code-wrapper.word-wrap .code-block {
  white-space: pre-wrap;
  word-wrap: break-word;
}

/* Syntax highlighting classes - basic colors */
.language-js .code-block,
.language-javascript .code-block {
  background: #fffbf0;
}

.language-go .code-block {
  background: #f0f8ff;
}

.language-py .code-block,
.language-python .code-block {
  background: #f0f8f0;
}

.language-html .code-block {
  background: #fff8f0;
}

.language-css .code-block {
  background: #f8f0ff;
}

.empty-file {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: #666;
  font-style: italic;
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  color: #666;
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

.error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  text-align: center;
  color: #dc3545;
}

.error-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.error-text h3 {
  margin: 0 0 0.5rem 0;
  color: #dc3545;
}

.error-text p {
  margin: 0;
  color: #666;
}
</style>
/* Resp
onsive Design */
@media (max-width: 768px) {
  .file-header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .file-meta {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .file-metadata {
    gap: 0.5rem;
  }

  .file-actions {
    justify-content: center;
    flex-wrap: wrap;
  }

  .content-header {
    flex-direction: column;
    gap: 0.5rem;
    align-items: stretch;
  }

  .content-actions {
    justify-content: center;
  }

  .binary-metadata {
    margin: 0.5rem 0;
    padding: 0.75rem;
  }

  .code-block {
    padding: 1rem;
    font-size: 0.8rem;
  }

  .line-numbers {
    padding: 1rem 0.5rem;
    font-size: 0.8rem;
    min-width: 2.5rem;
  }
}

@media (max-width: 480px) {
  .file-metadata {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
  }

  .file-actions {
    gap: 0.25rem;
  }

  .btn-secondary,
  .btn-primary {
    padding: 0.375rem 0.75rem;
    font-size: 0.8rem;
  }

  .action-icon {
    display: none;
  }

  .content-actions {
    flex-direction: column;
    gap: 0.25rem;
  }

  .binary-file-notice {
    padding: 1rem;
    height: auto;
    min-height: 200px;
  }

  .binary-text {
    max-width: 100%;
  }

  .binary-text p {
    max-width: 100%;
  }
}
