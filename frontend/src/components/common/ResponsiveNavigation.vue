<template>
  <nav
    class="responsive-nav"
    :class="{ 'nav-open': isMenuOpen }"
    role="navigation"
    aria-label="Main navigation"
  >
    <!-- Mobile Header -->
    <div class="nav-header">
      <router-link to="/" class="nav-logo" @click="closeMenu">
        <img src="/icons/icon-32x32.png" alt="Govnogit" class="logo-icon">
        <span class="logo-text">Govnogit</span>
      </router-link>

      <div class="nav-header-actions">
        <!-- Theme toggle in header for desktop -->
        <div class="nav-header-theme">
          <ThemeToggle size="small" variant="minimal" />
        </div>

        <button
          class="nav-toggle"
          :class="{ active: isMenuOpen }"
          @click="toggleMenu"
          :aria-expanded="isMenuOpen"
          aria-controls="nav-menu"
          aria-label="Toggle navigation menu"
        >
          <span class="hamburger-line"></span>
          <span class="hamburger-line"></span>
          <span class="hamburger-line"></span>
        </button>
      </div>
    </div>

    <!-- Navigation Menu -->
    <div
      id="nav-menu"
      class="nav-menu"
      :class="{ 'menu-open': isMenuOpen }"
      @click="handleMenuClick"
    >
      <!-- Primary Navigation -->
      <ul class="nav-list primary-nav" role="menubar">
        <li class="nav-item" role="none">
          <router-link
            to="/repositories"
            class="nav-link"
            role="menuitem"
            @click="closeMenu"
            :aria-current="$route.path === '/repositories' ? 'page' : null"
          >
            <i class="nav-icon fas fa-code-branch" aria-hidden="true"></i>
            <span class="nav-text">Repositories</span>
          </router-link>
        </li>

        <li class="nav-item" role="none">
          <router-link
            to="/organizations"
            class="nav-link"
            role="menuitem"
            @click="closeMenu"
            :aria-current="$route.path === '/organizations' ? 'page' : null"
          >
            <i class="nav-icon fas fa-building" aria-hidden="true"></i>
            <span class="nav-text">Organizations</span>
          </router-link>
        </li>

        <li class="nav-item" role="none">
          <router-link
            to="/profile"
            class="nav-link"
            role="menuitem"
            @click="closeMenu"
            :aria-current="$route.path === '/profile' ? 'page' : null"
          >
            <i class="nav-icon fas fa-user" aria-hidden="true"></i>
            <span class="nav-text">Profile</span>
          </router-link>
        </li>
      </ul>

      <!-- Admin Navigation -->
      <ul
        v-if="isAdmin"
        class="nav-list admin-nav"
        role="menubar"
        aria-label="Administration"
      >
        <li class="nav-divider" role="separator">
          <span class="divider-text">Administration</span>
        </li>

        <li class="nav-item" role="none">
          <router-link
            to="/admin"
            class="nav-link admin-link"
            role="menuitem"
            @click="closeMenu"
            :aria-current="$route.path.startsWith('/admin') ? 'page' : null"
          >
            <i class="nav-icon fas fa-tachometer-alt" aria-hidden="true"></i>
            <span class="nav-text">Dashboard</span>
          </router-link>
        </li>

        <li class="nav-item" role="none">
          <router-link
            to="/admin/users"
            class="nav-link admin-link"
            role="menuitem"
            @click="closeMenu"
            :aria-current="$route.path === '/admin/users' ? 'page' : null"
          >
            <i class="nav-icon fas fa-users-cog" aria-hidden="true"></i>
            <span class="nav-text">User Management</span>
          </router-link>
        </li>

        <li class="nav-item" role="none">
          <router-link
            to="/admin/settings"
            class="nav-link admin-link"
            role="menuitem"
            @click="closeMenu"
            :aria-current="$route.path === '/admin/settings' ? 'page' : null"
          >
            <i class="nav-icon fas fa-cogs" aria-hidden="true"></i>
            <span class="nav-text">System Settings</span>
          </router-link>
        </li>
      </ul>

      <!-- Theme Toggle -->
      <div class="nav-theme" role="none">
        <ThemeToggle
          :size="isMenuOpen ? 'medium' : 'small'"
          :show-label="isMenuOpen"
          :variant="isMenuOpen ? 'default' : 'minimal'"
        />
      </div>

      <!-- User Menu -->
      <div class="nav-user" v-if="user">
        <div class="user-info">
          <img
            v-if="user.avatar_url"
            :src="user.avatar_url"
            :alt="user.username"
            class="user-avatar"
          >
          <div v-else class="user-avatar-placeholder">
            {{ (user?.username || 'U').charAt(0).toUpperCase() }}
          </div>
          <div class="user-details">
            <span class="user-name">{{ user?.full_name || user?.username || 'User' }}</span>
            <span class="user-role">{{ formatRole(user.role) }}</span>
          </div>
        </div>

        <button
          class="logout-btn"
          @click="handleLogout"
          aria-label="Sign out"
        >
          <i class="fas fa-sign-out-alt" aria-hidden="true"></i>
          <span class="sr-only-mobile">Sign Out</span>
        </button>
      </div>

      <!-- Login Link for Guests -->
      <div class="nav-auth" v-else>
        <router-link
          to="/login"
          class="login-link"
          @click="closeMenu"
        >
          <i class="fas fa-sign-in-alt" aria-hidden="true"></i>
          <span>Sign In</span>
        </router-link>
      </div>
    </div>

    <!-- Overlay for mobile -->
    <div
      class="nav-overlay"
      :class="{ active: isMenuOpen }"
      @click="closeMenu"
      aria-hidden="true"
    ></div>
  </nav>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import { focusManager } from '@/utils/accessibility'
