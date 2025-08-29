import { useLoading, useGlobalLoading, createLoadingState } from '@/composables/useLoading'

describe('useLoading', () => {
  let loading

  beforeEach(() => {
    loading = useLoading()
  })

  describe('basic loading state', () => {
    it('initializes with default state', () => {
      expect(loading.isLoading.value).toBe(false)
      expect(loading.loadingMessage.value).toBe('')
      expect(loading.loadingProgress.value).toBe(0)
    })

    it('initializes with custom initial state', () => {
      const customLoading = useLoading(true)
      expect(customLoading.isLoading.value).toBe(true)
    })

    it('sets loading state', () => {
      loading.setLoading(true, 'Loading data...')

      expect(loading.isLoading.value).toBe(true)
      expect(loading.loadingMessage.value).toBe('Loading data...')
    })

    it('starts loading', () => {
      loading.startLoading('Processing...')

      expect(loading.isLoading.value).toBe(true)
      expect(loading.loadingMessage.value).toBe('Processing...')
    })

    it('stops loading', () => {
      loading.startLoading('Loading...')
      loading.stopLoading()

      expect(loading.isLoading.value).toBe(false)
      expect(loading.loadingMessage.value).toBe('')
    })

    it('sets progress', () => {
      loading.setProgress(75, 'Uploading...')

      expect(loading.loadingProgress.value).toBe(75)
      expect(loading.loadingMessage.value).toBe('Uploading...')
    })

    it('clamps progress between 0 and 100', () => {
      loading.setProgress(-10)
      expect(loading.loadingProgress.value).toBe(0)

      loading.setProgress(150)
      expect(loading.loadingProgress.value).toBe(100)
    })

    it('resets progress when stopping loading', () => {
      loading.setProgress(50)
      loading.setLoading(false)

      expect(loading.loadingProgress.value).toBe(0)
    })
  })

  describe('withLoading helper', () => {
    it('wraps async function with loading state', async () => {
      const asyncFn = jest.fn().mockResolvedValue('result')

      expect(loading.isLoading.value).toBe(false)

      const promise = loading.withLoading(asyncFn, 'Processing...')

      expect(loading.isLoading.value).toBe(true)
      expect(loading.loadingMessage.value).toBe('Processing...')

      const result = await promise

      expect(result).toBe('result')
      expect(loading.isLoading.value).toBe(false)
      expect(asyncFn).toHaveBeenCalled()
    })

    it('stops loading even if async function throws', async () => {
      const asyncFn = jest.fn().mockRejectedValue(new Error('Test error'))

      try {
        await loading.withLoading(asyncFn)
      } catch (error) {
        expect(error.message).toBe('Test error')
      }

      expect(loading.isLoading.value).toBe(false)
    })
  })

  describe('named loading states', () => {
    it('manages named loading states', () => {
      loading.setNamedLoading('upload', true, 'Uploading file...')

      expect(loading.isNamedLoading('upload')).toBe(true)
      expect(loading.getNamedLoadingMessage('upload')).toBe('Uploading file...')
      expect(loading.hasAnyLoading.value).toBe(true)
    })

    it('removes named loading state', () => {
      loading.setNamedLoading('upload', true, 'Uploading...')
      loading.setNamedLoading('upload', false)

      expect(loading.isNamedLoading('upload')).toBe(false)
      expect(loading.hasAnyLoading.value).toBe(false)
    })

    it('handles multiple named loading states', () => {
      loading.setNamedLoading('upload', true, 'Uploading...')
      loading.setNamedLoading('download', true, 'Downloading...')

      expect(loading.isNamedLoading('upload')).toBe(true)
      expect(loading.isNamedLoading('download')).toBe(true)
      expect(loading.hasAnyLoading.value).toBe(true)

      const messages = loading.getAllLoadingMessages.value
      expect(messages).toContain('Uploading...')
      expect(messages).toContain('Downloading...')
    })

    it('wraps async function with named loading', async () => {
      const asyncFn = jest.fn().mockResolvedValue('result')

      const promise = loading.withNamedLoading('test', asyncFn, 'Testing...')

      expect(loading.isNamedLoading('test')).toBe(true)
      expect(loading.getNamedLoadingMessage('test')).toBe('Testing...')

      const result = await promise

      expect(result).toBe('result')
      expect(loading.isNamedLoading('test')).toBe(false)
    })
  })

  describe('computed properties', () => {
    it('hasAnyLoading detects any loading state', () => {
      expect(loading.hasAnyLoading.value).toBe(false)

      loading.startLoading()
      expect(loading.hasAnyLoading.value).toBe(true)

      loading.stopLoading()
      loading.setNamedLoading('test', true)
      expect(loading.hasAnyLoading.value).toBe(true)
    })

    it('getAllLoadingMessages collects all messages', () => {
      loading.startLoading('Main loading...')
      loading.setNamedLoading('upload', true, 'Uploading...')
      loading.setNamedLoading('download', true, 'Downloading...')

      const messages = loading.getAllLoadingMessages.value
      expect(messages).toHaveLength(3)
      expect(messages).toContain('Main loading...')
      expect(messages).toContain('Uploading...')
      expect(messages).toContain('Downloading...')
    })
  })

  describe('clearAllLoading', () => {
    it('clears all loading states', () => {
      loading.startLoading('Loading...')
      loading.setProgress(50)
      loading.setNamedLoading('test', true, 'Testing...')

      loading.clearAllLoading()

      expect(loading.isLoading.value).toBe(false)
      expect(loading.loadingMessage.value).toBe('')
      expect(loading.loadingProgress.value).toBe(0)
      expect(loading.isNamedLoading('test')).toBe(false)
      expect(loading.hasAnyLoading.value).toBe(false)
    })
  })
})

