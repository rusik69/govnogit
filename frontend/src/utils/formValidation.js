/**
 * Comprehensive form validation utilities for user management system
 */

import { ERROR_TYPES, AppError } from './errorHandler'

// Validation rules
export const VALIDATION_RULES = {
  REQUIRED: 'required',
  EMAIL: 'email',
  MIN_LENGTH: 'minLength',
  MAX_LENGTH: 'maxLength',
  PATTERN: 'pattern',
  CUSTOM: 'custom',
  CONFIRM: 'confirm'
}

// Common validation patterns
export const VALIDATION_PATTERNS = {
  USERNAME: /^[a-zA-Z0-9_-]{3,30}$/,
  ORGANIZATION_NAME: /^[a-zA-Z0-9-]{3,50}$/,
  REPOSITORY_NAME: /^[a-zA-Z0-9._-]{1,100}$/,
  URL: /^https?:\/\/[^\s/$.?#].[^\s]*$/,
  PHONE: /^\+?[\d\s-()]{10,}$/
}

// Validation messages
export const VALIDATION_MESSAGES = {
  REQUIRED: (field) => `${field} is required`,
  EMAIL: (field) => `${field} must be a valid email address`,
  MIN_LENGTH: (field, min) => `${field} must be at least ${min} characters long`,
  MAX_LENGTH: (field, max) => `${field} must be no more than ${max} characters long`,
  PATTERN: (field, pattern) => `${field} format is invalid`,
  CONFIRM: (field) => `${field} confirmation does not match`,
  USERNAME: 'Username must be 3-30 characters and contain only letters, numbers, hyphens, and underscores',
  ORGANIZATION_NAME: 'Organization name must be 3-50 characters and contain only letters, numbers, and hyphens',
  REPOSITORY_NAME: 'Repository name must be 1-100 characters and contain only letters, numbers, dots, hyphens, and underscores',
  PASSWORD_STRENGTH: 'Password must contain at least one uppercase letter, one lowercase letter, one digit, and one special character',
  URL: 'Must be a valid URL starting with http:// or https://',
  PHONE: 'Must be a valid phone number'
}

/**
 * Form validator class for comprehensive validation
 */
export class FormValidator {
  constructor() {
    this.errors = {}
    this.rules = {}
    this.data = {}
  }

  /**
   * Set validation rules for fields
   */
  setRules(rules) {
    this.rules = rules
    return this
  }

  /**
   * Set form data to validate
   */
  setData(data) {
    this.data = data
    return this
  }

  /**
   * Add validation rule for a field
   */
  addRule(field, rule, value = null, message = null) {
    if (!this.rules[field]) {
      this.rules[field] = []
    }

    this.rules[field].push({
      type: rule,
      value,
      message
    })

    return this
  }

  /**
   * Validate all fields
   */
  validate() {
    this.errors = {}

    for (const [field, rules] of Object.entries(this.rules)) {
      this.validateField(field, rules)
    }

    return this.isValid()
  }

  /**
   * Validate a specific field
   */
  validateField(field, rules = null) {
    const fieldRules = rules || this.rules[field] || []
    const value = this.data[field]

    delete this.errors[field]

    for (const rule of fieldRules) {
      const error = this.applyRule(field, value, rule)
      if (error) {
        if (!this.errors[field]) {
          this.errors[field] = []
        }
        this.errors[field].push(error)
      }
    }

    return !this.errors[field]
  }

  /**
   * Apply a single validation rule
   */
  applyRule(field, value, rule) {
    const { type, value: ruleValue, message } = rule

    switch (type) {
    case VALIDATION_RULES.REQUIRED:
      if (!value || (typeof value === 'string' && value.trim() === '')) {
        return message || VALIDATION_MESSAGES.REQUIRED(this.getFieldLabel(field))
      }
      return null

    case VALIDATION_RULES.EMAIL:
      if (value && !this.isValidEmail(value)) {
        return message || VALIDATION_MESSAGES.EMAIL(this.getFieldLabel(field))
      }
      return null

    case VALIDATION_RULES.MIN_LENGTH:
      if (value && value.length < ruleValue) {
        return message || VALIDATION_MESSAGES.MIN_LENGTH(this.getFieldLabel(field), ruleValue)
      }
      return null

    case VALIDATION_RULES.MAX_LENGTH:
      if (value && value.length > ruleValue) {
        return message || VALIDATION_MESSAGES.MAX_LENGTH(this.getFieldLabel(field), ruleValue)
      }
      return null

    case VALIDATION_RULES.PATTERN:
      if (value && !ruleValue.test(value)) {
        return message || VALIDATION_MESSAGES.PATTERN(this.getFieldLabel(field))
      }
      return null

    case VALIDATION_RULES.CONFIRM: {
      const confirmValue = this.data[ruleValue]
      if (value !== confirmValue) {
        return message || VALIDATION_MESSAGES.CONFIRM(this.getFieldLabel(field))
      }
      return null
    }

    case VALIDATION_RULES.CUSTOM:
      if (typeof ruleValue === 'function') {
        const result = ruleValue(value, this.data)
        if (result !== true) {
          return message || result
        }
      }
      return null
    }

    return null
  }

  /**
   * Check if validation passed
   */
  isValid() {
    return Object.keys(this.errors).length === 0
  }

  /**
   * Get validation errors
   */
  getErrors() {
    return this.errors
  }

  /**
   * Get errors for a specific field
   */
  getFieldErrors(field) {
    return this.errors[field] || []
  }

  /**
   * Check if field has errors
   */
  hasFieldError(field) {
    return !!(this.errors[field] && this.errors[field].length > 0)
  }

  /**
   * Get first error for a field
   */
  getFirstFieldError(field) {
    const errors = this.getFieldErrors(field)
    return errors.length > 0 ? errors[0] : null
  }

  /**
   * Clear errors for a field
   */
  clearFieldErrors(field) {
    delete this.errors[field]
  }

  /**
   * Clear all errors
   */
  clearErrors() {
    this.errors = {}
  }

  /**
   * Get field label for error messages
   */
  getFieldLabel(field) {
    // Convert camelCase to Title Case
    return field
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim()
  }

  /**
   * Validate email format
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  /**
   * Create validation error for API response
   */
  toValidationError() {
    if (this.isValid()) {
      return null
    }

    return new AppError(
      'Validation failed',
      ERROR_TYPES.VALIDATION,
      { fields: this.errors },
      400
    )
  }
}

/**
 * Predefined validation rule sets
 */
export const VALIDATION_RULE_SETS = {
  USER_REGISTRATION: {
    username: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.PATTERN, value: VALIDATION_PATTERNS.USERNAME, message: VALIDATION_MESSAGES.USERNAME }
    ],
    email: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.EMAIL }
    ],
    password: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.MIN_LENGTH, value: 8 },
      { type: VALIDATION_RULES.CUSTOM, value: validatePasswordStrength, message: VALIDATION_MESSAGES.PASSWORD_STRENGTH }
    ],
    confirmPassword: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.CONFIRM, value: 'password' }
    ],
    fullName: [
      { type: VALIDATION_RULES.MAX_LENGTH, value: 100 }
    ]
  },

  USER_PROFILE: {
    email: [
      { type: VALIDATION_RULES.EMAIL }
    ],
    fullName: [
      { type: VALIDATION_RULES.MAX_LENGTH, value: 100 }
    ],
    bio: [
      { type: VALIDATION_RULES.MAX_LENGTH, value: 500 }
    ],
    location: [
      { type: VALIDATION_RULES.MAX_LENGTH, value: 100 }
    ],
    website: [
      { type: VALIDATION_RULES.PATTERN, value: VALIDATION_PATTERNS.URL, message: VALIDATION_MESSAGES.URL }
    ]
  },

  ORGANIZATION_CREATE: {
    name: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.PATTERN, value: VALIDATION_PATTERNS.ORGANIZATION_NAME, message: VALIDATION_MESSAGES.ORGANIZATION_NAME }
    ],
    displayName: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.MAX_LENGTH, value: 100 }
    ],
    description: [
      { type: VALIDATION_RULES.MAX_LENGTH, value: 500 }
    ],
    website: [
      { type: VALIDATION_RULES.PATTERN, value: VALIDATION_PATTERNS.URL, message: VALIDATION_MESSAGES.URL }
    ]
  },

  REPOSITORY_CREATE: {
    name: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.PATTERN, value: VALIDATION_PATTERNS.REPOSITORY_NAME, message: VALIDATION_MESSAGES.REPOSITORY_NAME }
    ],
    description: [
      { type: VALIDATION_RULES.MAX_LENGTH, value: 500 }
    ]
  },

  ORGANIZATION_INVITATION: {
    email: [
      { type: VALIDATION_RULES.REQUIRED },
      { type: VALIDATION_RULES.EMAIL }
    ],
    role: [
      { type: VALIDATION_RULES.REQUIRED }
    ]
  }
}

