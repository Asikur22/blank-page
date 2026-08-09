# Blank Page

A minimalist, distraction-free writing application designed for focus and simplicity. "Blank Page" provides a clean interface with essential tools for writers, storing everything locally in your browser for maximum privacy.

## Features

- **Distraction-Free Writing**: A clean, white (or dark) interface that lets you focus on your words.
- **Multi-Page Support**: Create, manage, and switch between multiple documents via a collapsible sidebar.
- **Auto-Save**: specialized local storage implementation ensures your work is saved instantly to your browser.
- **Dark/Light Mode**: Toggle between themes to suit your lighting conditions.
- **Rich Export Options**: Export your documents as `.txt` (Plain Text), `.jpg` (Image), or `.pdf` (Portable Document Format).
- **Customization**:
    - **Width Control**: Toggle between Standard, Wide, and Full-width layouts.
    - **Full Screen**: Enter immersive full-screen mode.
    - **Word Counter**: Track your progress with a toggleable word count.
- **Privacy First**: No servers, no accounts. All data is stored in your browser's Local Storage.

## Tech Stack

- **Framework**: React 19 + Vite
- **Styling**: Tailwind CSS v4
- **State Management**: Zustand (with Persist middleware)
- **Icons**: Lucide React
- **Exporting**: html-to-image, jsPDF
- **Utilities**: clsx, nanoid

## Getting Started

### Prerequisites

- Node.js (Latest LTS recommended)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd blank-page
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   ```

## Docker Support

This project includes a multi-stage Dockerfile for easy containerized deployment using Nginx.

### Building the Image

```bash
docker build -t blank-page .
```

### Running the Container

```bash
docker run -d --name blank-page -p 8990:80 blank-page
```

Or with Compose:

```bash
docker compose up -d --build --force-recreate
```

Access the app at `http://localhost:8990`.

## License

This project is open-source and available under the MIT License.
