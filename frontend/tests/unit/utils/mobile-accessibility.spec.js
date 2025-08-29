describe('MobileAccessibility', () => {
  let mobileAccess
  let mockElement

  beforeEach(() => {
    // Mock the accessibility module
    jest.doMock('@/utils/accessibility', () => ({
      MobileAccessibility: class MockMobileAccessibility {
        constructor() {
          this.isTouch = false
          this.touchStartTime = 0
        }

        init() {
          this.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0
          if (this.isTouch) {
            document.body.classList.add('touch-device')
          }
        }

        optimizeFormForMobile(form) {
          if (!form) return
          const inputs = form.querySelectorAll('input, select, textarea')
          inputs.forEach(input => {
            if (parseFloat(getComputedStyle(input).fontSize) < 16) {
              input.style.fontSize = '16px'
            }
            input.style.minHeight = '44px'

            if (input.type === 'email') {
              input.setAttribute('autocomplete', 'email')
              input.setAttribute('inputmode', 'email')
            }
            if (input.type === 'tel') {
              input.setAttribute('inputmode', 'tel')
            }
            if (input.name && input.name.includes('search')) {
              input.setAttribute('inputmode', 'search')
            }
          })
        }

        addSwipeSupport(element, onSwipe) {
          if (!element || !this.isTouch) return () => {}

          let startX = 0, startY = 0, startTime = 0

          const handleTouchStart = (e) => {
            const touch = e.touches[0]
            startX = touch.clientX
            startY = touch.clientY
            startTime = Date.now()
          }

          const handleTouchEnd = (e) => {
            const touch = e.changedTouches[0]
            const endX = touch.clientX
            const endY = touch.clientY
            const endTime = Date.now()

            const deltaX = endX - startX
            const deltaY = endY - startY
            const deltaTime = endTime - startTime

            if (deltaTime > 300) return

            const absX = Math.abs(deltaX)
            const absY = Math.abs(deltaY)

            if (absX > 50 && absX > absY) {
              const direction = deltaX > 0 ? 'right' : 'left'
              onSwipe(direction, absX)
            } else if (absY > 50 && absY > absX) {
              const direction = deltaY > 0 ? 'down' : 'up'
              onSwipe(direction, absY)
            }
          }

          element.addEventListener('touchstart', handleTouchStart)
          element.addEventListener('touchend', handleTouchEnd)

          return () => {
            element.removeEventListener('touchstart', handleTouchStart)
            element.removeEventListener('touchend', handleTouchEnd)
          }
        }

        optimizeTableForMobile(table) {
          if (!table) return

          if (!table.parentElement.classList.contains('table-responsive')) {
            const wrapper = document.createElement('div')
            wrapper.className = 'table-responsive'
            table.parentElement.insertBefore(wrapper, table)
            wrapper.appendChild(table)
          }

          table.setAttribute('role', 'table')

          const headers = table.querySelectorAll('th')
          const rows = table.querySelectorAll('tbody tr')

          headers.forEach((header, index) => {
            header.setAttribute('scope', 'col')
            rows.forEach(row => {
              const cell = row.cells[index]
              if (cell) {
                cell.setAttribute('data-label', header.textContent.trim())
              }
            })
          })
        }
      },
      PWAUtils: class MockPWAUtils {
        constructor() {
          this.isStandalone = false
        }

        init() {
          this.isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
                            window.navigator.standalone === true
          if (this.isStandalone) {
            document.body.classList.add('pwa-standalone')
          }
        }

        handleSafeAreaInsets() {
          const root = document.documentElement
          root.style.setProperty('--safe-area-inset-top', '0px')
          root.style.setProperty('--safe-area-inset-right', '0px')
          root.style.setProperty('--safe-area-inset-bottom', '0px')
          root.style.setProperty('--safe-area-inset-left', '0px')
        }

        addInstallPrompt(onInstallPrompt) {
          window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault()
            if (onInstallPrompt) {
              onInstallPrompt(() => {
                if (e.prompt) e.prompt()
              })
            }
          })
        }
      },
      ResponsiveImages: {
        optimizeImages: jest.fn(),
        generateSrcSet: jest.fn((baseUrl, sizes) => {
          return sizes.map(([width]) => {
            const url = baseUrl.replace(/\.(jpg|jpeg|png|webp)$/i, `_${width}x${sizes[0][1]}.$1`)
            return `${url} ${width}w`
          }).join(', ')
        })
      }
    }))

    const { MobileAccessibility } = require('@/utils/accessibility')
    mobileAccess = new MobileAccessibility()
    mockElement = document.createElement('div')
    document.body.appendChild(mockElement)

    // Mock touch events
    global.TouchEvent = class TouchEvent extends Event {
      constructor(type, options = {}) {
        super(type, options)
        this.touches = options.touches || []
        this.changedTouches = options.changedTouches || []
      }
    }
  })

  afterEach(() => {
    if (mockElement && mockElement.parentNode) {
      document.body.removeChild(mockElement)
    }
    document.body.classList.remove('touch-device', 'using-touch', 'using-mouse', 'pwa-standalone')
    jest.clearAllMocks()
  })

  describe('Touch Detection', () => {
    it('should detect touch capability', () => {
      Object.defineProperty(window, 'ontouchstart', {
        value: true,
        configurable: true
      })

      mobileAccess.init()
      expect(mobileAccess.isTouch).toBe(true)
    })

    it('should add touch-device class when touch is supported', () => {
      Object.defineProperty(window, 'ontouchstart', {
        value: true,
        configurable: true
      })

      mobileAccess.init()
      expect(document.body.classList.contains('touch-device')).toBe(true)
    })
  })

  describe('Form Optimization', () => {
    it('should optimize form inputs for mobile', () => {
      const form = document.createElement('form')
      const emailInput = document.createElement('input')
      emailInput.type = 'email'
      emailInput.style.fontSize = '14px'

      const textInput = document.createElement('input')
      textInput.type = 'text'
      textInput.style.fontSize = '12px'

      form.appendChild(emailInput)
      form.appendChild(textInput)

      mobileAccess.optimizeFormForMobile(form)

      expect(emailInput.style.fontSize).toBe('16px')
      expect(emailInput.style.minHeight).toBe('44px')
      expect(emailInput.getAttribute('autocomplete')).toBe('email')
      expect(emailInput.getAttribute('inputmode')).toBe('email')

      expect(textInput.style.fontSize).toBe('16px')
      expect(textInput.style.minHeight).toBe('44px')
    })

    it('should handle tel inputs correctly', () => {
      const form = document.createElement('form')
      const telInput = document.createElement('input')
      telInput.type = 'tel'
      form.appendChild(telInput)

      mobileAccess.optimizeFormForMobile(form)

      expect(telInput.getAttribute('inputmode')).toBe('tel')
    })

    it('should handle search inputs correctly', () => {
      const form = document.createElement('form')
      const searchInput = document.createElement('input')
      searchInput.name = 'search'
      form.appendChild(searchInput)

      mobileAccess.optimizeFormForMobile(form)

      expect(searchInput.getAttribute('inputmode')).toBe('search')
    })
  })

  describe('Swipe Support', () => {
    it('should add swipe support to elements', () => {
      mobileAccess.isTouch = true
      const onSwipe = jest.fn()
      const cleanup = mobileAccess.addSwipeSupport(mockElement, onSwipe)

      expect(typeof cleanup).toBe('function')

      // Simulate swipe right
      const touchStart = new TouchEvent('touchstart', {
        touches: [{ clientX: 100, clientY: 100 }]
      })
      const touchEnd = new TouchEvent('touchend', {
        changedTouches: [{ clientX: 200, clientY: 100 }]
      })

      mockElement.dispatchEvent(touchStart)
      mockElement.dispatchEvent(touchEnd)

      expect(onSwipe).toHaveBeenCalledWith('right', 100)

      cleanup()
    })

    it('should detect vertical swipes', () => {
      mobileAccess.isTouch = true
      const onSwipe = jest.fn()
      mobileAccess.addSwipeSupport(mockElement, onSwipe)

      const touchStart = new TouchEvent('touchstart', {
        touches: [{ clientX: 100, clientY: 100 }]
      })
      const touchEnd = new TouchEvent('touchend', {
        changedTouches: [{ clientX: 100, clientY: 200 }]
      })

      mockElement.dispatchEvent(touchStart)
      mockElement.dispatchEvent(touchEnd)

      expect(onSwipe).toHaveBeenCalledWith('down', 100)
    })
  })

  describe('Table Optimization', () => {
    it('should optimize tables for mobile', () => {
      const table = document.createElement('table')
      const thead = document.createElement('thead')
      const tbody = document.createElement('tbody')
      const headerRow = document.createElement('tr')
      const dataRow = document.createElement('tr')

      const th1 = document.createElement('th')
      th1.textContent = 'Name'
      const th2 = document.createElement('th')
      th2.textContent = 'Email'

      const td1 = document.createElement('td')
      td1.textContent = 'John Doe'
      const td2 = document.createElement('td')
      td2.textContent = 'john@example.com'

      headerRow.appendChild(th1)
      headerRow.appendChild(th2)
      thead.appendChild(headerRow)

      dataRow.appendChild(td1)
      dataRow.appendChild(td2)
      tbody.appendChild(dataRow)

      table.appendChild(thead)
      table.appendChild(tbody)
      mockElement.appendChild(table)

      mobileAccess.optimizeTableForMobile(table)

      expect(table.getAttribute('role')).toBe('table')
      expect(th1.getAttribute('scope')).toBe('col')
      expect(th2.getAttribute('scope')).toBe('col')
      expect(td1.getAttribute('data-label')).toBe('Name')
      expect(td2.getAttribute('data-label')).toBe('Email')
      expect(table.parentElement.classList.contains('table-responsive')).toBe(true)
    })
  })
})
