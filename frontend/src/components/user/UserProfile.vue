<template>
  <div class="user-profile">
    <div class="profile-header">
      <div class="avatar-section">
        <div class="avatar-container">
          <img
            v-if="profileData.avatar_url"
            :src="profileData.avatar_url"
            :alt="`${profileData.full_name || profileData.username}'s avatar`"
            class="avatar"
            @error="handleAvatarError"
          >
          <div v-else class="avatar-placeholder">
            {{ getInitials(profileData.full_name || profileData.username) }}
          </div>
          <button
            v-if="isOwnProfile && editMode"
            class="avatar-upload-btn"
            @click="triggerAvatarUpload"
            :disabled="uploading"
            aria-label="Upload new avatar"
          >
            <svg class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
            </svg>
          </button>
          <input
            ref="avatarInput"
            type="file"
            accept="image/*"
            @change="handleAvatarUpload"
            class="avatar-input"
            aria-hidden="true"
          >
        </div>
        <div v-if="uploading" class="upload-progress">
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: `${uploadProgress}%` }"></div>
          </div>
          <span class="progress-text">Uploading... {{ uploadProgress }}%</span>
        </div>
      </div>

      <div class="profile-info">
        <h1 class="profile-name">
          {{ profileData.full_name || profileData.username }}
        </h1>
        <p class="profile-username">@{{ profileData.username }}</p>
        <p v-if="profileData.bio" class="profile-bio">{{ profileData.bio }}</p>

        <div class="profile-meta">
          <div v-if="profileData.location" class="meta-item">
            <svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
            <span>{{ profileData.location }}</span>
          </div>

          <div v-if="profileData.website" class="meta-item">
            <svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"/>
            </svg>
            <a :href="formatWebsiteUrl(profileData.website)" target="_blank" rel="noopener noreferrer">
              {{ profileData.website }}
            </a>
          </div>

          <div class="meta-item">
            <svg class="meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
            </svg>
            <span>Joined {{ formatDate(profileData.created_at) }}</span>
          </div>
        </div>

        <div v-if="isOwnProfile" class="profile-actions">
          <button
            v-if="!editMode"
            @click="enableEditMode"
            class="btn btn-primary"
          >
            Edit Profile
          </button>
          <div v-else class="edit-actions">
            <button @click="cancelEdit" class="btn btn-secondary">
              Cancel
            </button>
            <button
              @click="saveProfile"
              :disabled="saving || !isFormValid"
              class="btn btn-primary"
            >
              <span v-if="saving">Saving...</span>
              <span v-else>Save Changes</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit Form -->
    <div v-if="editMode" class="edit-form">
      <form @submit.prevent="saveProfile" class="profile-form">
        <div class="form-section">
          <h3>Personal Information</h3>

          <div class="form-group">
            <label for="fullName" class="form-label">
              Full Name
            </label>
            <input
              id="fullName"
              v-model="profileData.full_name"
              type="text"
              class="form-control"
              :class="{ 'is-invalid': errors.full_name }"
              placeholder="Enter your full name"
              maxlength="100"
            >
            <div v-if="errors.full_name" class="invalid-feedback">
              {{ errors.full_name }}
            </div>
          </div>

          <div class="form-group">
            <label for="bio" class="form-label">
              Bio
            </label>
            <textarea
              id="bio"
              v-model="profileData.bio"
              class="form-control"
              :class="{ 'is-invalid': errors.bio }"
              placeholder="Tell us about yourself"
              rows="4"
              maxlength="500"
            ></textarea>
            <div class="form-text">
              {{ (profileData.bio || '').length }}/500 characters
            </div>
            <div v-if="errors.bio" class="invalid-feedback">
              {{ errors.bio }}
            </div>
          </div>

          <div class="form-group">
            <label for="location" class="form-label">
              Location
            </label>
            <input
              id="location"
              v-model="profileData.location"
              type="text"
              class="form-control"
              :class="{ 'is-invalid': errors.location }"
              placeholder="Where are you based?"
              maxlength="100"
            >
            <div v-if="errors.location" class="invalid-feedback">
              {{ errors.location }}
            </div>
          </div>

          <div class="form-group">
            <label for="website" class="form-label">
              Website
            </label>
            <input
              id="website"
              v-model="profileData.website"
              type="url"
              class="form-control"
              :class="{ 'is-invalid': errors.website }"
              placeholder="https://your-website.com"
            >
            <div v-if="errors.website" class="invalid-feedback">
              {{ errors.website }}
            </div>
          </div>
        </div>
      </form>
    </div>

    <!-- Profile Stats -->
    <div class="profile-stats">
      <div class="stats-grid">
        <div class="stat-item">
          <div class="stat-number">{{ userStats.repositories || 0 }}</div>
          <div class="stat-label">Repositories</div>
        </div>
        <div class="stat-item">
          <div class="stat-number">{{ userStats.commits || 0 }}</div>
          <div class="stat-label">Commits</div>
        </div>
        <div class="stat-item">
          <div class="stat-number">{{ userStats.organizations || 0 }}</div>
          <div class="stat-label">Organizations</div>
        </div>
        <div class="stat-item">
          <div class="stat-number">{{ userStats.followers || 0 }}</div>
          <div class="stat-label">Followers</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted } from 'vue'
