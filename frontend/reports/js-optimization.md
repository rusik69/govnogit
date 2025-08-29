# JavaScript Bundle Optimization Report

Generated: 8/25/2025, 1:03:51 PM

## Summary

- **Total Files**: 93
- **Lazy Loaded Files**: 7 (7.5%)
- **Bundle Size**: 3.59MB
- **Unused Exports**: 130
- **Optimization Opportunities**: 14

## Recommendations

### 1. Implement More Lazy Loading

**Priority**: high

**Type**: performance

**Description**: Only 7.5% of files use lazy loading

**Action**: Consider implementing lazy loading for route components and large modules

### 2. Large Bundle Size

**Priority**: high

**Type**: performance

**Description**: Total bundle size is 3.59MB

**Action**: Implement code splitting and remove unused dependencies

### 3. Unused Exports

**Priority**: medium

**Type**: cleanup

**Description**: 130 unused exports found

**Action**: Remove unused exports to improve tree shaking

### 4. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: router/complex.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 5. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: router/index.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 6. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: services/admin.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 7. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: services/auth.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 8. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: services/errorHandler.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 9. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: services/organization.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 10. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: services/repository.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 11. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: services/routerErrorHandler.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 12. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: services/theme.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 13. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: store/complex.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 14. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: store/index.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 15. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: store/modules/theme.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 16. Consider using named exports for better tree shaking

**Priority**: medium

**Type**: optimization

**Description**: utils/api-test.js: Consider using named exports for better tree shaking

**Action**: Consider using named exports for better tree shaking

### 17. Remove unused dependencies to reduce bundle size

**Priority**: medium

**Type**: optimization

**Description**: undefined: Remove unused dependencies to reduce bundle size

**Action**: Remove unused dependencies to reduce bundle size

## Largest Files

| File | Size (KB) |
|------|----------|
| `views/Repositories.vue` | 34.46 |
| `components/user/UserSettings.vue` | 29.11 |
| `views/OrganizationOverview.vue` | 26.88 |
| `views/SystemSettings.vue` | 26.87 |
| `views/UserManagement.vue` | 26.14 |
| `components/repository/RepositoryForm.vue` | 24.63 |
| `components/organization/OrganizationRepositories.vue` | 23.92 |
| `components/organization/MemberManagement.vue` | 23.63 |
| `views/Organizations.vue` | 21.54 |
| `components/repository/FileViewer.vue` | 20.48 |

## Unused Exports

- `composables/useApiRequest.js`: useApiRequest (named)
- `composables/useApiRequest.js`: useApiGet (named)
- `composables/useApiRequest.js`: useApiPost (named)
- `composables/useApiRequest.js`: useApiPut (named)
- `composables/useApiRequest.js`: useApiDelete (named)
- `composables/useLoading.js`: useLoading (named)
- `composables/useLoading.js`: useGlobalLoading (named)
- `composables/useLoading.js`: createLoadingState (named)
- `composables/useTheme-lazy.js`: useThemeLazy (named)
- `composables/useTheme-lazy.js`: useThemeLight (named)
- `composables/useTheme.js`: useGlobalTheme (named)
- `composables/useTheme.js`: useThemeState (named)
- `composables/useTheme.js`: useThemeToggle (named)
- `router/lazy-routes.js`: lazyRoutes (named)
- `router/lazy-routes.js`: RoutePreloader (named)
- `router/lazy-routes.js`: RouteSplittingManager (named)
- `router/lazy-routes.js`: routePreloader (named)
- `router/lazy-routes.js`: routeSplittingManager (named)
- `router/lazy-routes.js`: createLazyRoute (named)
- `services/api.js`: clearRequestQueue (named)