import ThemeToggle from '@/components/common/ThemeToggle.vue'

export default {
  name: 'ResponsiveNavigation',
  components: {
    ThemeToggle
  },
  setup() {
    const store = useStore()
    const router = useRouter()
    const isMenuOpen = ref(false)

    const user = computed(() => store.state.user)
    const isAdmin = computed(() => {
      return user.value && ['admin', 'root'].includes(user.value.role)
    })

    const toggleMenu = () => {
      isMenuOpen.value = !isMenuOpen.value

      if (isMenuOpen.value) {
        // Trap focus in menu
        const menu = document.getElementById('nav-menu')
        if (menu) {
          focusManager.trapFocus(menu)
        }

        // Prevent body scroll
        document.body.style.overflow = 'hidden'
      } else {
        // Release focus trap
        focusManager.releaseFocus()

        // Restore body scroll
        document.body.style.overflow = ''
      }
    }

    const closeMenu = () => {
      if (isMenuOpen.value) {
        isMenuOpen.value = false
        focusManager.releaseFocus()
        document.body.style.overflow = ''
      }
    }

    const handleMenuClick = (event) => {
      // Close menu when clicking on links (but not on the menu container itself)
      if (event.target.tagName === 'A' || event.target.closest('a')) {
        closeMenu()
      }
    }

    const handleLogout = async () => {
      try {
        await store.dispatch('logout')
        router.push('/login')
        closeMenu()
      } catch (error) {
        console.error('Logout failed:', error)
      }
    }

    const formatRole = (role) => {
      if (!role || role.length === 0) return 'Unknown'
      return role.charAt(0).toUpperCase() + role.slice(1)
    }

    // Handle escape key
    const handleKeydown = (event) => {
      if (event.key === 'Escape' && isMenuOpen.value) {
        closeMenu()
      }
    }

    // Handle resize
    const handleResize = () => {
      if (window.innerWidth >= 768 && isMenuOpen.value) {
        closeMenu()
      }
    }

    onMounted(() => {
      document.addEventListener('keydown', handleKeydown)
      window.addEventListener('resize', handleResize)
    })

    onUnmounted(() => {
      document.removeEventListener('keydown', handleKeydown)
      window.removeEventListener('resize', handleResize)

      // Clean up if component unmounts with menu open
      if (isMenuOpen.value) {
        document.body.style.overflow = ''
        focusManager.releaseFocus()
      }
    })

    return {
      isMenuOpen,
      user,
      isAdmin,
      toggleMenu,
      closeMenu,
      handleMenuClick,
      handleLogout,
      formatRole
    }
  }
}
</script>

