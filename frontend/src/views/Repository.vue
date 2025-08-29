<template>
  <div class="repository" v-if="repository">
    <div class="repo-header">
      <div class="repo-info">
        <div class="repo-owner">
          <div class="owner-avatar">
            <img v-if="repositoryOwner.avatar_url" :src="repositoryOwner.avatar_url" :alt="repositoryOwner.name">
            <div v-else class="avatar-placeholder">{{ (repositoryOwner.name || 'R').charAt(0).toUpperCase() }}</div>
          </div>
          <div class="owner-details">
            <div class="owner-name">{{ repositoryOwner.name }}</div>
            <div class="owner-type">{{ repository.owner_type === 'organization' ? 'Organization' : 'Personal' }}</div>
          </div>
        </div>
        <h1>{{ repository.name }}</h1>
        <p class="repo-description">{{ repository.description || 'No description' }}</p>
        <div class="repo-meta">
          <span class="repo-visibility">{{ repository.visibility }}</span>
          <span class="repo-language" v-if="repository.language">{{ repository.language }}</span>
          <span class="repo-size">{{ formatFileSize(repository.size || 0) }}</span>
          <span v-if="repository.owner_type === 'organization'" class="repo-org-badge">
            Organization Repository
          </span>
        </div>
      </div>
      <div class="repo-actions">
        <button class="btn-primary" @click="cloneRepository">Clone</button>
        <button v-if="canManageRepository" class="btn-secondary" @click="showTransfer = true">
          Transfer
        </button>
        <button class="btn-secondary" @click="showSettings = true">Settings</button>
      </div>
    </div>

    <div class="repo-tabs">
      <button
        class="tab-button"
        :class="{ active: activeTab === 'files' }"
        @click="activeTab = 'files'"
      >
        Files
      </button>
      <button
        class="tab-button"
        :class="{ active: activeTab === 'commits' }"
        @click="activeTab = 'commits'"
      >
        Commits
      </button>
      <button
        class="tab-button"
        :class="{ active: activeTab === 'branches' }"
        @click="activeTab = 'branches'"
      >
        Branches
      </button>
    </div>

    <div class="tab-content">
      <div v-if="activeTab === 'files'" class="files-tab">
        <div class="file-browser" v-if="!selectedFile">
          <div class="browser-header">
            <div class="browser-actions">
              <select v-model="currentRef" @change="loadFiles" class="ref-selector">
                <option value="HEAD">HEAD</option>
                <option v-for="branch in branches" :key="branch.name" :value="branch.name">
                  {{ branch.name }}
                </option>
              </select>
            </div>
          </div>

          <FileTree
            :files="currentFiles"
            :current-path="currentPath"
            :repository-name="repository?.name || 'Repository'"
            :loading="filesLoading"
            :error="filesError"
            :selected-file="selectedFile"
            @navigate="navigateToPath"
            @file-select="handleFileSelect"
            @file-open="handleFileOpen"
            @refresh="loadFiles"
          />
        </div>

        <FileViewer
          v-if="selectedFile"
          :repository-id="id"
          :file-path="selectedFile"
          :ref="currentRef"
          @close="selectedFile = null"
          @show-message="showMessage"
        />
      </div>

      <div v-if="activeTab === 'commits'" class="commits-tab">
        <CommitHistory
          :repository-id="id"
          @commit-selected="handleCommitSelected"
          @view-diff="handleViewDiff"
        />

        <CommitDiffViewer
          v-if="selectedCommitForDiff"
          :repository-id="id"
          :commit="selectedCommitForDiff"
          @close="selectedCommitForDiff = null"
        />
      </div>

      <div v-if="activeTab === 'branches'" class="branches-tab">
        <div class="branch-list">
          <div
            class="branch-item"
            v-for="branch in branches"
            :key="branch.name"
            :class="{ active: branch.name === currentBranch }"
          >
            <span class="branch-name">{{ branch.name }}</span>
            <span class="branch-commit">{{ branch.lastCommit?.substring(0, 7) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Repository Transfer Modal -->
    <div v-if="showTransfer" class="modal-overlay" @click="showTransfer = false">
      <div class="modal-content" @click.stop>
        <RepositoryTransfer
          :repository="repository"
          :loading="transferLoading"
          @transfer="handleTransfer"
          @cancel="showTransfer = false"
        />
      </div>
    </div>
  </div>

  <div class="loading" v-else>
    Loading repository...
  </div>
</template>

<script>
import { mapActions, mapState } from 'vuex'
import FileViewer from '@/components/repository/FileViewer.vue'
import FileTree from '@/components/repository/FileTree.vue'
import CommitHistory from '@/components/repository/CommitHistory.vue'
import CommitDiffViewer from '@/components/repository/CommitDiffViewer.vue'
import RepositoryTransfer from '@/components/repository/RepositoryTransfer.vue'
import repositoryService from '@/services/repository'

export default {
  name: 'Repository',
  components: {
    FileViewer,
    FileTree,
    CommitHistory,
    CommitDiffViewer,
    RepositoryTransfer
  },
  props: ['id'],
  data() {
    return {
      repository: null,
      activeTab: 'files',
      currentPath: '',
      currentFiles: [],
      commits: [],
      branches: [],
      currentRef: 'HEAD',
      selectedFile: null,
      selectedCommitForDiff: null,
      filesLoading: false,
      filesError: null,
      showSettings: false,
      showTransfer: false,
      transferLoading: false,
      message: null,
      repositoryPermissions: null
    }
  },
  computed: {
    ...mapState(['user']),

    pathParts() {
      return this.currentPath ? this.currentPath.split('/').filter(p => p) : []
    },

    repositoryOwner() {
      if (this.repository?.owner_type === 'organization') {
        return {
          name: this.repository.organization?.name || 'Organization',
          avatar_url: this.repository.organization?.avatar_url
        }
      }
      return {
        name: this.repository?.owner?.username || this.user?.username,
        avatar_url: this.repository?.owner?.avatar_url || this.user?.avatar_url
      }
    },

    canManageRepository() {
      if (!this.user || !this.repository) return false

      // User owns the repository
      if (this.repository.owner_type === 'user' && this.repository.owner_id === this.user.id) {
        return true
      }

      // User has admin/owner role in organization
      if (this.repository.owner_type === 'organization' && this.repositoryPermissions) {
        return ['owner', 'admin'].includes(this.repositoryPermissions.role)
      }

      return false
    }
  },
  methods: {
    ...mapActions(['fetchRepository', 'fetchRepositoryFiles', 'fetchRepositoryCommits', 'fetchRepositoryBranches', 'fetchRepositoryFileContent']),

    formatFileSize(bytes) {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    },

    formatDate(dateString) {
      const date = new Date(dateString)
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString()
    },

    navigateToPath(path) {
      this.currentPath = path
      this.selectedFile = null
      this.loadFiles()
    },

    navigateToParent() {
      const pathParts = this.currentPath.split('/').filter(p => p)
      pathParts.pop()
      this.navigateToPath(pathParts.join('/'))
    },

    getPathUpTo(index) {
      return this.pathParts.slice(0, index + 1).join('/')
    },

    handleFileClick(file) {
      if (file.type === 'directory') {
        const newPath = this.currentPath ? `${this.currentPath}/${file.name}` : file.name
        this.navigateToPath(newPath)
      } else {
        const filePath = this.currentPath ? `${this.currentPath}/${file.name}` : file.name
        this.selectedFile = filePath
      }
    },

    handleFileSelect({ file, path }) {
      // Handle file selection from FileTree component
      if (file.type === 'file') {
        this.selectedFile = path
      }
    },

    handleFileOpen({ file, path }) {
      // Handle file opening from FileTree component (double-click)
      if (file.type === 'file') {
        this.selectedFile = path
      }
    },

    handleCommitSelected(commit) {
      // Handle commit selection from CommitHistory component
      console.log('Commit selected:', commit)
    },

    handleViewDiff(commit) {
      // Handle view diff request from CommitHistory component
      this.selectedCommitForDiff = commit
    },



    showMessage(message) {
      this.message = message
      setTimeout(() => {
        this.message = null
      }, 3000)
    },

    async loadRepository() {
      try {
        const result = await this.fetchRepository(this.id)
        if (result.success) {
          this.repository = result.data
        } else {
          console.error('Failed to load repository:', result.error)
        }
      } catch (error) {
        console.error('Failed to load repository:', error)
      }
    },

    async loadFiles() {
      this.filesLoading = true
      this.filesError = null
      try {
        const result = await this.fetchRepositoryFiles({
          id: this.id,
          path: this.currentPath,
          ref: this.currentRef
        })

        if (result.success) {
          this.currentFiles = result.data
        } else {
          this.filesError = result.error || 'Failed to load files'
          this.currentFiles = []
        }
      } catch (error) {
        this.filesError = 'Failed to load files'
        this.currentFiles = []
        console.error('Failed to load files:', error)
      } finally {
        this.filesLoading = false
      }
    },

    async loadCommits() {
      try {
        const result = await this.fetchRepositoryCommits(this.id)
        if (result.success) {
          this.commits = result.data
        } else {
          console.error('Failed to load commits:', result.error)
          this.commits = []
        }
      } catch (error) {
        console.error('Failed to load commits:', error)
        this.commits = []
      }
    },

    async loadBranches() {
      try {
        const result = await this.fetchRepositoryBranches(this.id)
        if (result.success) {
          this.branches = result.data
        } else {
          console.error('Failed to load branches:', result.error)
          this.branches = []
        }
      } catch (error) {
        console.error('Failed to load branches:', error)
        this.branches = []
      }
    },

    async handleTransfer(transferData) {
      this.transferLoading = true

      try {
        const result = await repositoryService.transferRepository(this.id, transferData)

        if (result.success) {
          this.showMessage('Repository transferred successfully')
          this.showTransfer = false
          // Reload repository data to reflect new ownership
          await this.loadRepository()
        } else {
          this.showMessage(result.error || 'Failed to transfer repository')
        }
      } catch (error) {
        this.showMessage('Failed to transfer repository')
        console.error('Transfer failed:', error)
      } finally {
        this.transferLoading = false
      }
    },

    async loadRepositoryPermissions() {
      if (!this.repository || this.repository.owner_type !== 'organization') return

      try {
        const result = await repositoryService.getRepositoryPermissions(this.id)
        if (result.success) {
          this.repositoryPermissions = result.data
        }
      } catch (error) {
        console.error('Failed to load repository permissions:', error)
      }
    },

    cloneRepository() {
      const ownerName = this.repositoryOwner.name
      const cloneUrl = `${window.location.origin}/${ownerName}/${this.repository.name}.git`
      navigator.clipboard.writeText(cloneUrl)
      this.showMessage('Clone URL copied to clipboard')
    }
  },

  async mounted() {
    await this.loadRepository()
    await this.loadRepositoryPermissions()
    if (this.activeTab === 'files') {
      await this.loadFiles()
    }
  },

  watch: {
    async activeTab(newTab) {
      if (newTab === 'commits' && this.commits.length === 0) {
        await this.loadCommits()
      } else if (newTab === 'branches' && this.branches.length === 0) {
        await this.loadBranches()
      } else if (newTab === 'files' && this.currentFiles.length === 0) {
        await this.loadFiles()
      }
    }
  }
}
</script>

<style scoped>
.repository {
  max-width: 1200px;
  margin: 0 auto;
}

.repo-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e1e5e9;
}

.repo-owner {
  display: flex;
  align-items: center;
  margin-bottom: 1rem;
}

.owner-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  margin-right: 0.75rem;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.owner-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #007bff, #0056b3);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 0.875rem;
}

