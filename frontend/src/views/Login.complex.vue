<template>
  <div class="login">
    <div class="login-card">
      <div class="login-header">
        <h1>Govnogit</h1>
        <p>Sign in to your account</p>
      </div>

      <form class="login-form" @submit.prevent="handleLogin" novalidate>
        <div v-if="error" class="alert alert-error">
          {{ error }}
        </div>

        <div class="form-group" :class="{ 'has-error': hasError('username') }">
          <label for="username">Username</label>
          <input
            type="text"
            id="username"
            v-model="credentials.username"
            @blur="validateField('username')"
            @input="clearFieldError('username')"
            :disabled="loading"
            :class="{ 'error': hasError('username') }"
            placeholder="Enter your username"
            autocomplete="username"
          >
          <span v-if="hasError('username')" class="error-message">
            {{ getError('username') }}
          </span>
        </div>

        <div class="form-group" :class="{ 'has-error': hasError('password') }">
          <label for="password">Password</label>
          <div class="password-input">
            <input
              :type="showPassword ? 'text' : 'password'"
              id="password"
              v-model="credentials.password"
              @blur="validateField('password')"
              @input="clearFieldError('password')"
              :disabled="loading"
              :class="{ 'error': hasError('password') }"
              placeholder="Enter your password"
              autocomplete="current-password"
            >
            <button
              type="button"
              class="password-toggle"
              @click="showPassword = !showPassword"
              :disabled="loading"
            >
              {{ showPassword ? '👁️' : '👁️‍🗨️' }}
            </button>
          </div>
          <span v-if="hasError('password')" class="error-message">
            {{ getError('password') }}
          </span>
        </div>

        <div class="forgot-password">
          <a href="#" class="forgot-link">Forgot password?</a>
        </div>

        <button type="submit" class="btn-primary" :disabled="loading || !isLoginFormValid">
          <span v-if="loading">Signing in...</span>
          <span v-else>Sign In</span>
        </button>
      </form>

      <div class="login-footer">
        <p>Don't have an account?
          <a href="#" @click="openRegisterModal">Sign up</a>
        </p>
      </div>
    </div>

    <div class="modal" v-if="showRegister" @click="closeRegisterModal">
      <div class="modal-content" @click.stop>
        <RegisterForm
          ref="registerForm"
          :loading="registerLoading"
          :error="registerError"
          @register="handleRegister"
          @cancel="closeRegisterModal"
          @switch-to-login="switchToLogin"
        />
      </div>
    </div>
  </div>
</template>

<script>
import { mapActions, mapGetters } from 'vuex'
import RegisterForm from '@/components/auth/RegisterForm.vue'
import { createLoginValidator } from '@/utils/validation'

