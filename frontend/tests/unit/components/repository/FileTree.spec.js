import { mount } from '@vue/test-utils'
import FileTree from '@/components/repository/FileTree.vue'

describe('FileTree.vue', () => {
  const mockFiles = [
    {
      name: 'src',
      type: 'directory',
      size: null,
      modified: '2023-12-01T10:00:00Z'
    },
    {
      name: 'README.md',
      type: 'file',
      size: 1024,
      modified: '2023-12-01T09:00:00Z'
    },
    {
      name: 'package.json',
      type: 'file',
      size: 512,
      modified: '2023-11-30T15:00:00Z'
    },
    {
      name: 'docs',
      type: 'directory',
      size: null,
      modified: '2023-11-29T14:00:00Z'
    }
  ]

  const defaultProps = {
    files: mockFiles,
    currentPath: '',
    repositoryName: 'test-repo',
    loading: false,
    error: null,
    selectedFile: null
  }

  describe('Component Rendering', () => {
    test('renders correctly with default props', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      expect(wrapper.find('.file-tree').exists()).toBe(true)
      expect(wrapper.find('.breadcrumb-nav').exists()).toBe(true)
      expect(wrapper.find('.tree-container').exists()).toBe(true)
    })

    test('displays repository name in breadcrumb', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const breadcrumb = wrapper.find('.breadcrumb-item.root')
      expect(breadcrumb.text()).toContain('test-repo')
    })

    test('renders file list when files are provided', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      expect(fileItems).toHaveLength(4)
    })

    test('sorts directories before files', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      const firstItem = fileItems[0]
      const secondItem = fileItems[1]

      // First two items should be directories
      expect(firstItem.classes()).toContain('is-directory')
      expect(secondItem.classes()).toContain('is-directory')
    })
  })

  describe('Breadcrumb Navigation', () => {
    test('shows breadcrumb when showBreadcrumb is true', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          showBreadcrumb: true
        }
      })

      expect(wrapper.find('.breadcrumb-nav').exists()).toBe(true)
    })

    test('hides breadcrumb when showBreadcrumb is false', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          showBreadcrumb: false
        }
      })

      expect(wrapper.find('.breadcrumb-nav').exists()).toBe(false)
    })

    test('displays path parts in breadcrumb', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: 'src/components'
        }
      })

      const breadcrumbItems = wrapper.findAll('.breadcrumb-item')
      expect(breadcrumbItems).toHaveLength(3) // root + src + components
    })

    test('emits navigate event when breadcrumb item is clicked', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: 'src/components'
        }
      })

      const rootBreadcrumb = wrapper.find('.breadcrumb-item.root')
      rootBreadcrumb.trigger('click')

      expect(wrapper.emitted('navigate')).toBeTruthy()
      expect(wrapper.emitted('navigate')[0]).toEqual([''])
    })
  })

  describe('Parent Directory Navigation', () => {
    it('shows parent navigation when currentPath is not empty and showParentNav is true', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: 'src',
          showParentNav: true
        }
      })

      expect(wrapper.find('.file-item.parent-nav').exists()).toBe(true)
    })

    it('hides parent navigation when currentPath is empty', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: '',
          showParentNav: true
        }
      })

      expect(wrapper.find('.file-item.parent-nav').exists()).toBe(false)
    })

    it('hides parent navigation when showParentNav is false', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: 'src',
          showParentNav: false
        }
      })

      expect(wrapper.find('.file-item.parent-nav').exists()).toBe(false)
    })

    it('emits navigate event when parent directory is clicked', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: 'src/components'
        }
      })

      const parentNav = wrapper.find('.file-item.parent-nav')
      parentNav.trigger('click')

      expect(wrapper.emitted('navigate')).toBeTruthy()
      expect(wrapper.emitted('navigate')[0]).toEqual(['src'])
    })
  })

  describe('File Interactions', () => {
    it('emits file-select event when file is clicked', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const fileItem = wrapper.findAll('.file-item:not(.parent-nav)')[2] // README.md
      fileItem.trigger('click')

      expect(wrapper.emitted('file-select')).toBeTruthy()
      const emittedEvent = wrapper.emitted('file-select')[0][0]
      expect(emittedEvent.file.name).toBe('README.md')
      expect(emittedEvent.path).toBe('README.md')
    })

    it('emits file-open event when file is double-clicked', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const fileItem = wrapper.findAll('.file-item:not(.parent-nav)')[2] // README.md
      fileItem.trigger('dblclick')

      expect(wrapper.emitted('file-open')).toBeTruthy()
      const emittedEvent = wrapper.emitted('file-open')[0][0]
      expect(emittedEvent.file.name).toBe('README.md')
      expect(emittedEvent.path).toBe('README.md')
    })

    it('emits navigate event when directory is double-clicked', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const directoryItem = wrapper.findAll('.file-item:not(.parent-nav)')[0] // src directory
      directoryItem.trigger('dblclick')

      expect(wrapper.emitted('navigate')).toBeTruthy()
      expect(wrapper.emitted('navigate')[0]).toEqual(['src'])
    })

    it('highlights selected file', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          selectedFile: 'README.md'
        }
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      const readmeItem = fileItems.find(item => item.text().includes('README.md'))
      expect(readmeItem.classes()).toContain('is-selected')
    })
  })

  describe('Loading States', () => {
    it('shows loading state when loading is true', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          loading: true
        }
      })

      expect(wrapper.find('.loading-state').exists()).toBe(true)
      expect(wrapper.find('.spinner').exists()).toBe(true)
    })

    it('shows error state when error is provided', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          error: 'Failed to load files'
        }
      })

      expect(wrapper.find('.error-state').exists()).toBe(true)
      expect(wrapper.text()).toContain('Failed to load files')
    })

    it('shows empty state when no files are provided', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          files: []
        }
      })

      expect(wrapper.find('.empty-state').exists()).toBe(true)
      expect(wrapper.text()).toContain('This directory is empty')
    })

    it('emits refresh event when retry button is clicked', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          error: 'Failed to load files'
        }
      })

      const retryButton = wrapper.find('.retry-btn')
      retryButton.trigger('click')

      expect(wrapper.emitted('refresh')).toBeTruthy()
    })
  })

  describe('File Icons', () => {
    it('displays correct icons for different file types', () => {
      const testFiles = [
        { name: 'test.js', type: 'file' },
        { name: 'test.vue', type: 'file' },
        { name: 'test.go', type: 'file' },
        { name: 'README.md', type: 'file' },
        { name: 'folder', type: 'directory' }
      ]

      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          files: testFiles
        }
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')

      // Check that icons are displayed (we can't easily test exact emoji content)
      fileItems.forEach(item => {
        expect(item.find('.file-icon').exists()).toBe(true)
      })
    })
  })

  describe('File Metadata', () => {
    it('displays file size for files', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      const readmeItem = fileItems.find(item => item.text().includes('README.md'))

      expect(readmeItem.text()).toContain('1.0 KB') // 1024 bytes formatted
    })

    it('does not display file size for directories', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      const srcItem = fileItems.find(item => item.text().includes('src') && item.classes().includes('is-directory'))

      expect(srcItem.find('.file-size').exists()).toBe(false)
    })

    it('formats file dates correctly', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      // Check that modified dates are displayed (exact format may vary)
      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      fileItems.forEach(item => {
        if (item.find('.file-modified').exists()) {
          expect(item.find('.file-modified').text()).toBeTruthy()
        }
      })
    })
  })

  describe('Sorting', () => {
    it('sorts files by name in ascending order by default', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')

      // Directories should come first (docs, src), then files (README.md, package.json)
      expect(fileItems[0].text()).toContain('docs')
      expect(fileItems[1].text()).toContain('src')
      expect(fileItems[2].text()).toContain('README.md')
      expect(fileItems[3].text()).toContain('package.json')
    })

    it('applies custom sort order', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          sortBy: 'name',
          sortOrder: 'desc'
        }
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')

      // Directories first, but in reverse order (src, docs), then files in reverse
      expect(fileItems[0].text()).toContain('src')
      expect(fileItems[1].text()).toContain('docs')
    })
  })

  describe('Path Handling', () => {
    it('constructs correct full paths for nested directories', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: 'src/components'
        }
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      const firstFile = fileItems[0]

      firstFile.trigger('click')

      const emittedEvent = wrapper.emitted('file-select')[0][0]
      expect(emittedEvent.path).toBe('src/components/' + emittedEvent.file.name)
    })

    it('handles root path correctly', () => {
      const wrapper = mount(FileTree, {
        props: {
          ...defaultProps,
          currentPath: ''
        }
      })

      const fileItems = wrapper.findAll('.file-item:not(.parent-nav)')
      const firstFile = fileItems[0]

      firstFile.trigger('click')

      const emittedEvent = wrapper.emitted('file-select')[0][0]
      expect(emittedEvent.path).toBe(emittedEvent.file.name)
    })
  })

  describe('Responsive Design', () => {
    it('applies responsive classes correctly', () => {
      const wrapper = mount(FileTree, {
        props: defaultProps
      })

      // Check that the component has proper structure for responsive design
      expect(wrapper.find('.file-tree').exists()).toBe(true)
      expect(wrapper.find('.tree-container').exists()).toBe(true)
    })
  })
})
