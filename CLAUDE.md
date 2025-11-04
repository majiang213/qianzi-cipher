# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Development
- `pnpm dev` - Start development server
- `pnpm build` - Build for production (runs type checking then builds)
- `pnpm preview` - Preview production build locally
- `pnpm type-check` - Run TypeScript type checking with vue-tsc
- `pnpm lint` - Run ESLint on JS/TS/Vue files
- `pnpm lint:fix` - Run ESLint with auto-fix
- `pnpm generate-vue-routes` - Auto-generate Vue Router routes from file structure

### Package Manager
This project uses `pnpm` as the package manager. Always use `pnpm` commands instead of `npm`.

## Architecture

### Core Concept
This is "千字密语" (Qianzi Cipher) - an end-to-end encrypted chat tool that converts text into Chinese characters using a custom encoding scheme. The encryption uses ChaCha20 algorithm with ECDH key exchange and digital signatures.

### Key Components

#### Cryptographic Services
- `SecureChatService.ts` - Main encryption service using libsodium for Ed25519 signing and X25519 key exchange
- `QianziCodec.ts` - Qianzi Wen (Thousand Character Classic) based encoding that maps bytes to Chinese characters using a 256-character dictionary
- `TextCompressService.ts` - Handles compression before encryption for efficiency

#### Frontend Architecture
- **Vue 3** with **TypeScript** and **Vite**
- **Service-based** state management (services in `src/services/`)
- **Vue Router** with auto-generated routes
- **Naive UI** component library
- Responsive design with separate PC/Phone components

#### Route Generation
- Uses custom script `scripts/generate-routes.ts` to auto-generate routes from file structure
- Routes are based on `Index.vue` files in `src/views/` directories
- Can be enhanced with `src/router/options.ts` for additional route properties
- Router uses base path `/qianzi/` for deployment

#### File Structure Patterns
- Views follow pattern: `src/views/{section}/Index.vue` for main entry points
- Responsive components: `{Component}PC.vue` and `{Component}Phone.vue`
- Common components in `src/components/common/`
- Services in `src/services/` (contactService, electronService, etc.)
- Utilities in `src/utils/`
- Database layer in `src/services/db/` (SQLite storage with encryption)

### Deployment
- CI/CD via GitHub Actions on tag push (`v*`)
- Builds to `dist/` directory
- Configured for deployment at `/qianzi/` base path
- Auto-releases with webhook deployment

### Development Notes
- Project is fully client-side - all crypto operations happen in browser
- Uses WebAssembly for libsodium cryptographic operations
- Supports offline use after initial load
- All text encoding/decoding is deterministic and reversible