.owner-details {
  flex: 1;
}

.owner-name {
  font-weight: 600;
  font-size: 1rem;
  margin-bottom: 0.25rem;
  color: #333;
}

.owner-type {
  color: #666;
  font-size: 0.875rem;
}

.repo-info h1 {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 2rem;
}

.repo-description {
  margin: 0 0 1rem 0;
  color: #666;
  font-size: 1.1rem;
}

.repo-meta {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.repo-visibility,
.repo-language,
.repo-size,
.repo-org-badge {
  background: #f8f9fa;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.875rem;
  color: #495057;
}

.repo-org-badge {
  background: #e3f2fd;
  color: #1976d2;
  font-weight: 500;
}

.repo-actions {
  display: flex;
  gap: 1rem;
}

.btn-primary,
.btn-secondary {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  transition: background-color 0.2s;
}

.btn-primary {
  background-color: #007bff;
  color: white;
}

.btn-primary:hover {
  background-color: #0056b3;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover {
  background-color: #545b62;
}

.repo-tabs {
  display: flex;
  border-bottom: 1px solid #e1e5e9;
  margin-bottom: 1.5rem;
}

.tab-button {
  background: none;
  border: none;
  padding: 1rem 1.5rem;
  cursor: pointer;
  font-size: 1rem;
  color: #666;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
}

.tab-button.active {
  color: #007bff;
  border-bottom-color: #007bff;
}

.tab-button:hover {
  color: #007bff;
}

.browser-header {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-bottom: 1rem;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 6px;
  border: 1px solid #e1e5e9;
}

.ref-selector {
  padding: 0.5rem;
  border: 1px solid #ced4da;
  border-radius: 4px;
  background: white;
  font-size: 0.875rem;
  min-width: 120px;
}





.branch-list {
  space-y: 0.5rem;
}

.branch-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border: 1px solid #e1e5e9;
  border-radius: 6px;
  margin-bottom: 0.5rem;
}

.branch-item.active {
  border-color: #007bff;
  background-color: #f0f8ff;
}

.branch-name {
  font-weight: 500;
  color: #333;
}

.branch-commit {
  font-family: monospace;
  color: #666;
  font-size: 0.875rem;
}

.loading {
  text-align: center;
  padding: 4rem;
  color: #666;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 8px;
  max-width: 90vw;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
}
</style>