import { useStore } from 'vuex'
import { useErrorHandler } from '@/composables/useErrorHandler'
import { validators, FormValidator } from '@/utils/validation'
import api from '@/services/api'

export default {
  name: 'UserProfile',
  props: {
    userId: {
      type: [String, Number],
      default: null
    },
    user: {
      type: Object,
      default: null
    }
  },
  emits: ['profile-updated'],
  setup(props, { emit }) {
    const store = useStore()
    const { handleError, handleSuccess } = useErrorHandler()

    // Reactive data
    const editMode = ref(false)
    const saving = ref(false)
    const uploading = ref(false)
    const uploadProgress = ref(0)
    const avatarInput = ref(null)
    const errors = ref({})

    // Profile data
    const profileData = ref({
      username: '',
      email: '',
      full_name: '',
      bio: '',
      location: '',
      website: '',
      avatar_url: '',
      created_at: null
    })

    const originalData = ref({})
    const userStats = ref({
      repositories: 0,
      commits: 0,
      organizations: 0,
      followers: 0
    })

    // Computed properties
    const currentUser = computed(() => store.state.user)
    const isOwnProfile = computed(() => {
      if (props.userId) {
        return currentUser.value?.id === parseInt(props.userId)
      }
      return true // Default to own profile if no userId specified
    })

    const isFormValid = computed(() => {
      return Object.keys(errors.value).length === 0
    })

    // Form validator
    const validator = new FormValidator({
      full_name: [validators.maxLength(100)],
      bio: [validators.maxLength(500)],
      location: [validators.maxLength(100)],
      website: [(value) => {
        if (!value) return null
        try {
          new URL(value.startsWith('http') ? value : `https://${value}`)
          return null
        } catch {
          return 'Please enter a valid URL'
        }
      }]
    })

    // Methods
    const loadUserProfile = async () => {
      try {
        let userData
        if (props.user) {
          userData = props.user
        } else if (props.userId) {
          const response = await api.get(`/users/${props.userId}`)
          userData = response.data
        } else {
          userData = currentUser.value
        }

        if (userData) {
          profileData.value = { ...userData }
          originalData.value = { ...userData }
        }

        // Load user stats
        if (isOwnProfile.value || props.userId) {
          await loadUserStats()
        }
      } catch (error) {
        handleError(error, { showToast: true })
      }
    }

    const loadUserStats = async () => {
      try {
        const userId = props.userId || currentUser.value?.id
        if (!userId) return

        const response = await api.get(`/users/${userId}/stats`)
        userStats.value = response.data
      } catch (error) {
        console.error('Failed to load user stats:', error)
      }
    }

    const enableEditMode = () => {
      editMode.value = true
      originalData.value = { ...profileData.value }
      validateForm()
    }

    const cancelEdit = () => {
      editMode.value = false
      profileData.value = { ...originalData.value }
      errors.value = {}
    }

    const validateForm = () => {
      const result = validator.validate(profileData.value)
      errors.value = result.errors
      return result.isValid
    }

    const saveProfile = async () => {
      if (!validateForm()) return

      saving.value = true
      try {
        const response = await api.put('/auth/profile', {
          full_name: profileData.value.full_name || null,
          bio: profileData.value.bio || null,
          location: profileData.value.location || null,
          website: profileData.value.website || null
        })

        profileData.value = { ...profileData.value, ...response.data }
        originalData.value = { ...profileData.value }

        // Update store if it's own profile
        if (isOwnProfile.value) {
          store.commit('SET_USER', response.data)
        }

        editMode.value = false
        handleSuccess('Profile updated successfully')
        emit('profile-updated', response.data)
      } catch (error) {
        handleError(error, { showToast: true })
      } finally {
        saving.value = false
      }
    }

    const triggerAvatarUpload = () => {
      avatarInput.value?.click()
    }

    const handleAvatarUpload = async (event) => {
      const file = event.target.files?.[0]
      if (!file) return

      // Validate file
      if (!file.type.startsWith('image/')) {
        handleError('Please select a valid image file', { showToast: true })
        return
      }

      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        handleError('Image size must be less than 5MB', { showToast: true })
        return
      }

      uploading.value = true
      uploadProgress.value = 0

      try {
        const formData = new FormData()
        formData.append('avatar', file)

        const response = await api.post('/auth/avatar', formData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          },
          onUploadProgress: (progressEvent) => {
            uploadProgress.value = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            )
          }
        })

        profileData.value.avatar_url = response.data.avatar_url

        // Update store if it's own profile
        if (isOwnProfile.value) {
          store.commit('SET_USER', { ...currentUser.value, avatar_url: response.data.avatar_url })
        }

        handleSuccess('Avatar updated successfully')
        emit('profile-updated', { ...profileData.value })
      } catch (error) {
        handleError(error, { showToast: true })
      } finally {
        uploading.value = false
        uploadProgress.value = 0
        // Clear the input
        if (avatarInput.value) {
          avatarInput.value.value = ''
        }
      }
    }

    const handleAvatarError = () => {
      // Fallback to placeholder if avatar fails to load
      profileData.value.avatar_url = ''
    }

    const getInitials = (name) => {
      if (!name || name.trim() === '') return '?'
      return name
        .trim()
        .split(' ')
        .filter(word => word.length > 0)
        .map(word => word.charAt(0))
        .join('')
        .toUpperCase()
        .slice(0, 2)
    }

    const formatDate = (dateString) => {
      if (!dateString) return ''
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long'
      })
    }

    const formatWebsiteUrl = (url) => {
      if (!url) return ''
      return url.startsWith('http') ? url : `https://${url}`
    }

    // Watch for form changes to validate
    watch(profileData, validateForm, { deep: true })

    // Watch for prop changes
    watch(() => props.user, loadUserProfile, { immediate: true })
    watch(() => props.userId, loadUserProfile)

    // Load initial data
    onMounted(() => {
      if (!props.user) {
        loadUserProfile()
      }
    })

    return {
      // Reactive data
      editMode,
      saving,
      uploading,
      uploadProgress,
      avatarInput,
      errors,
      profileData,
      userStats,

      // Computed
      isOwnProfile,
      isFormValid,

      // Methods
      enableEditMode,
      cancelEdit,
      saveProfile,
      triggerAvatarUpload,
      handleAvatarUpload,
      handleAvatarError,
      getInitials,
      formatDate,
      formatWebsiteUrl
    }
  }
}
</script>