export default {
  name: 'Login',
  components: {
    RegisterForm
  },
  data() {
    return {
      credentials: {
        username: '',
        password: ''
      },
      error: null,
      registerError: null,
      loading: false,
      registerLoading: false,
      showRegister: false,
      showPassword: false,
      validationErrors: {},
      validator: null
    }
  },
  computed: {
    ...mapGetters(['isAuthenticated']),

    isLoginFormValid() {
      const validation = this.validator.validate(this.credentials)
      return validation.isValid
    }
  },
  methods: {
    ...mapActions(['login', 'register']),

    validateField(fieldName) {
      const fieldValidators = this.validator.fields[fieldName]
      if (!fieldValidators) return

      const validators = Array.isArray(fieldValidators) ? fieldValidators : [fieldValidators]
      const value = this.credentials[fieldName]

      for (const validator of validators) {
        const error = validator(value, this.validator.getFieldDisplayName(fieldName))
        if (error) {
          this.validationErrors = { ...this.validationErrors, [fieldName]: error }
          return
        }
      }

      delete this.validationErrors[fieldName]
    },

    clearFieldError(fieldName) {
      delete this.validationErrors[fieldName]
    },

    hasError(fieldName) {
      return !!this.validationErrors[fieldName]
    },

    getError(fieldName) {
      return this.validationErrors[fieldName] || null
    },

    validateLoginForm() {
      const validation = this.validator.validate(this.credentials)
      this.validationErrors = validation.errors
      return validation.isValid
    },

    async handleLogin() {
      this.error = null

      if (!this.validateLoginForm()) {
        return
      }

      this.loading = true

      try {
        const result = await this.login({
          username: this.credentials.username.trim(),
          password: this.credentials.password
        })

        if (result.success) {
          this.$router.push(this.$route.query.redirect || '/')
        } else {
          this.error = result.error
        }
      } catch (error) {
        this.error = error.message || 'Login failed'
      } finally {
        this.loading = false
      }
    },

    async handleRegister(userData) {
      this.registerError = null
      this.registerLoading = true

      try {
        const result = await this.register(userData)

        if (result.success) {
          this.closeRegisterModal()
          this.credentials.username = userData.username
          this.error = null

          this.$nextTick(() => {
            const passwordInput = this.$el.querySelector('#password')
            if (passwordInput) {
              passwordInput.focus()
            }
          })
        } else {
          this.registerError = result.error
        }
      } catch (error) {
        this.registerError = error.message || 'Registration failed'
      } finally {
        this.registerLoading = false
      }
    },

    closeRegisterModal() {
      this.showRegister = false
      this.registerError = null
      this.$refs.registerForm?.resetForm()
    },

    openRegisterModal() {
      this.showRegister = true
      this.registerError = null
    },

    switchToLogin() {
      this.closeRegisterModal()
    }
  },

  created() {
    this.validator = createLoginValidator()
  },

  mounted() {
    if (this.isAuthenticated) {
      this.$router.push('/')
      return
    }

    const usernameInput = this.$el.querySelector('#username')
    if (usernameInput) {
      usernameInput.focus()
    }
  }
}
</script>

<style scoped>
.login {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 1rem;
}

.login-card {
  background: white;
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.1);
  padding: 2.5rem;
  width: 100%;
  max-width: 420px;
}

.login-header {
  text-align: center;
  margin-bottom: 2rem;
}

.login-header h1 {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 2rem;
  font-weight: 700;
}

.login-header p {
  margin: 0;
  color: #666;
  font-size: 1rem;
}

.login-form {
  margin-bottom: 1.5rem;
}

.alert {
  padding: 0.75rem 1rem;
  border-radius: 6px;
  margin-bottom: 1.5rem;
  font-size: 0.875rem;
}

.alert-error {
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

.form-group {
  margin-bottom: 1.5rem;
  position: relative;
}

.form-group.has-error label {
  color: #dc3545;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
}

.form-group input {
  width: 100%;
  padding: 0.875rem;
  border: 2px solid #e1e5e9;
  border-radius: 8px;
  font-size: 1rem;
  transition: all 0.2s;
}

.form-group input:focus {
  outline: none;
  border-color: #007bff;
  box-shadow: 0 0 0 3px rgba(0,123,255,0.1);
}

.form-group input.error {
  border-color: #dc3545;
}

.form-group input:disabled {
  background-color: #f8f9fa;
  opacity: 0.6;
}

.password-input {
  position: relative;
}

.password-toggle {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.2rem;
  color: #6c757d;
}

.password-toggle:hover {
  color: #495057;
}

.error-message {
  display: block;
  color: #dc3545;
  font-size: 0.875rem;
  margin-top: 0.25rem;
}

.forgot-password {
  text-align: right;
  margin-bottom: 1.5rem;
}

.forgot-link {
  color: #007bff;
  text-decoration: none;
  font-size: 0.875rem;
}

.forgot-link:hover {
  text-decoration: underline;
}

.btn-primary {
  background: linear-gradient(135deg, #007bff 0%, #0056b3 100%);
  color: white;
  padding: 0.875rem 1.5rem;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  width: 100%;
  font-size: 1rem;
  font-weight: 600;
  transition: all 0.2s;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0,123,255,0.3);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.login-footer {
  text-align: center;
}

.login-footer p {
  margin: 0;
  color: #666;
}

.login-footer a {
  color: #007bff;
  text-decoration: none;
  font-weight: 500;
}

.login-footer a:hover {
  text-decoration: underline;
}

.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: white;
  border-radius: 12px;
  width: 100%;
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
}

@media (max-width: 480px) {
  .login-card {
    padding: 2rem 1.5rem;
  }
}
</style>
