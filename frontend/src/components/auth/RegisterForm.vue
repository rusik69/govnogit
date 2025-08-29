<template>
  <div class="register-form">
    <div class="form-header">
      <h2>Create Account</h2>
      <p>Join Govnogit and start managing your repositories</p>
    </div>

    <form @submit.prevent="handleSubmit" novalidate>
      <div v-if="globalError" class="alert alert-error">
        {{ globalError }}
      </div>

      <div class="form-group" :class="{ 'has-error': hasError('username') }">
        <label for="register-username">Username</label>
        <input
          type="text"
          id="register-username"
          v-model="formData.username"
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
        <span v-else class="help-text">
          3-30 characters, letters, numbers, underscores, and hyphens only
        </span>
      </div>

      <div class="form-group" :class="{ 'has-error': hasError('email') }">
        <label for="register-email">Email Address</label>
        <input
          type="email"
          id="register-email"
          v-model="formData.email"
          @blur="validateField('email')"
          @input="clearFieldError('email')"
          :disabled="loading"
          :class="{ 'error': hasError('email') }"
          placeholder="Enter your email address"
          autocomplete="email"
        >
        <span v-if="hasError('email')" class="error-message">
          {{ getError('email') }}
        </span>
      </div>

      <div class="form-group" :class="{ 'has-error': hasError('password') }">
        <label for="register-password">Password</label>
        <div class="password-input">
          <input
            :type="showPassword ? 'text' : 'password'"
            id="register-password"
            v-model="formData.password"
            @blur="validateField('password')"
            @input="clearFieldError('password')"
            :disabled="loading"
            :class="{ 'error': hasError('password') }"
            placeholder="Create a strong password"
            autocomplete="new-password"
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
        <div v-else class="password-strength">
          <div class="strength-indicators">
            <div class="strength-indicator" :class="{ active: passwordStrength.length }"></div>
            <div class="strength-indicator" :class="{ active: passwordStrength.lowercase }"></div>
            <div class="strength-indicator" :class="{ active: passwordStrength.uppercase }"></div>
            <div class="strength-indicator" :class="{ active: passwordStrength.number }"></div>
          </div>
          <span class="help-text">
            At least 8 characters with uppercase, lowercase, and number
          </span>
        </div>
      </div>

      <div class="form-group" :class="{ 'has-error': hasError('confirmPassword') }">
        <label for="register-confirm-password">Confirm Password</label>
        <input
          :type="showConfirmPassword ? 'text' : 'password'"
          id="register-confirm-password"
          v-model="formData.confirmPassword"
          @blur="validateField('confirmPassword')"
          @input="clearFieldError('confirmPassword')"
          :disabled="loading"
          :class="{ 'error': hasError('confirmPassword') }"
          placeholder="Confirm your password"
          autocomplete="new-password"
        >
        <button
          type="button"
          class="password-toggle"
          @click="showConfirmPassword = !showConfirmPassword"
          :disabled="loading"
        >
          {{ showConfirmPassword ? '👁️' : '👁️‍🗨️' }}
        </button>
        <span v-if="hasError('confirmPassword')" class="error-message">
          {{ getError('confirmPassword') }}
        </span>
      </div>

      <div class="form-group terms-group">
        <label class="checkbox-label">
          <input
            type="checkbox"
            v-model="acceptTerms"
            :disabled="loading"
          >
          <span class="checkmark"></span>
          I agree to the <a href="#" target="_blank">Terms of Service</a> and
          <a href="#" target="_blank">Privacy Policy</a>
        </label>
        <span v-if="showTermsError" class="error-message">
          You must accept the terms and conditions
        </span>
      </div>

      <div class="form-actions">
        <button
          type="button"
          class="btn-secondary"
          @click="$emit('cancel')"
          :disabled="loading"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="btn-primary"
          :disabled="loading || !isFormValid"
        >
          <span v-if="loading">Creating Account...</span>
          <span v-else>Create Account</span>
        </button>
      </div>
    </form>

    <div class="form-footer">
      <p>Already have an account?
        <a href="#" @click="$emit('switch-to-login')">Sign in</a>
      </p>
    </div>
  </div>