<style scoped>
.user-profile {
  max-width: 1000px;
  margin: 0 auto;
  padding: 2rem;
}

.profile-header {
  display: flex;
  gap: 2rem;
  margin-bottom: 3rem;
  align-items: flex-start;
}

.avatar-section {
  flex-shrink: 0;
}

.avatar-container {
  position: relative;
  width: 120px;
  height: 120px;
}

.avatar,
.avatar-placeholder {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  border: 4px solid #e1e5e9;
}

.avatar-placeholder {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  font-weight: 600;
}

.avatar-upload-btn {
  position: absolute;
  bottom: 8px;
  right: 8px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #007bff;
  color: white;
  border: 2px solid white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.avatar-upload-btn:hover:not(:disabled) {
  background: #0056b3;
  transform: scale(1.05);
}

.avatar-upload-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.upload-icon {
  width: 16px;
  height: 16px;
}

.avatar-input {
  display: none;
}

.upload-progress {
  margin-top: 1rem;
  text-align: center;
}

.progress-bar {
  width: 100%;
  height: 4px;
  background: #e1e5e9;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 0.5rem;
}

.progress-fill {
  height: 100%;
  background: #007bff;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 0.875rem;
  color: #666;
}

.profile-info {
  flex: 1;
  min-width: 0;
}

.profile-name {
  font-size: 2rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: #333;
}

.profile-username {
  font-size: 1.25rem;
  color: #666;
  margin: 0 0 1rem 0;
}

.profile-bio {
  font-size: 1rem;
  line-height: 1.6;
  color: #555;
  margin: 0 0 1.5rem 0;
}

.profile-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #666;
  font-size: 0.875rem;
}