describe('useGlobalLoading', () => {
  it('returns the same instance', () => {
    const global1 = useGlobalLoading()
    const global2 = useGlobalLoading()

    expect(global1).toBe(global2)
  })

  it('maintains state across calls', () => {
    const global1 = useGlobalLoading()
    global1.startLoading('Global loading...')

    const global2 = useGlobalLoading()
    expect(global2.isLoading.value).toBe(true)
    expect(global2.loadingMessage.value).toBe('Global loading...')
  })
})

describe('createLoadingState', () => {
  let loadingState

  beforeEach(() => {
    jest.useFakeTimers()
    loadingState = createLoadingState('test', { timeout: 5000 })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('creates loading state with timeout', () => {
    loadingState.startWithTimeout('Loading with timeout...')

    expect(loadingState.isLoading.value).toBe(true)
    expect(loadingState.loadingMessage.value).toBe('Loading with timeout...')
  })

  it('times out after specified duration', () => {
    const consoleSpy = jest.spyOn(console, 'warn').mockImplementation()

    loadingState.startWithTimeout('Loading...')

    jest.advanceTimersByTime(5000)

    expect(loadingState.isLoading.value).toBe(false)
    expect(consoleSpy).toHaveBeenCalledWith('Loading state "test" timed out after 5000ms')

    consoleSpy.mockRestore()
  })

  it('can be stopped manually', () => {
    loadingState.startWithTimeout('Loading...')
    loadingState.stop()

    expect(loadingState.isLoading.value).toBe(false)

    // Advance time to ensure timeout doesn't fire
    jest.advanceTimersByTime(5000)
    expect(loadingState.isLoading.value).toBe(false)
  })

  it('creates loading state without timeout', () => {
    const noTimeoutState = createLoadingState('no-timeout', { timeout: 0 })

    noTimeoutState.startWithTimeout('Loading...')

    jest.advanceTimersByTime(10000)

    expect(noTimeoutState.isLoading.value).toBe(true)
  })
})
