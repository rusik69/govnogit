import {
  FormValidator,
  VALIDATION_RULES,
  VALIDATION_PATTERNS,
  validateUserRegistration,
  validateUserProfile,
  validateOrganizationCreate,
  validateRepositoryCreate,
  validatePasswordStrength,
  validateUsername,
  validateOrganizationName
} from '@/utils/formValidation'

describe('formValidation', () => {
  describe('FormValidator', () => {
    let validator

    beforeEach(() => {
      validator = new FormValidator()
    })

    describe('required validation', () => {
      it('should validate required fields', () => {
        validator.setData({ username: 'test' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)

        expect(validator.validate()).toBe(true)
        expect(validator.getErrors()).toEqual({})
      })

      it('should fail for empty required fields', () => {
        validator.setData({ username: '' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('username')).toBe(true)
      })

      it('should fail for whitespace-only required fields', () => {
        validator.setData({ username: '   ' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('username')).toBe(true)
      })
    })

    describe('email validation', () => {
      it('should validate correct email format', () => {
        validator.setData({ email: 'test@example.com' })
        validator.addRule('email', VALIDATION_RULES.EMAIL)

        expect(validator.validate()).toBe(true)
      })

      it('should fail for invalid email format', () => {
        validator.setData({ email: 'invalid-email' })
        validator.addRule('email', VALIDATION_RULES.EMAIL)

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('email')).toBe(true)
      })

      it('should pass for empty email when not required', () => {
        validator.setData({ email: '' })
        validator.addRule('email', VALIDATION_RULES.EMAIL)

        expect(validator.validate()).toBe(true)
      })
    })

    describe('length validation', () => {
      it('should validate minimum length', () => {
        validator.setData({ password: '12345678' })
        validator.addRule('password', VALIDATION_RULES.MIN_LENGTH, 8)

        expect(validator.validate()).toBe(true)
      })

      it('should fail for too short values', () => {
        validator.setData({ password: '123' })
        validator.addRule('password', VALIDATION_RULES.MIN_LENGTH, 8)

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('password')).toBe(true)
      })

      it('should validate maximum length', () => {
        validator.setData({ bio: 'Short bio' })
        validator.addRule('bio', VALIDATION_RULES.MAX_LENGTH, 500)

        expect(validator.validate()).toBe(true)
      })

      it('should fail for too long values', () => {
        const longBio = 'a'.repeat(501)
        validator.setData({ bio: longBio })
        validator.addRule('bio', VALIDATION_RULES.MAX_LENGTH, 500)

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('bio')).toBe(true)
      })
    })

    describe('pattern validation', () => {
      it('should validate against pattern', () => {
        validator.setData({ username: 'valid_user-123' })
        validator.addRule('username', VALIDATION_RULES.PATTERN, VALIDATION_PATTERNS.USERNAME)

        expect(validator.validate()).toBe(true)
      })

      it('should fail for invalid pattern', () => {
        validator.setData({ username: 'invalid@user' })
        validator.addRule('username', VALIDATION_RULES.PATTERN, VALIDATION_PATTERNS.USERNAME)

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('username')).toBe(true)
      })
    })

    describe('confirm validation', () => {
      it('should validate matching confirmation', () => {
        validator.setData({ password: 'test123', confirmPassword: 'test123' })
        validator.addRule('confirmPassword', VALIDATION_RULES.CONFIRM, 'password')

        expect(validator.validate()).toBe(true)
      })

      it('should fail for non-matching confirmation', () => {
        validator.setData({ password: 'test123', confirmPassword: 'different' })
        validator.addRule('confirmPassword', VALIDATION_RULES.CONFIRM, 'password')

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('confirmPassword')).toBe(true)
      })
    })

    describe('custom validation', () => {
      it('should validate with custom function returning true', () => {
        validator.setData({ customField: 'test' })
        validator.addRule('customField', VALIDATION_RULES.CUSTOM, () => true)

        expect(validator.validate()).toBe(true)
      })

      it('should fail with custom function returning false', () => {
        validator.setData({ customField: 'test' })
        validator.addRule('customField', VALIDATION_RULES.CUSTOM, () => 'Custom error message')

        expect(validator.validate()).toBe(false)
        expect(validator.hasFieldError('customField')).toBe(true)
      })
    })

    describe('multiple rules', () => {
      it('should validate multiple rules on same field', () => {
        validator.setData({ username: 'validuser' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)
        validator.addRule('username', VALIDATION_RULES.MIN_LENGTH, 3)
        validator.addRule('username', VALIDATION_RULES.PATTERN, VALIDATION_PATTERNS.USERNAME)

        expect(validator.validate()).toBe(true)
      })

      it('should collect multiple errors for same field', () => {
        validator.setData({ username: 'a@' })
        validator.addRule('username', VALIDATION_RULES.MIN_LENGTH, 3)
        validator.addRule('username', VALIDATION_RULES.PATTERN, VALIDATION_PATTERNS.USERNAME)

        expect(validator.validate()).toBe(false)
        const errors = validator.getFieldErrors('username')
        expect(errors.length).toBe(2)
      })
    })

    describe('error handling', () => {
      it('should get first field error', () => {
        validator.setData({ username: 'ab@' })
        validator.addRule('username', VALIDATION_RULES.MIN_LENGTH, 3)
        validator.addRule('username', VALIDATION_RULES.PATTERN, VALIDATION_PATTERNS.USERNAME)
        validator.validate()

        const firstError = validator.getFirstFieldError('username')
        expect(firstError).toBeDefined()
        expect(typeof firstError).toBe('string')
      })

      it('should clear field errors', () => {
        validator.setData({ username: '' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)
        validator.validate()

        expect(validator.hasFieldError('username')).toBe(true)

        validator.clearFieldErrors('username')
        expect(validator.hasFieldError('username')).toBe(false)
      })

      it('should clear all errors', () => {
        validator.setData({ username: '', email: '' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)
        validator.addRule('email', VALIDATION_RULES.REQUIRED)
        validator.validate()

        expect(validator.hasFieldError('username')).toBe(true)
        expect(validator.hasFieldError('email')).toBe(true)

        validator.clearErrors()
        expect(validator.hasFieldError('username')).toBe(false)
        expect(validator.hasFieldError('email')).toBe(false)
      })

      it('should convert to validation error', () => {
        validator.setData({ username: '' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)
        validator.validate()

        const appError = validator.toValidationError()
        expect(appError).toBeDefined()
        expect(appError.type).toBe('validation')
        expect(appError.statusCode).toBe(400)
      })

      it('should return null for valid data', () => {
        validator.setData({ username: 'validuser' })
        validator.addRule('username', VALIDATION_RULES.REQUIRED)
        validator.validate()

        const appError = validator.toValidationError()
        expect(appError).toBeNull()
      })
    })
  })

  describe('custom validation functions', () => {
    describe('validatePasswordStrength', () => {
      it('should pass for strong password', () => {
        expect(validatePasswordStrength('StrongPass123!')).toBe(true)
      })

      it('should fail for password without uppercase', () => {
        expect(validatePasswordStrength('weakpass123!')).toBe(false)
      })

      it('should fail for password without lowercase', () => {
        expect(validatePasswordStrength('WEAKPASS123!')).toBe(false)
      })

      it('should fail for password without digit', () => {
        expect(validatePasswordStrength('WeakPass!')).toBe(false)
      })

      it('should fail for password without special character', () => {
        expect(validatePasswordStrength('WeakPass123')).toBe(false)
      })

      it('should pass for empty password (handled by required rule)', () => {
        expect(validatePasswordStrength('')).toBe(true)
      })
    })

    describe('validateUsername', () => {
      it('should pass for valid username', () => {
        expect(validateUsername('valid_user-123')).toBe(true)
      })

      it('should fail for too short username', () => {
        const result = validateUsername('ab')
        expect(result).toContain('between 3 and 30 characters')
      })

      it('should fail for too long username', () => {
        const result = validateUsername('a'.repeat(31))
        expect(result).toContain('between 3 and 30 characters')
      })

      it('should fail for invalid characters', () => {
        const result = validateUsername('user@name')
        expect(result).toContain('letters, numbers, hyphens, and underscores')
      })

      it('should fail for starting with hyphen', () => {
        const result = validateUsername('-username')
        expect(result).toContain('cannot start or end')
      })

      it('should fail for ending with underscore', () => {
        const result = validateUsername('username_')
        expect(result).toContain('cannot start or end')
      })
    })

    describe('validateOrganizationName', () => {
      it('should pass for valid organization name', () => {
        expect(validateOrganizationName('valid-org-123')).toBe(true)
      })

      it('should fail for too short name', () => {
        const result = validateOrganizationName('ab')
        expect(result).toContain('between 3 and 50 characters')
      })

      it('should fail for invalid characters', () => {
        const result = validateOrganizationName('org_name')
        expect(result).toContain('letters, numbers, and hyphens')
      })

      it('should fail for starting with hyphen', () => {
        const result = validateOrganizationName('-orgname')
        expect(result).toContain('cannot start or end')
      })
    })
  })

  describe('convenience validation functions', () => {
    describe('validateUserRegistration', () => {
      it('should validate correct user registration data', () => {
        const data = {
          username: 'testuser',
          email: 'test@example.com',
          password: 'StrongPass123!',
          confirmPassword: 'StrongPass123!',
          fullName: 'Test User'
        }

        const validator = validateUserRegistration(data)
        expect(validator.isValid()).toBe(true)
      })

      it('should fail for invalid user registration data', () => {
        const data = {
          username: '',
          email: 'invalid-email',
          password: 'weak',
          confirmPassword: 'different',
          fullName: 'a'.repeat(101)
        }

        const validator = validateUserRegistration(data)
        expect(validator.isValid()).toBe(false)
        expect(validator.hasFieldError('username')).toBe(true)
        expect(validator.hasFieldError('email')).toBe(true)
        expect(validator.hasFieldError('password')).toBe(true)
        expect(validator.hasFieldError('confirmPassword')).toBe(true)
        expect(validator.hasFieldError('fullName')).toBe(true)
      })
    })

    describe('validateUserProfile', () => {
      it('should validate correct user profile data', () => {
        const data = {
          email: 'test@example.com',
          fullName: 'Test User',
          bio: 'Short bio',
          location: 'Test Location',
          website: 'https://example.com'
        }

        const validator = validateUserProfile(data)
        expect(validator.isValid()).toBe(true)
      })

      it('should fail for invalid user profile data', () => {
        const data = {
          email: 'invalid-email',
          website: 'not-a-url'
        }

        const validator = validateUserProfile(data)
        expect(validator.isValid()).toBe(false)
        expect(validator.hasFieldError('email')).toBe(true)
        expect(validator.hasFieldError('website')).toBe(true)
      })
    })

    describe('validateOrganizationCreate', () => {
      it('should validate correct organization data', () => {
        const data = {
          name: 'test-org',
          displayName: 'Test Organization',
          description: 'Test description',
          website: 'https://example.com'
        }

        const validator = validateOrganizationCreate(data)
        expect(validator.isValid()).toBe(true)
      })

      it('should fail for invalid organization data', () => {
        const data = {
          name: '',
          displayName: '',
          website: 'not-a-url'
        }

        const validator = validateOrganizationCreate(data)
        expect(validator.isValid()).toBe(false)
        expect(validator.hasFieldError('name')).toBe(true)
        expect(validator.hasFieldError('displayName')).toBe(true)
        expect(validator.hasFieldError('website')).toBe(true)
      })
    })

    describe('validateRepositoryCreate', () => {
      it('should validate correct repository data', () => {
        const data = {
          name: 'test-repo',
          description: 'Test repository'
        }

        const validator = validateRepositoryCreate(data)
        expect(validator.isValid()).toBe(true)
      })

      it('should fail for invalid repository data', () => {
        const data = {
          name: '',
          description: 'a'.repeat(501)
        }

        const validator = validateRepositoryCreate(data)
        expect(validator.isValid()).toBe(false)
        expect(validator.hasFieldError('name')).toBe(true)
        expect(validator.hasFieldError('description')).toBe(true)
      })
    })
  })
})