/**
 * Custom validation functions
 */
export function validatePasswordStrength(password) {
  if (!password) return true

  const hasUpper = /[A-Z]/.test(password)
  const hasLower = /[a-z]/.test(password)
  const hasDigit = /\d/.test(password)
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password)

  return hasUpper && hasLower && hasDigit && hasSpecial
}

export function validateUsername(username) {
  if (!username) return true

  // Check length
  if (username.length < 3 || username.length > 30) {
    return 'Username must be between 3 and 30 characters'
  }

  // Check pattern
  if (!VALIDATION_PATTERNS.USERNAME.test(username)) {
    return VALIDATION_MESSAGES.USERNAME
  }

  // Cannot start or end with hyphen or underscore
  if (/^[-_]|[-_]$/.test(username)) {
    return 'Username cannot start or end with hyphen or underscore'
  }

  return true
}

export function validateOrganizationName(name) {
  if (!name) return true

  // Check length
  if (name.length < 3 || name.length > 50) {
    return 'Organization name must be between 3 and 50 characters'
  }

  // Check pattern
  if (!VALIDATION_PATTERNS.ORGANIZATION_NAME.test(name)) {
    return VALIDATION_MESSAGES.ORGANIZATION_NAME
  }

  // Cannot start or end with hyphen
  if (/^-|-$/.test(name)) {
    return 'Organization name cannot start or end with hyphen'
  }

  return true
}

