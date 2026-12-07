<!-- USER-FACING ONLY: this changelog is for end users. Do not list internal or technical changes (refactors, dependency bumps, CI, dev tooling) that users cannot see or feel. -->

# Changelog

## v0.2.0 (2026-12-07)

### ✨ Features

- **TokenDance Integration** - Connect your TokenDance account via OAuth with built-in wallet balance viewing and top-up support
- **Expanded AI Providers** - Added a full provider selector with support for a much wider catalog of AI providers and models
- **AI Summary Support** - Added AI summary options in project configuration with localization across English, Chinese, Japanese, Korean, Spanish, and German, and preserved summary page state when switching views
- **Output Language Options** - Added Auto language detection and Traditional Chinese (繁體中文) to output language settings
- **Windows ARM64 Support** - Added native Windows ARM64 installer builds

### 🔧 Improvements

- **Mind Map Engine Upgrade** - Upgraded the mind map renderer to Mind Elixir v6 for smoother performance and rendering
- **Desktop Integration & UI Polish** - Updated the page title to "Ebook To Mindmap", kept the default model selection consistent across screens, and improved "Open in Mind Elixir Desktop" compatibility
- **Japanese Documentation** - Added a Japanese README

### 🐞 Bug Fixes

- **Dropdown Scrolling** - Fixed scroll lock issues in searchable dropdown menus
- **Dialog Layout** - Improved dialog scrolling so long content stays accessible
- **Mind Map Loading State** - Removed a redundant loading indicator on the mind map view
- **Keyboard Shortcuts** - Prevented the `Ctrl+G` shortcut from firing outside the home view