<style scoped>
.responsive-nav {
  position: relative;
  background: var(--nav-bg);
  border-bottom: 1px solid var(--nav-border);
  z-index: var(--z-index-sticky);
}

.nav-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-4);
  height: 64px;
}

.nav-header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.nav-header-theme {
  display: none;
}

.nav-logo {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  text-decoration: none;
  color: var(--nav-text);
  font-weight: var(--font-weight-semibold);
  font-size: var(--font-size-lg);
  transition: var(--transition-colors);
}

.nav-logo:hover {
  color: var(--color-primary);
}

.logo-icon {
  width: 32px;
  height: 32px;
}

.logo-text {
  font-weight: var(--font-weight-bold);
}

.nav-toggle {
  display: none;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  width: 44px;
  height: 44px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  border-radius: var(--radius-md);
  transition: var(--transition-colors);
}

.nav-toggle:hover {
  background: var(--nav-link-hover-bg);
}

.nav-toggle:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.hamburger-line {
  width: 20px;
  height: 2px;
  background: var(--nav-text);
  margin: 2px 0;
  transition: var(--transition-all);
  border-radius: var(--radius-sm);
}

.nav-toggle.active .hamburger-line:nth-child(1) {
  transform: rotate(45deg) translate(5px, 5px);
}

.nav-toggle.active .hamburger-line:nth-child(2) {
  opacity: 0;
}

.nav-toggle.active .hamburger-line:nth-child(3) {
  transform: rotate(-45deg) translate(7px, -6px);
}

.nav-menu {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  padding: 0 var(--space-4);
}

.nav-list {
  display: flex;
  list-style: none;
  margin: 0;
  padding: 0;
  gap: var(--space-2);
}

.nav-item {
  position: relative;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  text-decoration: none;
  color: var(--nav-text-muted);
  font-weight: var(--font-weight-medium);
  border-radius: var(--radius-md);
  transition: var(--transition-colors);
  min-height: 44px;
}

.nav-link:hover {
  color: var(--nav-text);
  background: var(--nav-link-hover-bg);
}

.nav-link:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.nav-link[aria-current="page"] {
  color: var(--nav-link-active-text);
  background: var(--nav-link-active-bg);
}

.nav-icon {
  font-size: var(--font-size-base);
  width: 16px;
  text-align: center;
}

.nav-text {
  white-space: nowrap;
}

.admin-nav {
  border-left: 1px solid var(--nav-border);
  padding-left: var(--space-4);
  margin-left: var(--space-4);
}

.nav-divider {
  padding: var(--space-2) var(--space-4);
  margin-bottom: var(--space-2);
}

.divider-text {
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.admin-link {
  color: var(--color-primary);
}

.admin-link:hover {
  color: var(--color-primary-hover);
  background: var(--nav-link-hover-bg);
}

.admin-link[aria-current="page"] {
  color: var(--color-primary);
  background: var(--color-primary-light);
}

.nav-theme {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: auto;
  margin-right: var(--space-4);
}

.nav-user {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-2);
  border-radius: var(--radius-lg);
  background: var(--color-bg-secondary);
}

.user-info {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-full);
  object-fit: cover;
}

.user-avatar-placeholder {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: var(--color-text-inverse);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: var(--font-weight-semibold);
  font-size: var(--font-size-sm);
}

.user-details {
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
}

.user-name {
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
}

.user-role {
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
}

.logout-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: none;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
  border-radius: var(--radius-md);
  transition: var(--transition-colors);
}

.logout-btn:hover {
  color: var(--color-text-primary);
  background: var(--color-bg-tertiary);
}

.logout-btn:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.nav-auth {
  margin-left: auto;
}