.meta-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.meta-item a {
  color: #007bff;
  text-decoration: none;
}

.meta-item a:hover {
  text-decoration: underline;
}

.profile-actions {
  display: flex;
  gap: 1rem;
}

.edit-actions {
  display: flex;
  gap: 1rem;
}

.edit-form {
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 8px;
  padding: 2rem;
  margin-bottom: 2rem;
}

.form-section h3 {
  margin: 0 0 1.5rem 0;
  color: #333;
  font-size: 1.25rem;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
}

.form-control {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ced4da;
  border-radius: 6px;
  font-size: 1rem;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-control:focus {
  outline: none;
  border-color: #007bff;
  box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
}

.form-control.is-invalid {
  border-color: #dc3545;
}

.form-control.is-invalid:focus {
  border-color: #dc3545;
  box-shadow: 0 0 0 3px rgba(220, 53, 69, 0.1);
}

.form-text {
  font-size: 0.875rem;
  color: #666;
  margin-top: 0.25rem;
}

.invalid-feedback {
  display: block;
  font-size: 0.875rem;
  color: #dc3545;
  margin-top: 0.25rem;
}

.profile-stats {
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 8px;
  padding: 2rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 2rem;
}

.stat-item {
  text-align: center;
}

.stat-number {
  font-size: 2rem;
  font-weight: 700;
  color: #007bff;
  display: block;
}

.stat-label {
  font-size: 0.875rem;
  color: #666;
  margin-top: 0.25rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.btn-primary {
  background: #007bff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #0056b3;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #545b62;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Mobile Responsive */
@media (max-width: 768px) {
  .user-profile {
    padding: 1rem;
  }

  .profile-header {
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 1.5rem;
  }

  .avatar-container {
    width: 100px;
    height: 100px;
  }

  .profile-name {
    font-size: 1.5rem;
  }

  .profile-meta {
    justify-content: center;
    gap: 1rem;
  }

  .meta-item {
    font-size: 0.8rem;
  }

  .edit-actions {
    flex-direction: column;
  }

  .btn {
    width: 100%;
  }

  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
  }

  .stat-number {
    font-size: 1.5rem;
  }

  .edit-form {
    padding: 1rem;
  }
}

@media (max-width: 480px) {
  .profile-meta {
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
  }

  .stats-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
  }
}
</style>
