import { useErrorHandler } from '@/composables/useErrorHandler'

// Mock the store
const mockStore = {
  dispatch: jest.fn(),
  commit: jest.fn()
}

// Mock useStore
jest.mock('vuex', () => ({
  useStore: () => mockStore
}))

// Mock the API error handler
jest.mock('@/services/api', () => ({
  handleApiError: jest.fn((error) => ({
    message: error.response?.data?.message || 'API error',
    status: error.response?.status,
    data: error.response?.data
  }))
}))

describe('useErrorHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('handleError', () => {
    it('handles API errors correctly', () => {
      const { handleError } = useErrorHandler()

      const apiError = {
        response: {
          status: 400,
          data: { message: 'Bad request' }
        }
      }

      const result = handleError(apiError)

      expect(result).toEqual({
        message: 'Bad request',
        status: 400,
        data: { message: 'Bad request' }
      })
      expect(mockStore.dispatch).toHaveBeenCalledWith('showErrorToast', 'Bad request')
      expect(mockStore.commit).toHaveBeenCalledWith('SET_ERROR', 'Bad request')
    })

    it('handles JavaScript errors correctly', () => {
      const { handleError } = useErrorHandler()

      const jsError = new Error('JavaScript error')

      const result = handleError(jsError)

      expect(result).toEqual({
        message: 'JavaScript error',
        status: null,
        data: null
      })
      expect(mockStore.dispatch).toHaveBeenCalledWith('showErrorToast', 'JavaScript error')
      expect(mockStore.commit).toHaveBeenCalledWith('SET_ERROR', 'JavaScript error')
    })

    it('handles string errors correctly', () => {
      const { handleError } = useErrorHandler()

      const stringError = 'String error message'

      const result = handleError(stringError)

      expect(result).toEqual({
        message: 'String error message',
        status: null,
        data: null
      })
      expect(mockStore.dispatch).toHaveBeenCalledWith('showErrorToast', 'String error message')
      expect(mockStore.commit).toHaveBeenCalledWith('SET_ERROR', 'String error message')
    })

    it('handles unknown error types with fallback message', () => {
      const { handleError } = useErrorHandler()

      const unknownError = { someProperty: 'value' }

      const result = handleError(unknownError)

      expect(result).toEqual({
        message: 'An unexpected error occurred',
        status: null,
        data: unknownError
      })
      expect(mockStore.dispatch).toHaveBeenCalledWith('showErrorToast', 'An unexpected error occurred')
      expect(mockStore.commit).toHaveBeenCalledWith('SET_ERROR', 'An unexpected error occurred')
    })

    it('respects showToast option', () => {
      const { handleError } = useErrorHandler()

      const error = new Error('Test error')

      handleError(error, { showToast: false })

      expect(mockStore.dispatch).not.toHaveBeenCalledWith('showErrorToast', expect.any(String))
      expect(mockStore.commit).toHaveBeenCalledWith('SET_ERROR', 'Test error')
    })

    it('uses custom fallback message', () => {
      const { handleError } = useErrorHandler()

      const unknownError = { someProperty: 'value' }

      const result = handleError(unknownError, { fallbackMessage: 'Custom fallback' })

      expect(result.message).toBe('Custom fallback')
      expect(mockStore.dispatch).toHaveBeenCalledWith('showErrorToast', 'Custom fallback')
    })
  })

  describe('handleSuccess', () => {
    it('shows success toast and clears errors', () => {
      const { handleSuccess } = useErrorHandler()

      handleSuccess('Operation successful')

      expect(mockStore.dispatch).toHaveBeenCalledWith('showSuccessToast', 'Operation successful')
      expect(mockStore.commit).toHaveBeenCalledWith('CLEAR_ERROR')
    })

    it('respects showToast option', () => {
      const { handleSuccess } = useErrorHandler()

      handleSuccess('Operation successful', { showToast: false })

      expect(mockStore.dispatch).not.toHaveBeenCalledWith('showSuccessToast', expect.any(String))
      expect(mockStore.commit).toHaveBeenCalledWith('CLEAR_ERROR')
    })

    it('handles empty message', () => {
      const { handleSuccess } = useErrorHandler()

      handleSuccess('')

      expect(mockStore.dispatch).not.toHaveBeenCalledWith('showSuccessToast', expect.any(String))
      expect(mockStore.commit).toHaveBeenCalledWith('CLEAR_ERROR')
    })
  })

  describe('handleWarning', () => {
    it('shows warning toast', () => {
      const { handleWarning } = useErrorHandler()

      handleWarning('Warning message')

      expect(mockStore.dispatch).toHaveBeenCalledWith('showWarningToast', 'Warning message')
    })

    it('respects showToast option', () => {
      const { handleWarning } = useErrorHandler()

      handleWarning('Warning message', { showToast: false })

      expect(mockStore.dispatch).not.toHaveBeenCalledWith('showWarningToast', expect.any(String))
    })
  })

  describe('handleInfo', () => {
    it('shows info toast', () => {
      const { handleInfo } = useErrorHandler()

      handleInfo('Info message')

      expect(mockStore.dispatch).toHaveBeenCalledWith('showInfoToast', 'Info message')
    })

    it('respects showToast option', () => {
      const { handleInfo } = useErrorHandler()

      handleInfo('Info message', { showToast: false })

      expect(mockStore.dispatch).not.toHaveBeenCalledWith('showInfoToast', expect.any(String))
    })
  })

  describe('clearError', () => {
    it('clears error from store', () => {
      const { clearError } = useErrorHandler()

      clearError()

      expect(mockStore.commit).toHaveBeenCalledWith('CLEAR_ERROR')
    })
  })

  describe('clearAllToasts', () => {
    it('clears all toasts from store', () => {
      const { clearAllToasts } = useErrorHandler()

      clearAllToasts()

      expect(mockStore.dispatch).toHaveBeenCalledWith('clearAllToasts')
    })
  })
})
