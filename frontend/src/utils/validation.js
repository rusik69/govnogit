export const validators = {
  required: (value, fieldName = 'Field') => {
    if (!value || (typeof value === 'string' && value.trim() === '')) {
      return `${fieldName} is required`
    }
    return null
  },

  minLength: (min) => (value, fieldName = 'Field') => {
    if (!value || value.length < min) {
      return `${fieldName} must be at least ${min} characters long`
    }
    return null
  },

  maxLength: (max) => (value, fieldName = 'Field') => {
    if (value && value.length > max) {
      return `${fieldName} must be no more than ${max} characters long`
    }
    return null
  },

  email: (value, fieldName = 'Email') => {
    if (!value) return null
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(value)) {
      return `${fieldName} must be a valid email address`
    }
    return null
  },

  username: (value, fieldName = 'Username') => {
    if (!value) return null
    const usernameRegex = /^[a-zA-Z0-9_-]+$/
    if (!usernameRegex.test(value)) {
      return `${fieldName} can only contain letters, numbers, underscores, and hyphens`
    }
    if (value.length < 3) {
      return `${fieldName} must be at least 3 characters long`
    }
    if (value.length > 30) {
      return `${fieldName} must be no more than 30 characters long`
    }
    return null
  },

  password: (value, fieldName = 'Password') => {
    if (!value) return null
    if (value.length < 8) {
      return `${fieldName} must be at least 8 characters long`
    }
    if (!/(?=.*[a-z])/.test(value)) {
      return `${fieldName} must contain at least one lowercase letter`
    }
    if (!/(?=.*[A-Z])/.test(value)) {
      return `${fieldName} must contain at least one uppercase letter`
    }
    if (!/(?=.*\d)/.test(value)) {
      return `${fieldName} must contain at least one number`
    }
    return null
  },

  confirmPassword: (originalPassword) => (value) => {
    if (!value) return null
    if (value !== originalPassword) {
      return 'Passwords do not match'
    }
    return null
  },

  url: (value, fieldName = 'URL') => {
    if (!value) return null
    try {
      const url = value.startsWith('http') ? value : `https://${value}`
      new URL(url)
      return null
    } catch {
      return `${fieldName} must be a valid URL`
    }
  },

  fullName: (value, fieldName = 'Full Name') => {
    if (!value) return null
    if (value.length < 2) {
      return `${fieldName} must be at least 2 characters long`
    }
    if (value.length > 100) {
      return `${fieldName} must be no more than 100 characters long`
    }
    // Allow letters, spaces, hyphens, apostrophes, and periods
    const nameRegex = /^[a-zA-Z\s\-'.]+$/
    if (!nameRegex.test(value)) {
      return `${fieldName} can only contain letters, spaces, hyphens, apostrophes, and periods`
    }
    return null
  },

  bio: (value, fieldName = 'Bio') => {
    if (!value) return null
    if (value.length > 500) {
      return `${fieldName} must be no more than 500 characters long`
    }
    return null
  },

  location: (value, fieldName = 'Location') => {
    if (!value) return null
    if (value.length > 100) {
      return `${fieldName} must be no more than 100 characters long`
    }
    return null
  },

  avatarFile: (file, fieldName = 'Avatar') => {
    if (!file) return null

    // Check file type
    if (!file.type.startsWith('image/')) {
      return `${fieldName} must be an image file`
    }

    // Check file size (5MB limit)
    const maxSize = 5 * 1024 * 1024
    if (file.size > maxSize) {
      return `${fieldName} must be less than 5MB`
    }

    // Check image dimensions (optional, requires loading the image)
    return null
  }
}

export class FormValidator {
  constructor(fields = {}) {
    this.fields = fields
    this.errors = {}
  }

  validate(data) {
    this.errors = {}
    let isValid = true

    for (const [fieldName, validators] of Object.entries(this.fields)) {
      const value = data[fieldName]
      const fieldValidators = Array.isArray(validators) ? validators : [validators]

      for (const validator of fieldValidators) {
        const error = validator(value, this.getFieldDisplayName(fieldName))
        if (error) {
          this.errors[fieldName] = error
          isValid = false
          break
        }
      }
    }

    return {
      isValid,
      errors: { ...this.errors }
    }
  }

  getFieldDisplayName(fieldName) {
    const displayNames = {
      username: 'Username',
      email: 'Email',
      password: 'Password',
      confirmPassword: 'Confirm Password',
      currentPassword: 'Current Password',
      newPassword: 'New Password'
    }
    return displayNames[fieldName] || fieldName.charAt(0).toUpperCase() + fieldName.slice(1)
  }

  getError(fieldName) {
    return this.errors[fieldName] || null
  }

  hasError(fieldName) {
    return !!this.errors[fieldName]
  }

  hasAnyErrors() {
    return Object.keys(this.errors).length > 0
  }
}

export const createLoginValidator = () => {
  return new FormValidator({
    username: [validators.required, validators.username],
    password: [validators.required]
  })
}

export const createRegistrationValidator = () => {
  return new FormValidator({
    username: [validators.required, validators.username],
    email: [validators.required, validators.email],
    password: [validators.required, validators.password],
    confirmPassword: [validators.required]
  })
}

export const createChangePasswordValidator = () => {
  return new FormValidator({
    currentPassword: [validators.required],
    newPassword: [validators.required, validators.password],
    confirmPassword: [validators.required]
  })
}

export const createUserProfileValidator = () => {
  return new FormValidator({
    full_name: [validators.fullName],
    bio: [validators.bio],
    location: [validators.location],
    website: [validators.url]
  })
}

export const createAccountSettingsValidator = () => {
  return new FormValidator({
    email: [validators.required, validators.email]
  })
}