.login-link {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-6);
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  text-decoration: none;
  border-radius: var(--radius-md);
  font-weight: var(--font-weight-medium);
  transition: var(--transition-colors);
}

.login-link:hover {
  background: var(--btn-primary-hover-bg);
}

.login-link:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.nav-overlay {
  display: none;
}

/* Desktop Styles */
@media (min-width: 768px) {
  .nav-header-theme {
    display: flex;
  }

  .nav-theme {
    display: none;
  }
}

/* Mobile Styles */
@media (max-width: 767.98px) {
  .nav-toggle {
    display: flex;
  }

  .nav-header-theme {
    display: none;
  }

  .nav-menu {
    position: fixed;
    top: 64px;
    left: 0;
    right: 0;
    bottom: 0;
    background: var(--nav-bg);
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    padding: var(--space-4);
    transform: translateX(-100%);
    transition: transform var(--duration-300) ease;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  .nav-menu.menu-open {
    transform: translateX(0);
  }

  .nav-list {
    flex-direction: column;
    gap: 0;
    width: 100%;
  }

  .nav-link {
    padding: var(--space-4);
    font-size: var(--font-size-base);
    border-radius: var(--radius-lg);
    margin-bottom: var(--space-1);
  }

  .nav-icon {
    font-size: var(--font-size-lg);
    width: 20px;
  }

  .admin-nav {
    border-left: none;
    padding-left: 0;
    margin-left: 0;
    margin-top: var(--space-4);
    padding-top: var(--space-4);
    border-top: 1px solid var(--nav-border);
  }

  .nav-divider {
    padding: var(--space-4);
    margin-bottom: 0;
  }

  .nav-theme {
    margin-left: 0;
    margin-right: 0;
    margin-top: var(--space-4);
    padding: var(--space-4);
    justify-content: center;
    border-top: 1px solid var(--nav-border);
    border-bottom: 1px solid var(--nav-border);
    display: flex;
  }

  .nav-user {
    margin-left: 0;
    margin-top: var(--space-4);
    padding: var(--space-4);
    background: var(--color-bg-secondary);
    border-radius: var(--radius-xl);
    justify-content: space-between;
  }

  .user-details {
    flex: 1;
  }

  .logout-btn {
    width: 44px;
    height: 44px;
  }

  .nav-auth {
    margin-left: 0;
    margin-top: auto;
  }

  .login-link {
    padding: var(--space-4);
    justify-content: center;
    font-size: var(--font-size-base);
  }

  .nav-overlay {
    display: block;
    position: fixed;
    top: 64px;
    left: 0;
    right: 0;
    bottom: 0;
    background: var(--modal-overlay-bg);
    opacity: 0;
    visibility: hidden;
    transition: all var(--duration-300) ease;
  }

  .nav-overlay.active {
    opacity: 1;
    visibility: visible;
  }

  .sr-only-mobile {
    position: static !important;
    width: auto !important;
    height: auto !important;
    padding: inherit !important;
    margin: inherit !important;
    overflow: visible !important;
    clip: auto !important;
    white-space: normal !important;
    margin-left: var(--space-2);
  }
}

/* Tablet Styles */
@media (min-width: 768px) and (max-width: 1023.98px) {
  .nav-menu {
    gap: var(--space-4);
  }

  .nav-list {
    gap: var(--space-1);
  }

  .nav-link {
    padding: var(--space-2-5) var(--space-3-5);
    font-size: var(--font-size-sm);
  }

  .nav-text {
    display: none;
  }

  .nav-icon {
    margin: 0;
  }

  .admin-nav {
    padding-left: var(--space-3);
    margin-left: var(--space-3);
  }

  .user-details {
    display: none;
  }
}

/* High contrast mode */
@media (prefers-contrast: high) {
  .nav-link {
    border: 1px solid transparent;
  }

  .nav-link:focus {
    border-color: currentColor;
  }

  .nav-link[aria-current="page"] {
    border-color: var(--color-primary);
  }
}
</style>
