import {
  validators,
  FormValidator,
  createLoginValidator,
  createRegistrationValidator,
  createChangePasswordValidator,
  createUserProfileValidator,
  createAccountSettingsValidator
} from '@/utils/validation'

describe('Validation Utilities', () => {
  describe('Basic Validators', () => {
    describe('required validator', () => {
      test('returns error for empty string', () => {
        expect(validators.required('', 'Username')).toBe('Username is required')
      })

      test('returns error for null/undefined', () => {
        expect(validators.required(null, 'Email')).toBe('Email is required')
        expect(validators.required(undefined, 'Password')).toBe('Password is required')
      })

      test('returns error for whitespace-only string', () => {
        expect(validators.required('   ', 'Field')).toBe('Field is required')
      })

      test('returns null for valid value', () => {
        expect(validators.required('value', 'Field')).toBeNull()
      })

      test('uses default field name when none provided', () => {
        expect(validators.required('')).toBe('Field is required')
      })
    })

    describe('minLength validator', () => {
      test('returns error for string shorter than minimum', () => {
        const validator = validators.minLength(5)
        expect(validator('abc', 'Password')).toBe('Password must be at least 5 characters long')
      })

      test('returns null for string meeting minimum length', () => {
        const validator = validators.minLength(5)
        expect(validator('abcdef', 'Password')).toBeNull()
      })

      test('returns error for null/undefined', () => {
        const validator = validators.minLength(3)
        expect(validator(null, 'Username')).toBe('Username must be at least 3 characters long')
      })
    })

    describe('maxLength validator', () => {
      test('returns error for string longer than maximum', () => {
        const validator = validators.maxLength(10)
        expect(validator('this is too long', 'Username')).toBe('Username must be no more than 10 characters long')
      })

      test('returns null for string within maximum length', () => {
        const validator = validators.maxLength(10)
        expect(validator('short', 'Username')).toBeNull()
      })

      test('returns null for null/undefined', () => {
        const validator = validators.maxLength(10)
        expect(validator(null, 'Username')).toBeNull()
      })
    })

    describe('email validator', () => {
      test('returns error for invalid email format', () => {
        expect(validators.email('invalid-email')).toBe('Email must be a valid email address')
        expect(validators.email('test@')).toBe('Email must be a valid email address')
        expect(validators.email('@domain.com')).toBe('Email must be a valid email address')
        expect(validators.email('test.domain.com')).toBe('Email must be a valid email address')
      })

      test('returns null for valid email', () => {
        expect(validators.email('test@example.com')).toBeNull()
        expect(validators.email('user.name+tag@domain.co.uk')).toBeNull()
        expect(validators.email('test.email@sub.domain.org')).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.email('')).toBeNull()
        expect(validators.email(null)).toBeNull()
      })
    })

    describe('username validator', () => {
      test('returns error for invalid characters', () => {
        expect(validators.username('user@name')).toBe('Username can only contain letters, numbers, underscores, and hyphens')
        expect(validators.username('user name')).toBe('Username can only contain letters, numbers, underscores, and hyphens')
        expect(validators.username('user.name')).toBe('Username can only contain letters, numbers, underscores, and hyphens')
      })

      test('returns error for too short username', () => {
        expect(validators.username('ab')).toBe('Username must be at least 3 characters long')
      })

      test('returns error for too long username', () => {
        const longUsername = 'a'.repeat(31)
        expect(validators.username(longUsername)).toBe('Username must be no more than 30 characters long')
      })

      test('returns null for valid username', () => {
        expect(validators.username('validuser')).toBeNull()
        expect(validators.username('user_name')).toBeNull()
        expect(validators.username('user-name')).toBeNull()
        expect(validators.username('user123')).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.username('')).toBeNull()
        expect(validators.username(null)).toBeNull()
      })
    })

    describe('password validator', () => {
      test('returns error for too short password', () => {
        expect(validators.password('abc')).toBe('Password must be at least 8 characters long')
      })

      test('returns error for missing lowercase', () => {
        expect(validators.password('PASSWORD123')).toBe('Password must contain at least one lowercase letter')
      })

      test('returns error for missing uppercase', () => {
        expect(validators.password('password123')).toBe('Password must contain at least one uppercase letter')
      })

      test('returns error for missing number', () => {
        expect(validators.password('Password')).toBe('Password must contain at least one number')
      })

      test('returns null for valid password', () => {
        expect(validators.password('Password123')).toBeNull()
        expect(validators.password('MySecure1Pass')).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.password('')).toBeNull()
        expect(validators.password(null)).toBeNull()
      })
    })

    describe('confirmPassword validator', () => {
      test('returns error for non-matching passwords', () => {
        const validator = validators.confirmPassword('original')
        expect(validator('different')).toBe('Passwords do not match')
      })

      test('returns null for matching passwords', () => {
        const validator = validators.confirmPassword('Password123')
        expect(validator('Password123')).toBeNull()
      })

      test('returns null for empty value', () => {
        const validator = validators.confirmPassword('original')
        expect(validator('')).toBeNull()
        expect(validator(null)).toBeNull()
      })
    })

    describe('url validator', () => {
      test('returns error for invalid URL format', () => {
        expect(validators.url('not a url')).toBe('URL must be a valid URL')
        expect(validators.url('just text')).toBe('URL must be a valid URL')
        expect(validators.url('://invalid')).toBe('URL must be a valid URL')
      })

      test('returns null for valid URLs', () => {
        expect(validators.url('https://example.com')).toBeNull()
        expect(validators.url('http://example.com')).toBeNull()
        expect(validators.url('example.com')).toBeNull() // Should add https://
        expect(validators.url('www.example.com')).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.url('')).toBeNull()
        expect(validators.url(null)).toBeNull()
      })
    })

    describe('fullName validator', () => {
      test('returns error for too short name', () => {
        expect(validators.fullName('a')).toBe('Full Name must be at least 2 characters long')
      })

      test('returns error for too long name', () => {
        const longName = 'a'.repeat(101)
        expect(validators.fullName(longName)).toBe('Full Name must be no more than 100 characters long')
      })

      test('returns error for invalid characters', () => {
        expect(validators.fullName('John@Doe')).toBe('Full Name can only contain letters, spaces, hyphens, apostrophes, and periods')
        expect(validators.fullName('John123')).toBe('Full Name can only contain letters, spaces, hyphens, apostrophes, and periods')
      })

      test('returns null for valid names', () => {
        expect(validators.fullName('John Doe')).toBeNull()
        expect(validators.fullName('Mary O\'Connor')).toBeNull()
        expect(validators.fullName('Jean-Pierre')).toBeNull()
        expect(validators.fullName('Dr. Smith')).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.fullName('')).toBeNull()
        expect(validators.fullName(null)).toBeNull()
      })
    })

    describe('bio validator', () => {
      test('returns error for too long bio', () => {
        const longBio = 'a'.repeat(501)
        expect(validators.bio(longBio)).toBe('Bio must be no more than 500 characters long')
      })

      test('returns null for valid bio', () => {
        expect(validators.bio('This is a valid bio')).toBeNull()
        expect(validators.bio('a'.repeat(500))).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.bio('')).toBeNull()
        expect(validators.bio(null)).toBeNull()
      })
    })

    describe('location validator', () => {
      test('returns error for too long location', () => {
        const longLocation = 'a'.repeat(101)
        expect(validators.location(longLocation)).toBe('Location must be no more than 100 characters long')
      })

      test('returns null for valid location', () => {
        expect(validators.location('New York, NY')).toBeNull()
        expect(validators.location('a'.repeat(100))).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.location('')).toBeNull()
        expect(validators.location(null)).toBeNull()
      })
    })

    describe('avatarFile validator', () => {
      test('returns error for non-image file', () => {
        const file = new File(['content'], 'document.pdf', { type: 'application/pdf' })
        expect(validators.avatarFile(file)).toBe('Avatar must be an image file')
      })

      test('returns error for file too large', () => {
        const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' })
        expect(validators.avatarFile(largeFile)).toBe('Avatar must be less than 5MB')
      })

      test('returns null for valid image file', () => {
        const validFile = new File(['image content'], 'avatar.jpg', { type: 'image/jpeg' })
        expect(validators.avatarFile(validFile)).toBeNull()
      })

      test('returns null for empty value', () => {
        expect(validators.avatarFile(null)).toBeNull()
        expect(validators.avatarFile(undefined)).toBeNull()
      })
    })
  })

  describe('FormValidator Class', () => {
    test('validates single field with single validator', () => {
      const validator = new FormValidator({
        username: validators.required
      })

      const result = validator.validate({ username: '' })

      expect(result.isValid).toBe(false)
      expect(result.errors.username).toBe('Username is required')
    })

    test('validates single field with multiple validators', () => {
      const validator = new FormValidator({
        password: [validators.required, validators.password]
      })

      const result = validator.validate({ password: 'weak' })

      expect(result.isValid).toBe(false)
      expect(result.errors.password).toBe('Password must be at least 8 characters long')
    })

    test('validates multiple fields', () => {
      const validator = new FormValidator({
        username: validators.required,
        email: [validators.required, validators.email]
      })

      const result = validator.validate({
        username: '',
        email: 'invalid-email'
      })

      expect(result.isValid).toBe(false)
      expect(result.errors.username).toBe('Username is required')
      expect(result.errors.email).toBe('Email must be a valid email address')
    })

    test('returns valid result for valid data', () => {
      const validator = new FormValidator({
        username: [validators.required, validators.username],
        email: [validators.required, validators.email]
      })

      const result = validator.validate({
        username: 'validuser',
        email: 'valid@example.com'
      })

      expect(result.isValid).toBe(true)
      expect(result.errors).toEqual({})
    })

    test('stops validation at first error per field', () => {
      const validator = new FormValidator({
        password: [validators.required, validators.password]
      })

      const result = validator.validate({ password: '' })

      expect(result.isValid).toBe(false)
      expect(result.errors.password).toBe('Password is required')
      // Should not check password strength for empty password
    })

    describe('helper methods', () => {
      let validator

      beforeEach(() => {
        validator = new FormValidator({
          username: validators.required,
          email: validators.email
        })
        validator.validate({ username: '', email: 'invalid' })
      })

      test('getError returns error for field', () => {
        expect(validator.getError('username')).toBe('Username is required')
        expect(validator.getError('email')).toBe('Email must be a valid email address')
        expect(validator.getError('nonexistent')).toBeNull()
      })

      test('hasError checks if field has error', () => {
        expect(validator.hasError('username')).toBe(true)
        expect(validator.hasError('email')).toBe(true)
        expect(validator.hasError('nonexistent')).toBe(false)
      })

      test('hasAnyErrors checks if any field has error', () => {
        expect(validator.hasAnyErrors()).toBe(true)

        const validValidator = new FormValidator({ username: validators.required })
        validValidator.validate({ username: 'valid' })
        expect(validValidator.hasAnyErrors()).toBe(false)
      })

      test('getFieldDisplayName returns formatted field name', () => {
        expect(validator.getFieldDisplayName('username')).toBe('Username')
        expect(validator.getFieldDisplayName('email')).toBe('Email')
        expect(validator.getFieldDisplayName('confirmPassword')).toBe('Confirm Password')
        expect(validator.getFieldDisplayName('customField')).toBe('CustomField')
      })
    })
  })

  describe('Predefined Validators', () => {
    describe('createLoginValidator', () => {
      test('creates validator with correct fields', () => {
        const validator = createLoginValidator()

        expect(validator.fields.username).toBeDefined()
        expect(validator.fields.password).toBeDefined()

        const result = validator.validate({ username: '', password: '' })
        expect(result.isValid).toBe(false)
        expect(result.errors.username).toBeTruthy()
        expect(result.errors.password).toBeTruthy()
      })

      test('validates correct login data', () => {
        const validator = createLoginValidator()

        const result = validator.validate({
          username: 'validuser',
          password: 'anypassword'
        })

        expect(result.isValid).toBe(true)
      })
    })

    describe('createRegistrationValidator', () => {
      test('creates validator with correct fields', () => {
        const validator = createRegistrationValidator()

        expect(validator.fields.username).toBeDefined()
        expect(validator.fields.email).toBeDefined()
        expect(validator.fields.password).toBeDefined()
        expect(validator.fields.confirmPassword).toBeDefined()

        const result = validator.validate({
          username: '',
          email: '',
          password: '',
          confirmPassword: ''
        })

        expect(result.isValid).toBe(false)
        expect(Object.keys(result.errors)).toHaveLength(4)
      })

      test('validates correct registration data', () => {
        const validator = createRegistrationValidator()

        const result = validator.validate({
          username: 'validuser',
          email: 'valid@example.com',
          password: 'Password123',
          confirmPassword: 'Password123'
        })

        expect(result.isValid).toBe(true)
      })
    })

    describe('createChangePasswordValidator', () => {
      test('creates validator with correct fields', () => {
        const validator = createChangePasswordValidator()

        expect(validator.fields.currentPassword).toBeDefined()
        expect(validator.fields.newPassword).toBeDefined()
        expect(validator.fields.confirmPassword).toBeDefined()

        const result = validator.validate({
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        })

        expect(result.isValid).toBe(false)
        expect(Object.keys(result.errors)).toHaveLength(3)
      })

      test('validates correct password change data', () => {
        const validator = createChangePasswordValidator()

        const result = validator.validate({
          currentPassword: 'currentpass',
          newPassword: 'NewPassword123',
          confirmPassword: 'NewPassword123'
        })

        expect(result.isValid).toBe(true)
      })
    })

    describe('createUserProfileValidator', () => {
      test('creates validator with correct fields', () => {
        const validator = createUserProfileValidator()

        expect(validator.fields.full_name).toBeDefined()
        expect(validator.fields.bio).toBeDefined()
        expect(validator.fields.location).toBeDefined()
        expect(validator.fields.website).toBeDefined()
      })

      test('validates correct profile data', () => {
        const validator = createUserProfileValidator()

        const result = validator.validate({
          full_name: 'John Doe',
          bio: 'Software developer',
          location: 'New York, NY',
          website: 'https://johndoe.com'
        })

        expect(result.isValid).toBe(true)
      })

      test('validates with empty optional fields', () => {
        const validator = createUserProfileValidator()

        const result = validator.validate({
          full_name: '',
          bio: '',
          location: '',
          website: ''
        })

        expect(result.isValid).toBe(true)
      })

      test('validates invalid profile data', () => {
        const validator = createUserProfileValidator()

        const result = validator.validate({
          full_name: 'a'.repeat(101), // Too long
          bio: 'a'.repeat(501), // Too long
          location: 'a'.repeat(101), // Too long
          website: 'just text' // Invalid URL
        })

        expect(result.isValid).toBe(false)
        expect(result.errors.full_name).toBeTruthy()
        expect(result.errors.bio).toBeTruthy()
        expect(result.errors.location).toBeTruthy()
        expect(result.errors.website).toBeTruthy()
      })
    })

    describe('createAccountSettingsValidator', () => {
      test('creates validator with correct fields', () => {
        const validator = createAccountSettingsValidator()

        expect(validator.fields.email).toBeDefined()
      })

      test('validates correct account data', () => {
        const validator = createAccountSettingsValidator()

        const result = validator.validate({
          email: 'valid@example.com'
        })

        expect(result.isValid).toBe(true)
      })

      test('validates invalid account data', () => {
        const validator = createAccountSettingsValidator()

        const result = validator.validate({
          email: 'invalid-email'
        })

        expect(result.isValid).toBe(false)
        expect(result.errors.email).toBeTruthy()
      })

      test('requires email field', () => {
        const validator = createAccountSettingsValidator()

        const result = validator.validate({
          email: ''
        })

        expect(result.isValid).toBe(false)
        expect(result.errors.email).toBe('Email is required')
      })
    })
  })
})