</template>

<script>
import { createRegistrationValidator, validators } from '@/utils/validation' // eslint-disable-line no-unused-vars

export default {
  name: 'RegisterForm',
  emits: ['register', 'cancel', 'switch-to-login'],
  props: {
    loading: {
      type: Boolean,
      default: false
    },
    error: {
      type: String,
      default: null
    }
  },
  data() {
    return {
      formData: {
        username: '',
        email: '',
        password: '',
        confirmPassword: ''
      },
      validator: null,
      validationErrors: {},
      showPassword: false,
      showConfirmPassword: false,
      acceptTerms: false,
      showTermsError: false
    }
  },
  computed: {
    globalError() {
      return this.error
    },

    passwordStrength() {
      const password = this.formData.password
      return {
        length: password.length >= 8,
        lowercase: /(?=.*[a-z])/.test(password),
        uppercase: /(?=.*[A-Z])/.test(password),
        number: /(?=.*\d)/.test(password)
      }
    },

    isFormValid() {
      const validation = this.validator.validate(this.formData)
      return validation.isValid && this.acceptTerms && this.formData.password === this.formData.confirmPassword
    }
  },
  methods: {
    validateField(fieldName) {
      if (fieldName === 'confirmPassword') {
        const confirmValidator = validators.confirmPassword(this.formData.password)
        const error = confirmValidator(this.formData.confirmPassword)
        if (error) {
          this.validationErrors = { ...this.validationErrors, confirmPassword: error }
        } else {
          delete this.validationErrors[fieldName]
        }
        return
      }

      const fieldValidators = this.validator.fields[fieldName]
      if (!fieldValidators) return

      const validators = Array.isArray(fieldValidators) ? fieldValidators : [fieldValidators]
      const value = this.formData[fieldName]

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

    validateForm() {
      const validation = this.validator.validate(this.formData)

      if (this.formData.password !== this.formData.confirmPassword) {
        validation.errors.confirmPassword = 'Passwords do not match'
        validation.isValid = false
      }

      if (!this.acceptTerms) {
        this.showTermsError = true
        validation.isValid = false
      } else {
        this.showTermsError = false
      }

      this.validationErrors = validation.errors
      return validation.isValid
    },

    handleSubmit() {
      if (!this.validateForm()) {
        return
      }

      this.$emit('register', {
        username: this.formData.username.trim(),
        email: this.formData.email.trim(),
        password: this.formData.password
      })
    },

    resetForm() {
      this.formData = {
        username: '',
        email: '',
        password: '',
        confirmPassword: ''
      }
      this.validationErrors = {}
      this.acceptTerms = false
      this.showTermsError = false
      this.showPassword = false
      this.showConfirmPassword = false
    }
  },

  created() {
    this.validator = createRegistrationValidator()
  },

  watch: {
    acceptTerms() {
      if (this.acceptTerms) {
        this.showTermsError = false
      }
    }
  }
}
</script>

<style scoped>
.register-form {
  max-width: 480px;
  margin: 0 auto;
  padding: var(--space-8);
}

.form-header {
  text-align: center;
  margin-bottom: var(--space-8);
}

.form-header h2 {
  margin: 0 0 var(--space-2) 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
}

.form-header p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-base);
}

.alert {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-6);
  font-size: var(--font-size-sm);
}

.alert-error {
  background: var(--color-error-light);
  color: var(--color-error-dark);
  border: 1px solid var(--color-error);
}

.form-group {
  margin-bottom: var(--space-6);
  position: relative;
}

.form-group.has-error label {
  color: var(--color-error);
}

.form-group label {
  display: block;
  margin-bottom: var(--space-2);
  font-weight: var(--font-weight-medium);
  color: var(--input-text);
}

