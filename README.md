# MLA e-Office

A comprehensive Single Page Application (SPA) for MLA office management built with React, TypeScript, and Tailwind CSS.

## Features

- **Dashboard**: Overview of all office activities with quick statistics
- **Inward Registry**: Manage incoming documents and correspondence
- **Outward Registry**: Track outgoing letters and communications
- **Projects**: Project management and tracking
- **Minutes**: Meeting minutes and documentation
- **Circulation**: Inter-departmental document circulation
- **Calendar**: Event scheduling and management
- **Admin Panel**: User management and system administration
- **Settings**: Theme customization and preferences

## Technology Stack

- **React 18** - Frontend framework
- **TypeScript** - Type safety and development experience
- **Vite** - Build tool and development server
- **Tailwind CSS** - Utility-first CSS framework
- **Local Storage** - Data persistence

## Prerequisites

- Node.js (version 16 or higher)
- npm or yarn package manager

## Installation

1. Clone or download the project files
2. Navigate to the project directory:
   ```bash
   cd mla_office
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

## Running the Application

### Development Mode

Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:3000`

### Production Build

Build the application for production:
```bash
npm run build
```

Preview the production build:
```bash
npm run preview
```

## Default Login Credentials

The application comes with pre-configured user accounts:

| Role | Username | Password | Access Level |
|------|----------|----------|--------------|
| Administrator | admin | admin | Full access to all modules |
| MLA | mla | mla | Full access to most modules |
| Personal Assistant | pa | pa | Similar to MLA access |
| Clerk | clerk | clerk | Limited access to basic modules |

## Usage

1. **Login**: Use any of the default credentials to access the system
2. **Navigation**: Use the sidebar to navigate between different modules
3. **Dashboard**: View quick statistics and search across all data
4. **Data Management**: Add, edit, view, and delete records in each module
5. **File Attachments**: Upload and manage document attachments
6. **Printing**: Generate printable versions of records
7. **Theme**: Switch between dark and light themes in Settings

## Project Structure

```
mla_office/
├── src/
│   ├── App.tsx          # Main application component
│   ├── main.tsx         # Application entry point
│   └── index.css       # Global styles and Tailwind imports
├── index.html           # HTML template
├── package.json         # Dependencies and scripts
├── vite.config.ts       # Vite configuration
├── tailwind.config.js   # Tailwind CSS configuration
├── postcss.config.js    # PostCSS configuration
├── tsconfig.json        # TypeScript configuration
└── tsconfig.node.json   # TypeScript configuration for Node.js
```

## Key Features

- **Role-Based Access Control**: Different permission levels for different user roles
- **Responsive Design**: Works on desktop and mobile devices
- **Local Data Storage**: All data is stored in browser's local storage
- **File Management**: Upload, view, and download document attachments
- **Search Functionality**: Global search across all modules
- **Print Support**: Generate printable documents
- **Calendar Integration**: Schedule and manage events
- **Auto-numbering**: Automatic sequence generation for outward letters

## Development

The application is built as a single-file React component for simplicity. All functionality is contained within `src/App.tsx`.

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Browser Compatibility

The application works in all modern browsers that support:
- ES2020 features
- Local Storage API
- File API
- Blob API

## License

This project is for educational and demonstration purposes.
