# Project Structure Updates

This document summarizes the changes made to align the slack-mcp-node project with the reference project structure from tax_growth-insights-domain-service.

## Changes Made

### 1. Package.json - Enhanced Scripts

Added comprehensive build and development scripts:

- `build`: Full build with linting and compilation
- `clean`: Remove dist directory
- `clean:all`: Remove dist and node_modules
- `compile`: TypeScript compilation
- `compile:watch`: Watch mode compilation
- `fixit`: Auto-fix linting and formatting
- `lint`: Run prettier check and eslint
- `lint:fix`: Auto-fix eslint issues
- `prettier`: Format all files
- `prettier:check`: Check formatting
- `prettier:write`: Format and save
- `start:dev`: Build and start

### 2. Code Quality Tools

#### Prettier Configuration (`.prettierrc`)

```json
{
  "printWidth": 100,
  "semi": false,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "all",
  "endOfLine": "lf"
}
```

#### ESLint Configuration (`.eslintrc.cjs`)

- Comprehensive TypeScript linting rules
- Import ordering with alphabetic sorting
- Naming conventions for variables, types, and properties
- Prettier integration

#### Prettier Ignore (`.prettierignore`)

Excludes: package.json, package-lock.json, dist/_, coverage/, node_modules/_, .env

### 3. Folder Structure Reorganization

#### Before:

```
src/
  - index.ts
  - slackApi.ts
```

#### After:

```
src/
  - main/
    - index.ts       # Main server entry point
    - slackApi.ts    # Slack API client
  - types/
    - index.ts       # Type exports
    - slack.ts       # Slack-related types
  - utils/
    - index.ts       # Utility exports
    - logger.ts      # Logging utility
    - urlParser.ts   # URL parsing utility
```

### 4. Code Improvements

#### Extracted Types

All TypeScript interfaces and types moved to `src/types/slack.ts`:

- MessageData
- ChannelMessagesResponse
- UserData
- SearchResult
- And more...

#### Extracted Utilities

- **Logger**: Centralized logging utility with structured log levels
- **URL Parser**: Extracted Slack URL parsing logic into reusable utility

#### Better Imports

All imports now follow the import order convention:

1. External dependencies (grouped)
2. Internal imports from parent directories
3. Internal imports from current directory

### 5. Build Configuration

#### TypeScript Config Updates

Added:

- `pretty`: true
- `noUnusedLocals`: true
- `removeComments`: true

#### Package.json Updates

- Main entry point: `dist/main/index.js`
- Added dev dependencies: eslint, prettier, rimraf, and related plugins

### 6. Development Workflow

#### Common Commands:

```bash
# Install dependencies
npm install

# Development mode
npm run dev
npm run watch

# Build
npm run build

# Clean
npm run clean

# Fix code style
npm run fixit

# Format code
npm run prettier:write

# Lint
npm run lint
```

## Benefits

1. **Better Code Organization**: Clear separation of concerns with main/, types/, and utils/ folders
2. **Code Quality**: Automated linting and formatting ensure consistent code style
3. **Type Safety**: Centralized type definitions improve maintainability
4. **Reusability**: Extracted utilities can be easily reused
5. **Developer Experience**: Enhanced scripts make development workflows smoother
6. **Maintainability**: Clearer structure makes onboarding and maintenance easier

## Migration Notes

- Old `src/index.ts` → `src/main/index.ts`
- Old `src/slackApi.ts` → `src/main/slackApi.ts` (with extracted types and utils)
- All types extracted to `src/types/slack.ts`
- URL parsing logic moved to `src/utils/urlParser.ts`
- Logging logic centralized in `src/utils/logger.ts`