.form-group input {
  width: 100%;
  padding: var(--space-3-5);
  border: 2px solid var(--input-border);
  border-radius: var(--radius-lg);
  font-size: var(--font-size-base);
  background: var(--input-bg);
  color: var(--input-text);
  transition: var(--transition-colors);
}

.form-group input::placeholder {
  color: var(--input-placeholder);
}

.form-group input:focus {
  outline: none;
  border-color: var(--input-border-focus);
  box-shadow: var(--shadow-focus);
}

.form-group input.error {
  border-color: var(--color-error);
}

.form-group input.error:focus {
  box-shadow: var(--shadow-focus-error);
}

.form-group input:disabled {
  background-color: var(--input-disabled-bg);
  color: var(--input-disabled-text);
  opacity: 0.6;
}

.password-input {
  position: relative;
}

.password-toggle {
  position: absolute;
  right: var(--space-3);
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  font-size: var(--font-size-lg);
  color: var(--color-text-muted);
  transition: var(--transition-colors);
}

.password-toggle:hover {
  color: var(--color-text-secondary);
}

.password-toggle:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
  border-radius: var(--radius-sm);
}

.error-message {
  display: block;
  color: var(--color-error);
  font-size: var(--font-size-sm);
  margin-top: var(--space-1);
}

.help-text {
  display: block;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  margin-top: var(--space-1);
}

.password-strength {
  margin-top: var(--space-2);
}

.strength-indicators {
  display: flex;
  gap: var(--space-1);
  margin-bottom: var(--space-1);
}

.strength-indicator {
  height: 4px;
  flex: 1;
  background-color: var(--color-bg-quaternary);
  border-radius: var(--radius-sm);
  transition: var(--transition-colors);
}

.strength-indicator.active {
  background-color: var(--color-success);
}

.terms-group {
  margin: var(--space-8) 0;
}

.checkbox-label {
  display: flex;
  align-items: flex-start;
  cursor: pointer;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-relaxed);
  color: var(--color-text-secondary);
}

.checkbox-label input[type="checkbox"] {
  width: auto;
  margin: 0 var(--space-2) 0 0;
  cursor: pointer;
  accent-color: var(--color-primary);
}

.checkbox-label a {
  color: var(--color-primary);
  text-decoration: none;
}

.checkbox-label a:hover {
  text-decoration: underline;
  color: var(--color-primary-hover);
}

.form-actions {
  display: flex;
  gap: var(--space-4);
  justify-content: flex-end;
  margin-top: var(--space-8);
}

.btn-primary,
.btn-secondary {
  padding: var(--space-3-5) var(--space-6);
  border: none;
  border-radius: var(--radius-lg);
  cursor: pointer;
  font-weight: var(--font-weight-medium);
  font-size: var(--font-size-base);
  transition: var(--transition-all);
}

.btn-primary {
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
}

.btn-primary:hover:not(:disabled) {
  background: var(--btn-primary-hover-bg);
  transform: translateY(-1px);
  box-shadow: var(--shadow-lg);
}

.btn-primary:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-secondary {
  background: var(--btn-secondary-bg);
  color: var(--btn-secondary-text);
  border: 1px solid var(--btn-secondary-border);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--btn-secondary-hover-bg);
}

.btn-secondary:focus {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.form-footer {
  text-align: center;
  margin-top: var(--space-8);
}

.form-footer p {
  margin: 0;
  color: var(--color-text-secondary);
}

.form-footer a {
  color: var(--color-primary);
  text-decoration: none;
  font-weight: var(--font-weight-medium);
}

.form-footer a:hover {
  text-decoration: underline;
  color: var(--color-primary-hover);
}

@media (max-width: 480px) {
  .register-form {
    padding: var(--space-6) var(--space-4);
  }

  .form-actions {
    justify-content: stretch;
  }

  .form-actions > * {
    flex: 1;
  }
}
</style>
