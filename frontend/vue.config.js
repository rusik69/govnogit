const { defineConfig } = require('@vue/cli-service')
const path = require('path')

module.exports = defineConfig({
  transpileDependencies: true,
  devServer: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: 'all',
    proxy: {
      '/api': {
        target: process.env.VUE_APP_API_BASE_URL || 'http://localhost:8080',
        changeOrigin: true,
        secure: false,
        logLevel: 'debug'
      },
      '/auth': {
        target: process.env.VUE_APP_API_BASE_URL || 'http://localhost:8080',
        changeOrigin: true,
        secure: false,
        logLevel: 'debug'
      }
    }
  },
  configureWebpack: {
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src')
      }
    },
    optimization: {
      splitChunks: {
        chunks: 'all',
        minSize: 20000,
        maxSize: 250000,
        cacheGroups: {
          // Vendor libraries
          vendor: {
            name: 'vendor',
            test: /[\\/]node_modules[\\/]/,
            chunks: 'all',
            priority: 30,
            reuseExistingChunk: true
          },
          
          // Vue and core libraries
          vue: {
            name: 'vue',
            test: /[\\/]node_modules[\\/](vue|vue-router|vuex)[\\/]/,
            chunks: 'all',
            priority: 40,
            reuseExistingChunk: true
          },
          
          // Theme-related JavaScript
          themeJS: {
            name: 'theme-js',
            test: /[\\/](services|composables)[\\/].*theme.*\.js$/,
            chunks: 'all',
            enforce: true,
            priority: 25,
            minChunks: 1
          },
          
          // Theme-related CSS
          themeStyles: {
            name: 'theme-styles',
            test: /[\\/]assets[\\/]css[\\/]themes[\\/]/,
            chunks: 'all',
            enforce: true,
            priority: 20
          },
          
          // Component CSS
          componentStyles: {
            name: 'component-styles',
            test: /[\\/]assets[\\/]css[\\/]components[\\/]/,
            chunks: 'all',
            enforce: true,
            priority: 15
          },
          
          // Common utilities
          utils: {
            name: 'utils',
            test: /[\\/]src[\\/]utils[\\/]/,
            chunks: 'all',
            priority: 10,
            minChunks: 2,
            reuseExistingChunk: true
          },
          
          // Services
          services: {
            name: 'services',
            test: /[\\/]src[\\/]services[\\/]/,
            chunks: 'all',
            priority: 10,
            minChunks: 2,
            reuseExistingChunk: true
          },
          
          // Composables
          composables: {
            name: 'composables',
            test: /[\\/]src[\\/]composables[\\/]/,
            chunks: 'all',
            priority: 10,
            minChunks: 2,
            reuseExistingChunk: true
          },
          
          // Common components
          components: {
            name: 'components',
            test: /[\\/]src[\\/]components[\\/]common[\\/]/,
            chunks: 'all',
            priority: 8,
            minChunks: 2,
            reuseExistingChunk: true
          },
          
          // Default group for other shared modules
          default: {
            minChunks: 2,
            priority: 5,
            reuseExistingChunk: true
          }
        }
      },
      
      // Runtime chunk optimization
      runtimeChunk: {
        name: 'runtime'
      },
      
      // Module concatenation for better tree shaking
      concatenateModules: true,
      
      // Minimize bundle size
      minimize: process.env.NODE_ENV === 'production',
      
      // Provide better names for chunks in development
      ...(process.env.NODE_ENV === 'development' && {
        chunkIds: 'named',
        moduleIds: 'named'
      })
    },
    
    // Performance hints
    performance: {
      hints: process.env.NODE_ENV === 'production' ? 'warning' : false,
      maxEntrypointSize: 300000, // 300KB
      maxAssetSize: 250000, // 250KB
      assetFilter: (assetFilename) => {
        // Only check JS and CSS files
        return /\.(js|css)$/.test(assetFilename)
      }
    }
  },
  css: {
    extract: process.env.NODE_ENV === 'production' ? {
      // Optimize CSS extraction for production
      ignoreOrder: false,
      filename: 'css/[name].[contenthash:8].css',
      chunkFilename: 'css/[name].[contenthash:8].css'
    } : false,
    loaderOptions: {
      css: {
        // Enable CSS source maps in development
        sourceMap: process.env.NODE_ENV !== 'production'
      },
      postcss: {
        postcssOptions: {
          plugins: (() => {
            const plugins = [
              // Autoprefixer for vendor prefixes
              require('autoprefixer')
            ]
            
            // Add production-only plugins
            if (process.env.NODE_ENV === 'production') {
              // Try to add PurgeCSS
              try {
                plugins.push(require('@fullhuman/postcss-purgecss')({
                  content: [
                    './src/**/*.vue',
                    './src/**/*.js',
                    './src/**/*.ts',
                    './public/index.html'
                  ],
                  defaultExtractor: content => content.match(/[\w-/:]+(?<!:)/g) || [],
                  safelist: {
                    // Always keep these classes
                    standard: [
                      /^theme-/,
                      /^data-theme/,
                      /^sr-only/,
                      /^focus-/,
                      /^hover:/,
                      /^active:/,
                      /^disabled:/,
                      /^loading/,
                      /^error/,
                      /^success/,
                      /^warning/,
                      /^info/
                    ],
                    // Keep classes that match these patterns
                    deep: [
                      /theme$/,
                      /dark$/,
                      /light$/,
                      /auto$/,
                      /transition/,
                      /animation/
                    ],
                    // Keep these CSS variables
                    variables: [
                      /^--color-/,
                      /^--font-/,
                      /^--space-/,
                      /^--radius-/,
                      /^--shadow-/,
                      /^--transition-/,
                      /^--z-index-/
                    ]
                  },
                  // Skip these files from purging
                  rejected: false,
                  printRejected: false
                }))
              } catch (error) {
                console.warn('PurgeCSS not available, skipping CSS purging')
              }
              
              // Try to add postcss-custom-properties
              try {
                plugins.push(require('postcss-custom-properties')({
                  preserve: true,
                  importFrom: [
                    './src/assets/css/themes/variables.css'
                  ]
                }))
              } catch (error) {
                console.warn('postcss-custom-properties not available')
              }
              
              // Try to add postcss-combine-media-query
              try {
                plugins.push(require('postcss-combine-media-query'))
              } catch (error) {
                console.warn('postcss-combine-media-query not available')
              }
              
              // Try to add cssnano
              try {
                plugins.push(require('cssnano')({
                  preset: ['default', {
                    discardComments: {
                      removeAll: true
                    },
                    normalizeWhitespace: true,
                    colormin: true,
                    convertValues: true,
                    discardDuplicates: true,
                    discardEmpty: true,
                    mergeIdents: false,
                    mergeRules: true,
                    minifyFontValues: true,
                    minifyGradients: true,
                    minifyParams: true,
                    minifySelectors: true,
                    normalizeCharset: true,
                    normalizeDisplayValues: true,
                    normalizePositions: true,
                    normalizeRepeatStyle: true,
                    normalizeString: true,
                    normalizeTimingFunctions: true,
                    normalizeUnicode: true,
                    normalizeUrl: true,
                    orderedValues: true,
                    reduceIdents: false,
                    reduceInitial: true,
                    reduceTransforms: true,
                    svgo: true,
                    uniqueSelectors: true
                  }]
                }))
              } catch (error) {
                console.warn('cssnano not available')
              }
            }
            
            return plugins
          })()
        }
      }
    }
  },
  chainWebpack: config => {
    // Optimize CSS loading
    if (process.env.NODE_ENV === 'production') {
      // Only configure preload if it exists
      if (config.plugins.has('preload')) {
        config.plugin('preload').tap(options => {
          options[0] = {
            ...options[0],
            include: 'allChunks',
            fileBlacklist: [/\.map$/, /hot-update\.js$/]
          }
          return options
        })
      }

      // Only configure prefetch if it exists
      if (config.plugins.has('prefetch')) {
        config.plugin('prefetch').tap(options => {
          options[0].fileBlacklist = options[0].fileBlacklist || []
          options[0].fileBlacklist.push(/\.map$/, /hot-update\.js$/)
          return options
        })
      }
    }

    // Optimize images that might be referenced in CSS
    config.module
      .rule('images')
      .test(/\.(png|jpe?g|gif|webp|svg)(\?.*)?$/)
      .use('url-loader')
      .loader('url-loader')
      .options({
        limit: 4096,
        fallback: {
          loader: 'file-loader',
          options: {
            name: 'img/[name].[hash:8].[ext]'
          }
        }
      })
  }
})