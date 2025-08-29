/**
 * PurgeCSS Configuration
 * 
 * This configuration ensures that unused CSS is removed from the production build
 * while preserving essential theme and component styles.
 */

module.exports = {
  // Content files to analyze for CSS usage
  content: [
    './src/**/*.vue',
    './src/**/*.js',
    './src/**/*.ts',
    './public/index.html',
    './src/**/*.html'
  ],

  // CSS files to purge
  css: [
    './src/assets/css/**/*.css'
  ],

  // Default extractor for finding CSS classes
  defaultExtractor: content => {
    // Extract classes, IDs, and CSS custom properties
    const classes = content.match(/[\w-/:]+(?<!:)/g) || []
    const customProps = content.match(/--[\w-]+/g) || []
    return [...classes, ...customProps]
  },

  // Safelist - CSS that should never be purged
  safelist: {
    // Standard CSS classes to always keep
    standard: [
      // Theme-related classes
      /^theme-/,
      /^data-theme/,
      'light',
      'dark',
      'auto',
      
      // Accessibility classes
      /^sr-only/,
      /^focus-/,
      /^skip-/,
      
      // State classes
      /^hover:/,
      /^active:/,
      /^disabled:/,
      /^loading/,
      /^error/,
      /^success/,
      /^warning/,
      /^info/,
      
      // Animation and transition classes
      /^transition/,
      /^animation/,
      /^fade/,
      /^slide/,
      
      // Layout utilities
      /^container/,
      /^row/,
      /^col-/,
      /^d-/,
      /^flex-/,
      /^justify-/,
      /^align-/,
      
      // Spacing utilities
      /^m-/,
      /^p-/,
      /^mt-/,
      /^mb-/,
      /^ml-/,
      /^mr-/,
      /^pt-/,
      /^pb-/,
      /^pl-/,
      /^pr-/,
      
      // Text utilities
      /^text-/,
      /^font-/,
      
      // Component states
      /^btn-/,
      /^form-/,
      /^card-/,
      /^modal-/,
      /^nav-/,
      /^table-/,
      
      // Vue.js classes
      /^v-/,
      
      // Router classes
      /^router-/,
      
      // Custom component classes
      /^theme-toggle/,
      /^error-boundary/,
      /^loading-spinner/,
      /^toast/,
      /^progress-bar/,
      /^network-status/,
      
      // Repository-specific classes
      /^repo-/,
      /^file-/,
      /^commit-/,
      /^diff-/,
      /^branch-/,
      
      // User management classes
      /^user-/,
      /^admin-/,
      /^organization-/,
      /^member-/,
      /^role-/,
      /^permission-/,
      
      // Responsive classes
      /^xs:/,
      /^sm:/,
      /^md:/,
      /^lg:/,
      /^xl:/,
      /^2xl:/
    ],

    // Deep selectors - keep nested classes
    deep: [
      // Theme selectors
      /\[data-theme="light"\]/,
      /\[data-theme="dark"\]/,
      /\[data-theme="auto"\]/,
      
      // Pseudo-classes
      /:hover/,
      /:focus/,
      /:active/,
      /:disabled/,
      /:checked/,
      /:invalid/,
      /:valid/,
      
      // Pseudo-elements
      /::before/,
      /::after/,
      /::placeholder/,
      
      // Media query classes
      /@media/,
      
      // Animation keyframes
      /@keyframes/,
      
      // CSS custom property definitions
      /:root/
    ],

    // CSS variables to always keep
    variables: [
      // Color system
      /^--color-/,
      
      // Typography
      /^--font-/,
      /^--line-height-/,
      
      // Spacing
      /^--space-/,
      /^--spacing-/,
      
      // Border radius
      /^--radius-/,
      
      // Shadows
      /^--shadow-/,
      
      // Transitions
      /^--transition-/,
      /^--duration-/,
      /^--ease-/,
      
      // Z-index
      /^--z-index-/,
      
      // Breakpoints
      /^--breakpoint-/,
      
      // Container sizes
      /^--container-/,
      
      // Component-specific variables
      /^--nav-/,
      /^--card-/,
      /^--btn-/,
      /^--input-/,
      /^--modal-/,
      /^--table-/,
      /^--tooltip-/,
      /^--code-/,
      /^--syntax-/,
      
      // Repository variables
      /^--repo-/,
      /^--file-/,
      /^--commit-/,
      /^--diff-/,
      
      // Accessibility variables
      /^--focus-/,
      /^--focus-ring-/
    ],

    // Greedy - keep classes that contain these strings
    greedy: [
      // Vue transition classes
      /enter/,
      /leave/,
      /appear/,
      
      // Loading states
      /loading/,
      /spinner/,
      /skeleton/,
      
      // Error states
      /error/,
      /invalid/,
      /danger/,
      
      // Success states
      /success/,
      /valid/,
      
      // Theme-related
      /theme/,
      /dark/,
      /light/
    ]
  },

  // Files to skip from purging
  skippedContentGlobs: [
    'node_modules/**'
  ],

  // Whitelist patterns (deprecated but kept for compatibility)
  whitelist: [],
  whitelistPatterns: [],
  whitelistPatternsChildren: [],

  // Options
  rejected: false, // Don't log rejected selectors in production
  printRejected: process.env.NODE_ENV === 'development', // Log in development

  // Custom extractors for specific file types
  extractors: [
    {
      extractor: content => {
        // Vue SFC extractor
        const vueClassRegex = /(?:class|:class)=["']([^"']*?)["']/g
        const vueClasses = []
        let match
        
        while ((match = vueClassRegex.exec(content)) !== null) {
          vueClasses.push(...match[1].split(/\s+/))
        }
        
        // Extract v-bind:class object keys
        const vBindRegex = /:class=["']?\{([^}]*)\}["']?/g
        while ((match = vBindRegex.exec(content)) !== null) {
          const objectContent = match[1]
          const keyRegex = /['"]?([^'":\s]+)['"]?\s*:/g
          let keyMatch
          while ((keyMatch = keyRegex.exec(objectContent)) !== null) {
            vueClasses.push(keyMatch[1])
          }
        }
        
        return vueClasses
      },
      extensions: ['vue']
    },
    
    {
      extractor: content => {
        // JavaScript/TypeScript extractor
        const jsClassRegex = /(?:className|class):\s*["']([^"']*?)["']/g
        const jsClasses = []
        let match
        
        while ((match = jsClassRegex.exec(content)) !== null) {
          jsClasses.push(...match[1].split(/\s+/))
        }
        
        // Extract template literal classes
        const templateRegex = /`[^`]*`/g
        while ((match = templateRegex.exec(content)) !== null) {
          const templateContent = match[0]
          const classMatches = templateContent.match(/[\w-]+/g) || []
          jsClasses.push(...classMatches)
        }
        
        return jsClasses
      },
      extensions: ['js', 'ts']
    }
  ],

  // Transform function to modify CSS before purging
  transform: {
    '.css': content => {
      // Preserve CSS custom property fallbacks
      return content.replace(
        /var\((--[\w-]+),\s*([^)]+)\)/g,
        (match, prop, fallback) => {
          // Keep both the variable and its fallback
          return match
        }
      )
    }
  },

  // Keyframes to keep
  keyframes: true,

  // Font faces to keep
  fontFace: true,

  // Variables to keep (CSS custom properties)
  variables: true
}