/**
 * Convenience functions for common validations
 */
export function validateUserRegistration(data) {
  const validator = new FormValidator()
    .setRules(VALIDATION_RULE_SETS.USER_REGISTRATION)
    .setData(data)

  validator.validate()
  return validator
}

export function validateUserProfile(data) {
  const validator = new FormValidator()
    .setRules(VALIDATION_RULE_SETS.USER_PROFILE)
    .setData(data)

  validator.validate()
  return validator
}

export function validateOrganizationCreate(data) {
  const validator = new FormValidator()
    .setRules(VALIDATION_RULE_SETS.ORGANIZATION_CREATE)
    .setData(data)

  validator.validate()
  return validator
}

export function validateRepositoryCreate(data) {
  const validator = new FormValidator()
    .setRules(VALIDATION_RULE_SETS.REPOSITORY_CREATE)
    .setData(data)

  validator.validate()
  return validator
}

export function validateOrganizationInvitation(data) {
  const validator = new FormValidator()
    .setRules(VALIDATION_RULE_SETS.ORGANIZATION_INVITATION)
    .setData(data)

  validator.validate()
  return validator
}

export default {
  FormValidator,
  VALIDATION_RULES,
  VALIDATION_PATTERNS,
  VALIDATION_MESSAGES,
  VALIDATION_RULE_SETS,
  validateUserRegistration,
  validateUserProfile,
  validateOrganizationCreate,
  validateRepositoryCreate,
  validateOrganizationInvitation,
  validatePasswordStrength,
  validateUsername,
  validateOrganizationName
}
