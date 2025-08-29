<template>
  <div class="profile-page">
    <div class="profile-navigation">
      <nav class="nav-tabs">
        <button
          :class="['nav-tab', { active: activeTab === 'profile' }]"
          @click="activeTab = 'profile'"
        >
          Profile
        </button>
        <button
          :class="['nav-tab', { active: activeTab === 'settings' }]"
          @click="activeTab = 'settings'"
        >
          Settings
        </button>
      </nav>
    </div>

    <div class="profile-content">
      <UserProfile
        v-if="activeTab === 'profile'"
        @profile-updated="handleProfileUpdate"
      />
      <UserSettings
        v-if="activeTab === 'settings'"
      />
    </div>
  </div>
</template>

<script>
import { ref } from 'vue'
import { useStore } from 'vuex'
import UserProfile from '@/components/user/UserProfile.vue'
import UserSettings from '@/components/user/UserSettings.vue'

export default {
  name: 'Profile',
  components: {
    UserProfile,
    UserSettings
  },
  setup() {
    const store = useStore()
    const activeTab = ref('profile')

    // Check for tab query parameter
    const urlParams = new URLSearchParams(window.location.search)
    const tabParam = urlParams.get('tab')
    if (tabParam === 'settings') {
      activeTab.value = 'settings'
    }

    const handleProfileUpdate = (updatedProfile) => {
      // Handle profile update if needed
      console.log('Profile updated:', updatedProfile)
    }

    return {
      activeTab,
      handleProfileUpdate
    }
  }
}
</script>

<style scoped>
.profile-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.profile-navigation {
  margin-bottom: 2rem;
}

.nav-tabs {
  display: flex;
  border-bottom: 1px solid #e1e5e9;
}

.nav-tab {
  padding: 1rem 2rem;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  font-weight: 500;
  color: #666;
  transition: all 0.2s ease;
}

.nav-tab:hover {
  color: #007bff;
}

.nav-tab.active {
  color: #007bff;
  border-bottom-color: #007bff;
}

.profile-content {
  min-height: 400px;
}

/* Mobile Responsive */
@media (max-width: 768px) {
  .profile-page {
    padding: 1rem;
  }

  .nav-tab {
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
  }
}
</style>
